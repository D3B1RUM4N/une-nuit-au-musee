// Roulette européenne (un seul zéro) : les paris du vrai casino.
// Règles pures, partagées par le serveur (qui tire et paie) et le client (qui
// construit le pari sur le tapis et affiche ce qu'il rapporte).

export const ROUGES: ReadonlySet<number> = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

/** Ordre réel des cases sur le cylindre, en partant du zéro. */
export const CYLINDRE = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];

export const TYPES_PARI = [
  'plein', 'cheval', 'transversale', 'carre', 'sixain',
  'douzaine', 'colonne', 'rouge', 'noir', 'pair', 'impair', 'manque', 'passe',
] as const;
export type TypePari = (typeof TYPES_PARI)[number];

export interface InfoPari { nom: string; aide: string }
export const PARIS: Record<TypePari, InfoPari> = {
  plein: { nom: 'Plein', aide: 'un seul numéro (0 compris)' },
  cheval: { nom: 'Cheval', aide: 'deux numéros voisins sur le tapis' },
  transversale: { nom: 'Transversale', aide: 'une rangée de trois numéros (ou 0-1-2, 0-2-3)' },
  carre: { nom: 'Carré', aide: 'quatre numéros qui se touchent (ou 0-1-2-3)' },
  sixain: { nom: 'Sixain', aide: 'deux rangées voisines, six numéros' },
  douzaine: { nom: 'Douzaine', aide: '1 = 1-12, 2 = 13-24, 3 = 25-36' },
  colonne: { nom: 'Colonne', aide: '1 = 1, 4, 7…  2 = 2, 5, 8…  3 = 3, 6, 9…' },
  rouge: { nom: 'Rouge', aide: '18 numéros rouges' },
  noir: { nom: 'Noir', aide: '18 numéros noirs' },
  pair: { nom: 'Pair', aide: 'numéros pairs (le 0 ne compte pas)' },
  impair: { nom: 'Impair', aide: 'numéros impairs' },
  manque: { nom: 'Manque', aide: '1 à 18' },
  passe: { nom: 'Passe', aide: '19 à 36' },
};

/** Rangée du tapis (1-12) d'un numéro de 1 à 36 : 1-2-3 est la rangée 1. */
const rangee = (n: number) => Math.ceil(n / 3);
const deLaRangee = (r: number) => [3 * r - 2, 3 * r - 1, 3 * r];
const intervalle = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const memes = (a: number[], b: number[]) => a.length === b.length && [...a].sort((x, y) => x - y).every((x, i) => x === [...b].sort((p, q) => p - q)[i]);

/**
 * Numéros couverts par un pari, ou un message d'erreur s'il n'existe pas au casino.
 * `numeros` : le numéro (plein), les numéros (cheval, carré), un numéro de la
 * rangée (transversale, sixain : rangée et suivante), 1 à 3 (douzaine, colonne).
 */
export function couverture(type: TypePari, numeros: readonly number[] = []): number[] | string {
  const n = [...new Set(numeros)];
  const valides = n.every((x) => Number.isInteger(x) && x >= 0 && x <= 36);
  if (!valides) return 'Les numéros vont de 0 à 36.';
  switch (type) {
    case 'plein':
      return n.length === 1 ? n : 'Plein : donne un seul numéro, par exemple numeros=17.';
    case 'cheval': {
      const [a, b] = [...n].sort((x, y) => x - y);
      if (n.length !== 2 || a === undefined || b === undefined) return 'Cheval : donne deux numéros voisins, par exemple numeros=17,18.';
      const ok = (a === 0 && b <= 3) || (a > 0 && ((b - a === 1 && rangee(a) === rangee(b)) || b - a === 3));
      return ok ? [a, b] : `Cheval : ${a} et ${b} ne se touchent pas sur le tapis.`;
    }
    case 'transversale':
      if (n.length === 3 && (memes(n, [0, 1, 2]) || memes(n, [0, 2, 3]))) return n;
      if (n.length === 1 && n[0]! > 0) return deLaRangee(rangee(n[0]!));
      return 'Transversale : donne un numéro de la rangée (numeros=4 pour 4-5-6), ou 0,1,2 ou 0,2,3.';
    case 'carre': {
      if (n.length === 4 && memes(n, [0, 1, 2, 3])) return n;
      const m = Math.min(...n);
      const ok = n.length === 4 && m > 0 && m % 3 !== 0 && m <= 32 && memes(n, [m, m + 1, m + 3, m + 4]);
      return ok ? n : 'Carré : quatre numéros qui se touchent, par exemple numeros=1,2,4,5 (ou 0,1,2,3).';
    }
    case 'sixain':
      if (n.length === 1 && n[0]! > 0 && rangee(n[0]!) < 12) return [...deLaRangee(rangee(n[0]!)), ...deLaRangee(rangee(n[0]!) + 1)];
      return 'Sixain : donne un numéro de la première rangée (numeros=1 pour 1 à 6, jusqu\'à 31 pour 31 à 36).';
    case 'douzaine':
      return n.length === 1 && n[0]! >= 1 && n[0]! <= 3 ? intervalle(12 * n[0]! - 11, 12 * n[0]!) : 'Douzaine : numeros=1, 2 ou 3.';
    case 'colonne':
      return n.length === 1 && n[0]! >= 1 && n[0]! <= 3 ? intervalle(1, 36).filter((x) => (x - n[0]!) % 3 === 0) : 'Colonne : numeros=1, 2 ou 3.';
    case 'rouge': return intervalle(1, 36).filter((x) => ROUGES.has(x));
    case 'noir': return intervalle(1, 36).filter((x) => !ROUGES.has(x));
    case 'pair': return intervalle(1, 36).filter((x) => x % 2 === 0);
    case 'impair': return intervalle(1, 36).filter((x) => x % 2 === 1);
    case 'manque': return intervalle(1, 18);
    case 'passe': return intervalle(19, 36);
  }
}

/** Multiplicateur du casino (mise rendue comprise) : 36 / numéros couverts. Plein : 35 contre 1, soit ×36. */
export const multiplicateurPari = (couverts: number) => 36 / couverts;

/** Libellé court d'un pari : « Cheval 17-18 », « Douzaine 2 (13-24) ». */
export function libellePari(type: TypePari, couverts: readonly number[], numeros: readonly number[] = []): string {
  const nom = PARIS[type].nom;
  if (type === 'douzaine' || type === 'colonne') return `${nom} ${numeros[0]}`;
  if (couverts.length > 6) return nom;
  return `${nom} ${[...couverts].sort((a, b) => a - b).join('-')}`;
}

export const couleurDe = (n: number): 'vert' | 'rouge' | 'noir' => (n === 0 ? 'vert' : ROUGES.has(n) ? 'rouge' : 'noir');
