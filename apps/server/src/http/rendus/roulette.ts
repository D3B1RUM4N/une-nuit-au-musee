import { peindre256, type Style } from './style.ts';

/** 16 alvéoles dans l'ordre d'une vraie roue européenne ; index 0 = le zéro vert, puis rouge/gris en alternance. */
export const ALVEOLES = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30];
const COULEURS = (i: number) => (i === 0 ? 82 : i % 2 ? 196 : 244);

const LARGEUR = 40;
const HAUTEUR = 9;
const RX = 17;
const RY = 4;

/**
 * Ovale 2:1 de 9 lignes de 40 colonnes exactement (les cellules sont plus hautes que larges).
 * `bille` = index de l'alvéole en évidence. `opt.sortie` : la bille est dessinée hors de l'ovale (coin haut droit), aucune alvéole en évidence.
 */
export function roue(st: Style, bille: number, opt: { centre?: string[]; sortie?: boolean } = {}): string[] {
  const grille = Array.from({ length: HAUTEUR }, () => Array<string>(LARGEUR).fill(' '));
  const pose = (l: number, c: number, texte: string, n?: number) =>
    [...texte].forEach((ch, k) => { grille[l]![c + k] = n === undefined ? ch : peindre256(st, n, ch); });
  ALVEOLES.forEach((numero, i) => {
    const a = (2 * Math.PI * i) / ALVEOLES.length - Math.PI / 2;
    const l = Math.round(RY + RY * Math.sin(a));
    const c = Math.round(LARGEUR / 2 - 2 + RX * Math.cos(a));
    const actif = !opt.sortie && i === bille % ALVEOLES.length;
    const n = String(numero).padStart(2);
    pose(l, c, actif ? `[${n}]` : ` ${n} `, actif ? 231 : COULEURS(i));
  });
  if (opt.sortie) pose(0, LARGEUR - 3, st.ansi ? '●' : 'o', 231);
  const centre = opt.centre ?? [];
  centre.forEach((t, k) => pose(Math.floor((HAUTEUR - centre.length) / 2) + k, Math.floor((LARGEUR - t.length) / 2), t));
  return grille.map((r) => r.join(''));
}

/** La roue centrée dans le cadre de 76 colonnes (animations et rendu final du 404). */
export const roueCentree = (st: Style, bille: number, opt: Parameters<typeof roue>[2] = {}): string[] =>
  roue(st, bille, opt).map((l) => ' '.repeat(18) + l);
