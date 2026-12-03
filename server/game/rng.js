// Aléatoire. Math.random par défaut, mulberry32 seedable pour les tests et la simulation.

export function creerRng(seed) {
  if (seed === undefined || seed === null) return Math.random;
  let a = seed >>> 0;
  return function mulberry32() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tire une clé selon des poids : { a: 3, b: 1 } ou [{..., poids}].
export function tirerPondere(rng, entrees) {
  const liste = Array.isArray(entrees)
    ? entrees.map((e) => [e, e.poids])
    : Object.entries(entrees);
  const total = liste.reduce((s, [, p]) => s + p, 0);
  let r = rng() * total;
  for (const [cle, p] of liste) {
    if (r < p) return cle;
    r -= p;
  }
  return liste[liste.length - 1][0];
}

export function choisir(rng, tableau) {
  return tableau[Math.floor(rng() * tableau.length)];
}
