import { describe, expect, it } from 'vitest';
import { BRUT, COULEUR, degrade, largeur, optionsRendu, peindre, peindre256, rarete } from '../src/http/rendus/style.ts';

describe('style', () => {
  it('peindre sans ansi renvoie le texte', () => {
    expect(peindre(BRUT, 'vert', 'x')).toBe('x');
  });
  it('peindre avec ansi encadre le texte', () => {
    const s = peindre(COULEUR, 'vert', 'x');
    expect(s.startsWith('\x1b[')).toBe(true);
    expect(s.endsWith('\x1b[0m')).toBe(true);
  });
  it('largeur ignore les séquences ansi', () => {
    expect(largeur(peindre(COULEUR, 'rouge', 'abc'))).toBe(3);
  });
  it('rarete colore selon la rareté', () => {
    expect(rarete(BRUT, 'rare', 'x')).toBe('x');
    for (const [r, c] of [['commun', '244'], ['rare', '39'], ['epique', '135'], ['legendaire', '220']] as const) {
      expect(rarete(COULEUR, r, 'x')).toContain(`38;5;${c}m`);
    }
  });
  it('largeur ignore les SGR 256 et degrade', () => {
    expect(largeur(peindre256(COULEUR, 220, 'abc'))).toBe(3);
    expect(peindre256(BRUT, 220, 'abc')).toBe('abc');
    expect(largeur(degrade(COULEUR, 'abcd', [1, 2]))).toBe(4);
    expect(degrade(BRUT, 'abcd', [1, 2])).toBe('abcd');
  });
  it('optionsRendu', () => {
    expect(optionsRendu({})).toEqual({ ansi: true, anim: true });
    expect(optionsRendu({ ansi: '0' })).toEqual({ ansi: false, anim: true });
    expect(optionsRendu({ anim: '0' })).toEqual({ ansi: true, anim: false });
    expect(optionsRendu(undefined)).toEqual({ ansi: true, anim: true });
  });
});
