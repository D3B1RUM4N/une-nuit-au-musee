// Simule des parties avec des joueurs types pour régler l'économie (src/domain/config.ts).
// Usage : pnpm simuler [parties]
// Essais sans modifier config.ts : SIM='{"capitalInitial":2000}' pnpm simuler
import { CONFIG, type ConfigEconomie } from '../src/domain/config.ts';
import { simuler, type Profil } from './simulation.ts';

const N = Number(process.argv[2] ?? 1000);
const config: ConfigEconomie = { ...CONFIG, ...(JSON.parse(process.env.SIM ?? '{}') as Partial<ConfigEconomie>) };
const pct = (x: number) => `${Math.round(x * 100)} %`;
const moy = (x: number | null) => (x === null ? '-' : Math.round(x));

console.log(`${N} parties par profil, 150 actions max`);
for (const profil of ['mixte', 'bronze', 'argent', 'or'] as Profil[]) {
  const r = simuler(profil, N, config);
  console.log(`\nProfil ${profil}`);
  console.log(`  victoire             ${pct(r.victoire)} (en ${moy(r.actionsMoyennes)} actions en moyenne)`);
  console.log(`  défaite              ${pct(r.defaite)}`);
  console.log(`  pas finie            ${pct(r.enCours)} (musée moyen : ${moy(r.museeMoyen)}/40)`);
  console.log(`  au moins 1 faillite  ${pct(r.faillite)}`);
}
