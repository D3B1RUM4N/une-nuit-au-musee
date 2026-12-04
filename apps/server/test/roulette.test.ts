import { describe, expect, it } from 'vitest';
import { TYPES_PARI, couverture, multiplicateurPari } from '@musee/shared';
import { Roulette } from '../src/domain/minijeux/Roulette.ts';
import { ErreurJeu } from '../src/domain/erreurs.ts';

/** Générateur qui fait tomber la bille sur un numéro donné. */
const sur = (n: number) => () => (n + 0.5) / 37;
const roulette = new Roulette();

describe('roulette européenne : les paris du casino', () => {
  it('couvre les bons numéros', () => {
    expect(couverture('plein', [0])).toEqual([0]);
    expect(couverture('cheval', [18, 17])).toEqual([17, 18]);
    expect(couverture('cheval', [17, 20])).toEqual([17, 20]);
    expect(couverture('cheval', [0, 2])).toEqual([0, 2]);
    expect(couverture('transversale', [5])).toEqual([4, 5, 6]);
    expect(couverture('carre', [5, 4, 1, 2])).toHaveLength(4);
    expect(couverture('carre', [0, 1, 2, 3])).toHaveLength(4);
    expect(couverture('sixain', [31])).toEqual([31, 32, 33, 34, 35, 36]);
    expect(couverture('douzaine', [2])).toEqual(Array.from({ length: 12 }, (_, i) => 13 + i));
    expect(couverture('colonne', [3])).toContain(36);
    expect(couverture('rouge')).toHaveLength(18);
    expect(couverture('passe')).toEqual(Array.from({ length: 18 }, (_, i) => 19 + i));
  });

  it('refuse les paris qui n\'existent pas au casino', () => {
    for (const [t, n] of [['cheval', [3, 4]], ['cheval', [1, 5]], ['carre', [3, 4, 6, 7]], ['sixain', [34]], ['plein', [37]], ['douzaine', [4]], ['plein', []]] as const) {
      expect(typeof couverture(t, n)).toBe('string');
    }
    expect(() => roulette.resoudre(sur(1), {})).toThrow(ErreurJeu);
    expect(() => roulette.resoudre(sur(1), { pari: 'cheval', numeros: [3, 4] })).toThrow(/ne se touchent pas/);
  });

  it('paie comme au casino : plein 35 contre 1, cheval 17, douzaine 2, chance simple 1', () => {
    expect(roulette.resoudre(sur(17), { pari: 'plein', numeros: [17] }).multiplicateur).toBe(36);
    expect(roulette.resoudre(sur(18), { pari: 'cheval', numeros: [17, 18] }).multiplicateur).toBe(18);
    expect(roulette.resoudre(sur(20), { pari: 'douzaine', numeros: [2] }).multiplicateur).toBe(3);
    expect(roulette.resoudre(sur(1), { couleur: 'rouge' }).multiplicateur).toBe(2);
    expect(roulette.resoudre(sur(0), { pari: 'pair' }).multiplicateur).toBe(0);
  });

  it('même espérance pour tous les paris : 36/37', () => {
    for (const t of TYPES_PARI) {
      const n = { plein: [7], cheval: [7, 8], transversale: [7], carre: [7, 8, 10, 11], sixain: [7], douzaine: [1], colonne: [1] }[t as string] ?? [];
      const couverts = couverture(t, n) as number[];
      expect((couverts.length / 37) * multiplicateurPari(couverts.length)).toBeCloseTo(36 / 37);
    }
    expect(roulette.retourAuJoueur()).toBeCloseTo(36 / 37);
  });

  it('presque : la bille s\'arrête à côté, sur le cylindre, du numéro joué', () => {
    // Sur le cylindre, 32 est voisin du 0 et du 15.
    expect(roulette.resoudre(sur(32), { pari: 'plein', numeros: [15] }).presque).toBe(true);
    expect(roulette.resoudre(sur(1), { pari: 'plein', numeros: [15] }).presque).toBe(false);
    expect(roulette.resoudre(sur(0), { pari: 'noir' }).presque).toBe(true);
  });
});
