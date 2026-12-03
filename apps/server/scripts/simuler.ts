// Simule des parties avec un joueur « type » pour régler l'économie (src/domain/config.ts).
// Usage : pnpm simuler [parties]
// Essais sans modifier config.ts : SIM='{"capitalInitial":2000}' pnpm simuler
import { join } from 'node:path';
import { CONFIG, type ConfigEconomie } from '../src/domain/config.ts';
import { registreParDefaut } from '../src/domain/minijeux/registre.ts';
import { Partie } from '../src/domain/Partie.ts';
import { creerRng, type Rng } from '../src/domain/rng.ts';
import { CatalogueFichier } from '../src/infrastructure/CatalogueFichier.ts';
import { JEUX } from '@musee/shared';

const catalogue = new CatalogueFichier(join(import.meta.dirname, '../data/souvenirs.json')).tous();
const N = Number(process.argv[2] ?? 1000);
const MAX_ACTIONS = 150;
const config: ConfigEconomie = { ...CONFIG, ...(JSON.parse(process.env.SIM ?? '{}') as Partial<ConfigEconomie>) };
const jeux = registreParDefaut();

function joueurType(p: Partie, rng: Rng): void {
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

const st = { victoire: 0, defaite: 0, enCours: 0, faillite: 0, actions: [] as number[], musee: [] as number[] };
for (let i = 0; i < N; i++) {
  const rng = creerRng(i + 1);
  const p = new Partie({ id: 'sim', catalogue, config, jeux, rng });
  let a = 0;
  while (!p.fin && a < MAX_ACTIONS) { joueurType(p, rng); a++; }
  if (p.faillites > 0) st.faillite++;
  if (p.fin === 'victoire') { st.victoire++; st.actions.push(a); } else if (p.fin === 'defaite') st.defaite++; else st.enCours++;
  st.musee.push(p.musee.size);
}
const pct = (n: number) => `${Math.round((n / N) * 100)} %`;
const moy = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : '-');
console.log(`${N} parties, ${MAX_ACTIONS} actions max`);
console.log(`  victoire             ${pct(st.victoire)} (en ${moy(st.actions)} actions en moyenne)`);
console.log(`  défaite              ${pct(st.defaite)}`);
console.log(`  pas finie            ${pct(st.enCours)} (musée moyen : ${moy(st.musee)}/40)`);
console.log(`  au moins 1 faillite  ${pct(st.faillite)}`);
