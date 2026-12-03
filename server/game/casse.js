// Casse-briques en un coup, pour le terminal (défi « Casse-site »).
// La balle part du bas avec un angle et une force ; on simule ses rebonds
// jusqu'à ce qu'elle retombe. Sans effet sur la partie principale.
export const COLONNES = 10;
export const RANGEES = 4;
const LARGEUR = 100;
const HAUTEUR = 60;
const BRIQUE_L = LARGEUR / COLONNES;
const BRIQUE_H = 4;
const HAUT_BRIQUES = 8;

export function tirer({ angle = 60, force = 5 } = {}) {
  angle = Math.min(170, Math.max(10, Number(angle) || 60));
  force = Math.min(10, Math.max(1, Number(force) || 5));
  const briques = Array.from({ length: RANGEES }, () => Array(COLONNES).fill(true));
  let x = LARGEUR / 2;
  let y = HAUTEUR - 1;
  const v = 0.5 + force * 0.15;
  let vx = Math.cos((angle * Math.PI) / 180) * v;
  let vy = -Math.sin((angle * Math.PI) / 180) * v;
  // La force donne aussi un « élan » : nombre de rebonds sur le sol autorisés.
  let rebondsSol = Math.floor(force / 3);
  const cassees = [];
  for (let pas = 0; pas < 20000; pas++) {
    x += vx; y += vy;
    if (x <= 0 || x >= LARGEUR) { vx = -vx; x = Math.min(LARGEUR, Math.max(0, x)); }
    if (y <= 0) { vy = -vy; y = 0; }
    if (y >= HAUTEUR) {
      if (rebondsSol-- > 0) { vy = -vy; y = HAUTEUR; } else break;
    }
    const r = Math.floor((y - HAUT_BRIQUES) / BRIQUE_H);
    const c = Math.floor(x / BRIQUE_L);
    if (r >= 0 && r < RANGEES && c >= 0 && c < COLONNES && briques[r][c]) {
      briques[r][c] = false;
      cassees.push(r * COLONNES + c);
      vy = -vy;
    }
  }
  return { angle, force, cassees, briques };
}

export function casseTexte(resultat, catalogue, base) {
  const lignes = [];
  lignes.push('+========================== CASSE-MÉMOIRE (1 tir) ===========================+');
  lignes.push(`| Angle ${String(resultat.angle).padStart(3)}°  Force ${String(resultat.force).padStart(2)}/10`.padEnd(79) + '|');
  lignes.push('|' + ' '.repeat(78) + '|');
  for (const rangee of resultat.briques) {
    const l = rangee.map((b) => (b ? '[#####]' : '       ')).join('');
    lignes.push(`| ${l.padEnd(76)} |`);
  }
  lignes.push('|' + ' '.repeat(78) + '|');
  lignes.push(`|${'o'.padStart(40)}`.padEnd(79) + '|');
  lignes.push(`|${'=====' .padStart(42)}`.padEnd(79) + '|');
  lignes.push('|' + ' '.repeat(78) + '|');
  const tombes = resultat.cassees.slice(0, 6).map((i) => catalogue[i % catalogue.length]?.titre).filter(Boolean);
  lignes.push(`| ${`${resultat.cassees.length} brique(s) cassée(s) : des souvenirs tombent du plafond !`.padEnd(76)} |`);
  for (const t of tombes) lignes.push(`|   * ${t.slice(0, 72).padEnd(72)} |`);
  lignes.push(`| ${'(clin d\'œil au musée : sans effet sur ta partie)'.padEnd(76)} |`);
  lignes.push(`| ${`Rejouer : curl -sL "${base}/casse-briques?angle=70&force=8"`.slice(0, 76).padEnd(76)} |`);
  lignes.push('+' + '-'.repeat(78) + '+');
  return lignes.join('\n') + '\n';
}
