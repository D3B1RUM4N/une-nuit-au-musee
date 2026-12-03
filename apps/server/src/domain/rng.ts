/** Source d'aléatoire injectable : Math.random en jeu, seedable en test et en simulation. */
export type Rng = () => number;

export function creerRng(seed?: number): Rng {
  if (seed === undefined) return Math.random;
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function tirerPondere<K extends string>(rng: Rng, poids: Partial<Record<K, number>>): K {
  const entrees = Object.entries(poids) as [K, number][];
  const total = entrees.reduce((s, [, p]) => s + p, 0);
  let r = rng() * total;
  for (const [cle, p] of entrees) {
    if (r < p) return cle;
    r -= p;
  }
  return entrees[entrees.length - 1]![0];
}

export function choisir<T>(rng: Rng, liste: readonly T[]): T {
  const x = liste[Math.floor(rng() * liste.length)];
  if (x === undefined) throw new Error('choisir : liste vide');
  return x;
}
