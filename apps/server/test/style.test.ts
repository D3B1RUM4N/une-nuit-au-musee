import { describe, expect, it } from 'vitest';
import { BRUT, COULEUR, largeur, optionsRendu, peindre, rarete } from '../src/http/rendus/style.ts';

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
    expect(rarete(COULEUR, 'legendaire', 'x')).toContain('38;5;220');
  });
  it('optionsRendu', () => {
    expect(optionsRendu({})).toEqual({ ansi: true, anim: true });
    expect(optionsRendu({ ansi: '0' })).toEqual({ ansi: false, anim: true });
    expect(optionsRendu({ anim: '0' })).toEqual({ ansi: true, anim: false });
    expect(optionsRendu(undefined)).toEqual({ ansi: true, anim: true });
  });
});
