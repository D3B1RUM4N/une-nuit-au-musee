import type { Rarete } from '@musee/shared';

export type Style = { ansi: boolean };
export const BRUT: Style = { ansi: false };
export const COULEUR: Style = { ansi: true };

const CODES = {
  gris: '90',
  bleu: '34',
  violet: '35',
  or: '38;5;220',
  vert: '32',
  rouge: '31',
  italique: '3',
  gras: '1',
} as const;

export type Couleur = keyof typeof CODES;

export function peindre(st: Style, couleur: Couleur, texte: string): string {
  return st.ansi ? `\x1b[${CODES[couleur]}m${texte}\x1b[0m` : texte;
}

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
