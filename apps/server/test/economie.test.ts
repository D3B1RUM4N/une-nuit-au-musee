import { describe, expect, it } from 'vitest';
import { simuler, type Profil } from '../scripts/simulation.ts';

describe("économie : profils de joueur", () => {
  it('le joueur type gagne entre 50 % et 70 % du temps, en 50 à 70 actions', () => {
    const r = simuler('mixte', 300);
    expect(r.victoire).toBeGreaterThanOrEqual(0.5);
    expect(r.victoire).toBeLessThanOrEqual(0.7);
    expect(r.actionsMoyennes).toBeGreaterThanOrEqual(50);
    expect(r.actionsMoyennes).toBeLessThanOrEqual(70);
  });

  it.each(['bronze', 'argent', 'or'] as Profil[])('un joueur %s seul gagne au plus 3 pour cent du temps', (profil) => {
    expect(simuler(profil, 300).victoire).toBeLessThanOrEqual(0.03);
  });
});
