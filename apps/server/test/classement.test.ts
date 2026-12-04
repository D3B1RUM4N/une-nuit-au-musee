import { afterAll, describe, expect, it } from 'vitest';
import { creerConteneur } from '../src/application/conteneur.ts';
import { construireApp } from '../src/http/app.ts';
import { largeur } from '../src/http/rendus/style.ts';
import { ClassementMemoire } from '../src/infrastructure/ClassementMemoire.ts';
import { ClassementPostgres } from '../src/infrastructure/ClassementPostgres.ts';
import { CONFIG } from '../src/domain/config.ts';
import type { Base } from '../src/infrastructure/DepotPartiesPostgres.ts';

const JOUR = 24 * 60 * 60 * 1000;
const ligne = (partie: string, neurones: number, quand = Date.now()) => ({ partie, nom: partie.toUpperCase(), neurones, souvenirs: 1, quand });

describe('Hall of Fame : classement', () => {
  it('trie par record, garde le meilleur record de chaque partie et oublie les vieilles lignes', () => {
    const c = new ClassementMemoire(30 * JOUR);
    c.noter(ligne('a', 2500));
    c.noter(ligne('b', 4000));
    c.noter(ligne('a', 1200)); // le solde redescend : le record reste
    c.noter(ligne('c', 3000, Date.now() - 31 * JOUR));
    expect(c.meilleurs(10).map((l) => [l.partie, l.neurones])).toEqual([['b', 4000], ['c', 3000], ['a', 2500]]);
    c.supprimerAnciennes();
    expect(c.meilleurs(10).map((l) => l.partie)).toEqual(['b', 'a']);
    expect(c.meilleurs(1)).toHaveLength(1);
  });

  it('est borné : le plus petit record sort', () => {
    const c = new ClassementMemoire(JOUR, 3);
    for (const [p, n] of [['a', 10], ['b', 40], ['c', 30], ['d', 20]] as const) c.noter(ligne(p, n));
    expect(c.meilleurs(10).map((l) => l.partie)).toEqual(['b', 'c', 'd']);
  });

  it('survit à un redémarrage avec Postgres', async () => {
    const lignes = new Map<string, unknown[]>();
    const base: Base = {
      async query(texte, v = []) {
        if (texte.startsWith('INSERT')) lignes.set(v[0] as string, v);
        const rows = [...lignes.values()].map(([partie, nom, neurones, souvenirs, quand]) => ({ partie, nom, neurones, souvenirs, quand }));
        return { rows: texte.startsWith('SELECT') ? rows : [] };
      },
    };
    const premier = await ClassementPostgres.ouvrir(base, JOUR, () => {});
    premier.noter(ligne('a', 2600));
    premier.noter(ligne('a', 3100));
    await premier.fermer();
    const second = await ClassementPostgres.ouvrir(base, JOUR, () => {});
    expect(second.meilleurs(10)).toMatchObject([{ partie: 'a', nom: 'A', neurones: 3100 }]);
  });
});

const app = await construireApp(creerConteneur({ env: {} }), { dossierClient: '/inexistant', dossierImages: '/inexistant' });
afterAll(() => app.close());

describe('Hall of Fame : HTTP', () => {
  const json = { accept: 'application/json' };

  it('une partie nommée entre au classement dès son premier coup, une partie anonyme jamais', async () => {
    const { id, nom, record } = (await app.inject({ method: 'POST', url: '/nouvelle', payload: { nom: '  Ada ' }, headers: json })).json();
    expect(nom).toBe('Ada');
    expect(record).toBe(CONFIG.capitalInitial);
    expect((await app.inject({ url: '/classement', headers: json })).json()).toEqual([]);
    await app.inject({ method: 'POST', url: `/p/${id}/caisse/bronze`, headers: json });
    const anonyme = (await app.inject({ url: '/nouvelle?format=json' })).json().id;
    await app.inject({ method: 'POST', url: `/p/${anonyme}/caisse/bronze`, headers: json });
    const liste = (await app.inject({ url: '/classement', headers: json })).json();
    expect(liste).toEqual([{ rang: 1, nom: 'Ada', neurones: CONFIG.capitalInitial, souvenirs: 1 }]);
  });

  it('refuse un nom trop long ou fantaisiste', async () => {
    for (const nom of ['x'.repeat(17), '<script>', '-moi']) {
      expect((await app.inject({ url: `/nouvelle?format=json&nom=${encodeURIComponent(nom)}` })).statusCode).toBe(400);
    }
    expect((await app.inject({ url: '/nouvelle?format=json&nom=' })).json().nom).toBeNull();
    expect((await app.inject({ url: `/nouvelle?format=json&nom=${encodeURIComponent("Zoé d'Arc")}` })).json().nom).toBe("Zoé d'Arc");
  });

  it('au terminal : tableau de 80 colonnes', async () => {
    const t = (await app.inject({ url: '/classement?ansi=0', headers: { 'user-agent': 'curl/8' } })).body;
    expect(t).toContain('HALL OF FAME');
    expect(t).toContain('Ada');
    expect(t.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
  });
});
