import type { Rarete } from '@musee/shared';

export type Style = { ansi: boolean };
export const BRUT: Style = { ansi: false };
export const COULEUR: Style = { ansi: true };

const CODES = {
  gris: '38;5;244',
  bleu: '38;5;39',
  violet: '38;5;135',
  or: '38;5;220',
  vert: '38;5;82',
  rouge: '38;5;196',
  italique: '3',
  gras: '1',
} as const;

export type Couleur = keyof typeof CODES;

export function peindre(st: Style, couleur: Couleur, texte: string): string {
  return st.ansi ? `\x1b[${CODES[couleur]}m${texte}\x1b[0m` : texte;
}

export const peindre256 = (st: Style, n: number, texte: string): string =>
  st.ansi ? `\x1b[38;5;${n}m${texte}\x1b[0m` : texte;

/** Une couleur 256 par caractère, en répartissant `codes` proportionnellement. */
export const degrade = (st: Style, texte: string, codes: number[]): string =>
  st.ansi
    ? [...texte].map((c, i) => peindre256(st, codes[Math.floor((i * codes.length) / texte.length)] ?? 0, c)).join('')
    : texte;

export const COULEUR_RARETE: Record<Rarete, number> = { commun: 244, rare: 39, epique: 135, legendaire: 220 };

const PAR_RARETE: Record<Rarete, Couleur> = {
  commun: 'gris',
  rare: 'bleu',
  epique: 'violet',
  legendaire: 'or',
};

export const rarete = (st: Style, r: Rarete, texte: string): string =>
  peindre(st, PAR_RARETE[r], texte);

// eslint-disable-next-line no-control-regex
export const largeur = (s: string): number => s.replace(/\x1b\[[0-9;]*m/g, '').length;

export function optionsRendu(query: unknown): { ansi: boolean; anim: boolean } {
  const q = (query ?? {}) as Record<string, unknown>;
  return { ansi: q.ansi !== '0', anim: q.anim !== '0' };
}
