import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { creerConteneur, creerDepot } from '../src/application/conteneur.ts';
import { CONFIG } from '../src/domain/config.ts';
import { registreParDefaut } from '../src/domain/minijeux/registre.ts';
import { CatalogueFichier } from '../src/infrastructure/CatalogueFichier.ts';
import { DepotPartiesMemoire } from '../src/infrastructure/DepotPartiesMemoire.ts';
import { DepotPartiesPostgres, type Base } from '../src/infrastructure/DepotPartiesPostgres.ts';

const catalogue = new CatalogueFichier(join(import.meta.dirname, '../data/souvenirs.json')).tous();
const deps = { catalogue, config: CONFIG, jeux: registreParDefaut() };
const url = process.env.TEST_DATABASE_URL;

/** Fausse base : juste les quatre requêtes du dépôt. */
function fausseBase(): Base {
  const lignes = new Map<string, { debut: number; etat: unknown }>();
  return {
    async query(texte, v = []) {
      if (texte.startsWith('INSERT')) lignes.set(v[0] as string, { debut: v[1] as number, etat: JSON.parse(v[2] as string) });
      if (texte.startsWith('DELETE')) for (const [id, l] of lignes) if (l.debut < (v[0] as number)) lignes.delete(id);
      return { rows: texte.startsWith('SELECT') ? [...lignes.values()] : [] };
    },
  };
}

/** Joue, « redémarre » le serveur, et vérifie que tout est retrouvé. */
async function redemarrage(ouvrir: () => Promise<DepotPartiesPostgres>) {
  const depot = await ouvrir();
  const c = creerConteneur({ env: {}, depot });
  const { id } = c.creerPartie.executer();
  await c.ouvrirCaisse.executer(id, 'argent');
  await c.jouer.executer(id, 'roulette', { mise: 20, souvenirs: [], couleur: 'noir' });
  const avant = c.consulterPartie.executer(id);
  const second = creerConteneur({ env: {}, depot: await ouvrir() });
  expect(second.consulterPartie.executer(id)).toEqual(avant);
  const fin = await second.terminerPartie.arreter(id);
  expect(fin.bilan.resume.paris).toBe(1);
  // Le bilan survit lui aussi, alors que la télémétrie détaillée est effacée.
  const troisieme = creerConteneur({ env: {}, depot: await ouvrir() });
  expect((await troisieme.terminerPartie.bilan(id)).bilan).toEqual(fin.bilan);
}

describe('dépôt Postgres', () => {
  it('retrouve parties et bilans après un redémarrage', async () => {
    const base = fausseBase();
    await redemarrage(() => DepotPartiesPostgres.ouvrir(base, deps, () => {}));
  });

  it('continue de jouer si la base refuse les écritures', async () => {
    const avis: string[] = [];
    const base: Base = { query: async (t) => (t.startsWith('INSERT') ? Promise.reject(new Error('panne')) : { rows: [] }) };
    const c = creerConteneur({ env: {}, depot: await DepotPartiesPostgres.ouvrir(base, deps, (m) => avis.push(m)) });
    const { id } = c.creerPartie.executer();
    await expect(c.ouvrirCaisse.executer(id, 'bronze')).resolves.toBeDefined();
    expect(avis.join()).toContain('panne');
  });

  it('retombe en mémoire si la base est injoignable', async () => {
    const avis: string[] = [];
    const depot = await creerDepot({ DATABASE_URL: 'postgres://x:secret@127.0.0.1:1/x' }, (m) => avis.push(m));
    expect(depot).toBeInstanceOf(DepotPartiesMemoire);
    expect(avis.join()).not.toContain('secret');
  });

  // Vraie base : TEST_DATABASE_URL=postgres://... pnpm test
  it.skipIf(!url)('fonctionne avec un vrai serveur Postgres', async () => {
    const ouverts: DepotPartiesPostgres[] = [];
    await redemarrage(async () => {
      const d = await DepotPartiesPostgres.connecter(url!, deps, (m) => { throw new Error(m); });
      ouverts.push(d);
      return d;
    });
    await Promise.all(ouverts.map((d) => d.fermer()));
  });
});
