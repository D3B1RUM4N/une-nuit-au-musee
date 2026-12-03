/** Casse-briques en un coup (défi « Casse-site »), sans effet sur la partie. */
export const COLONNES = 10;
export const RANGEES = 4;
const LARGEUR = 100;
const HAUTEUR = 60;
const BRIQUE_L = LARGEUR / COLONNES;
const BRIQUE_H = 4;
const HAUT_BRIQUES = 8;

export interface TirCasse {
  angle: number;
  force: number;
  cassees: number[];
  briques: boolean[][];
}

export function tirer(angle: number, force: number): TirCasse {
  const briques = Array.from({ length: RANGEES }, () => Array<boolean>(COLONNES).fill(true));
  let x = LARGEUR / 2;
  let y = HAUTEUR - 1;
  const v = 0.5 + force * 0.15;
  let vx = Math.cos((angle * Math.PI) / 180) * v;
  let vy = -Math.sin((angle * Math.PI) / 180) * v;
  let rebondsSol = Math.floor(force / 3); // la force donne de l'élan
  const cassees: number[] = [];
  for (let pas = 0; pas < 20000; pas++) {
    x += vx;
    y += vy;
    if (x <= 0 || x >= LARGEUR) { vx = -vx; x = Math.min(LARGEUR, Math.max(0, x)); }
    if (y <= 0) { vy = -vy; y = 0; }
    if (y >= HAUTEUR) {
      if (rebondsSol-- > 0) { vy = -vy; y = HAUTEUR; } else break;
    }
    const r = Math.floor((y - HAUT_BRIQUES) / BRIQUE_H);
    const c = Math.floor(x / BRIQUE_L);
    const rangee = briques[r];
    if (rangee && c >= 0 && c < COLONNES && rangee[c]) {
      rangee[c] = false;
      cassees.push(r * COLONNES + c);
      vy = -vy;
    }
  }
  return { angle, force, cassees, briques };
}
