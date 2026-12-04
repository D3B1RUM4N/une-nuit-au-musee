// Boucle de simulation partagée par `pnpm simuler` et le test d'économie.
import { join } from 'node:path';
import { CONFIG, type ConfigEconomie } from '../src/domain/config.ts';
import { registreParDefaut } from '../src/domain/minijeux/registre.ts';
import { Partie } from '../src/domain/Partie.ts';
import { creerRng, type Rng } from '../src/domain/rng.ts';
import { CatalogueFichier } from '../src/infrastructure/CatalogueFichier.ts';
import { JEUX } from '@musee/shared';

export type Profil = 'mixte' | 'bronze' | 'argent' | 'or';

export interface ResultatSimulation {
  victoire: number;
  defaite: number;
  enCours: number;
  faillite: number;
  actionsMoyennes: number | null;
  museeMoyen: number;
}

const MAX_ACTIONS = 150;
const catalogue = new CatalogueFichier(join(import.meta.dirname, '../data/souvenirs.json')).tous();
const jeux = registreParDefaut();

function joueurType(p: Partie, rng: Rng, config: ConfigEconomie): void {
  const { caisses, miseMin, miseMax } = config;
  const borne = (m: number) => Math.min(miseMax, Math.max(miseMin, Math.floor(m)));
  if (p.neurones >= miseMin * 3 && rng() < 0.3) {
    const jeu = JEUX[Math.floor(rng() * JEUX.length)]!;
    p.jouer(jeu, borne(p.neurones * (0.1 + rng() * 0.2)), [], { couleur: rng() < 0.5 ? 'rouge' : 'noir' });
  } else if (p.neurones >= caisses.or.prix && rng() < 0.6) p.ouvrirCaisse('or');
  else if (p.neurones >= caisses.argent.prix && rng() < 0.7) p.ouvrirCaisse('argent');
  else if (p.neurones >= caisses.bronze.prix) p.ouvrirCaisse('bronze');
  else if (p.neurones >= miseMin) p.jouer('roulette', borne(p.neurones * (0.4 + rng() * 0.6)), [], { couleur: 'rouge' });
  else {
    const moinsCher = [...p.musee].map((id) => catalogue.find((s) => s.id === id)!).sort((a, b) => a.valeur - b.valeur)[0]!;
    p.jouer('machine', 0, [moinsCher.id], {});
  }
}

export function simuler(profil: Profil, parties: number, config: ConfigEconomie = CONFIG): ResultatSimulation {
  const st = { victoire: 0, defaite: 0, enCours: 0, faillite: 0, actions: [] as number[], musee: 0 };
  for (let i = 0; i < parties; i++) {
    const rng = creerRng(i + 1);
    const p = new Partie({ id: 'sim', catalogue, config, jeux, rng });
    let a = 0;
    while (!p.fin && a < MAX_ACTIONS) {
      if (profil === 'mixte') joueurType(p, rng, config);
      else if (p.neurones >= config.caisses[profil].prix) p.ouvrirCaisse(profil);
      else break; // solde < prix de la caisse : le joueur s'arrête, ce n'est pas une défaite
      a++;
    }
    if (p.faillites > 0) st.faillite++;
    if (p.fin === 'victoire') { st.victoire++; st.actions.push(a); } else if (p.fin === 'defaite') st.defaite++; else st.enCours++;
    st.musee += p.musee.size;
  }
  const part = (n: number) => n / parties;
  return {
    victoire: part(st.victoire),
    defaite: part(st.defaite),
    enCours: part(st.enCours),
    faillite: part(st.faillite),
    actionsMoyennes: st.actions.length ? st.actions.reduce((x, y) => x + y, 0) / st.actions.length : null,
    museeMoyen: st.musee / parties,
  };
}
