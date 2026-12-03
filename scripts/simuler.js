// Simule des parties avec un joueur « type » pour régler l'économie (config.js).
// Usage : node scripts/simuler.js [nombreDeParties]
// Objectifs (cahier des charges) : victoire atteignable en 10-15 min (≈ 150 actions
// max), faillite probable mais ni forcée ni systématique.
import { readFileSync } from 'node:fs';
import { CONFIG } from '../server/game/config.js';
import { creerPartie, ouvrirCaisse, jouer } from '../server/game/engine.js';

const catalogue = JSON.parse(readFileSync(new URL('../server/data/souvenirs.json', import.meta.url)));
const N = Number(process.argv[2] ?? 2000);
// Essais de réglages sans modifier config.js :
// SIM='{"capitalInitial":2000,"prixBronze":50,"prixArgent":150,"garantieAntiDoublons":1}' npm run simuler
const essai = JSON.parse(process.env.SIM ?? '{}');
for (const [k, v] of Object.entries(essai)) {
  if (k === 'prixBronze') CONFIG.caisses.bronze.prix = v;
  else if (k === 'prixArgent') CONFIG.caisses.argent.prix = v;
  else if (k === 'prixOr') CONFIG.caisses.or.prix = v;
  else if (k === 'quantiteArgent') CONFIG.caisses.argent.quantite = v;
  else if (k === 'quantiteOr') CONFIG.caisses.or.quantite = v;
  else CONFIG[k] = v;
}
const MAX_ACTIONS = 150;

function joueurType(p, rng) {
  const prixBronze = p.config.caisses.bronze.prix;
  const prixArgent = p.config.caisses.argent.prix;
  // Joueur « réaliste » : il joue aussi au casino quand il a de l'argent.
  if (p.neurones >= p.config.miseMin * 3 && rng() < 0.3) {
    const jeu = ['roulette', 'machine', 'roue', 'grattage'][Math.floor(rng() * 4)];
    const mise = Math.min(p.config.miseMax, Math.max(p.config.miseMin, Math.floor(p.neurones * (0.1 + rng() * 0.2))));
    return jouer(p, jeu, { mise, couleur: rng() < 0.5 ? 'rouge' : 'noir' });
  }
  // Achète la plus grosse caisse qu'il peut se payer.
  if (p.neurones >= p.config.caisses.or.prix && rng() < 0.6) return ouvrirCaisse(p, 'or');
  if (p.neurones >= prixArgent && rng() < 0.7) return ouvrirCaisse(p, 'argent');
  if (p.neurones >= prixBronze) return ouvrirCaisse(p, 'bronze');
  if (p.neurones >= p.config.miseMin) {
    // Joue au casino pour se refaire : mise une bonne part du solde.
    const mise = Math.min(p.config.miseMax, Math.max(p.config.miseMin, Math.floor(p.neurones * (0.4 + rng() * 0.6))));
    return jouer(p, 'roulette', { mise, couleur: rng() < 0.5 ? 'rouge' : 'noir' });
  }
  // Faillite : mise le souvenir le moins cher.
  const moinsCher = [...p.musee].map((id) => catalogue.find((s) => s.id === id)).sort((a, b) => a.valeur - b.valeur)[0];
  return jouer(p, 'machine', { souvenirs: [moinsCher.id] });
}

const stats = { victoire: 0, defaite: 0, enCours: 0, avecFaillite: 0, actionsVictoire: [], progression: [] };
for (let i = 0; i < N; i++) {
  const p = creerPartie(catalogue, { seed: i + 1, config: CONFIG });
  const rng = p.rng;
  let actions = 0;
  while (!p.fin && actions < MAX_ACTIONS) { joueurType(p, rng); actions++; }
  if (p.telemetrie.faillites > 0) stats.avecFaillite++;
  if (p.fin === 'victoire') { stats.victoire++; stats.actionsVictoire.push(actions); }
  else if (p.fin === 'defaite') stats.defaite++;
  else stats.enCours++;
  stats.progression.push(p.musee.size);
}
const pct = (n) => `${Math.round((n / N) * 100)} %`;
const moy = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : '-');
console.log(`${N} parties, ${MAX_ACTIONS} actions max`);
console.log(`  victoire             ${pct(stats.victoire)} (en ${moy(stats.actionsVictoire)} actions en moyenne)`);
console.log(`  défaite              ${pct(stats.defaite)}`);
console.log(`  pas finie            ${pct(stats.enCours)} (musée moyen : ${moy(stats.progression)}/40)`);
console.log(`  au moins 1 faillite  ${pct(stats.avecFaillite)}`);
