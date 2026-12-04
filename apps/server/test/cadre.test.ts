import { describe, expect, it } from 'vitest';
import { cadre } from '../src/http/rendus/texte.ts';
import { BRUT, COULEUR, largeur } from '../src/http/rendus/style.ts';

// eslint-disable-next-line no-control-regex
const nu = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');
const lignes = (s: string) => s.split('\n').filter(Boolean);

describe('cadre', () => {
  const corps = ['court', '\x1b[3m' + 'mot '.repeat(60) + '\x1b[0m'];
  it('COULEUR : bords arrondis, 80 colonnes partout', () => {
    const l = lignes(cadre('TITRE', corps, COULEUR));
    expect(l.every((x) => largeur(x) === 80)).toBe(true);
    const n = l.map(nu);
    expect(n[0]!.startsWith('╭') && n[0]!.endsWith('╮')).toBe(true);
    expect(n.slice(1, -1).every((x) => x.startsWith('│') && x.endsWith('│'))).toBe(true);
    expect(n.at(-1)!.startsWith('╰') && n.at(-1)!.endsWith('╯')).toBe(true);
    expect(l[0]).toContain('38;5;244');
  });
  it('légendaire : double trait et or', () => {
    const l = lignes(cadre('T', corps, COULEUR, { rarete: 'legendaire' }));
    const n = l.map(nu);
    expect(n[0]!.startsWith('╔') && n[1]!.startsWith('║') && n.at(-1)!.startsWith('╚')).toBe(true);
    expect(l.every((x) => largeur(x) === 80)).toBe(true);
    expect(l[1]).toContain('38;5;220');
  });
  it('couleur de bordure explicite', () => {
    expect(cadre('T', ['x'], COULEUR, { couleur: 196 })).toContain('38;5;196');
  });
  it('ligne coupée : SGR équilibrés', () => {
    for (const x of lignes(cadre('T', corps, COULEUR)).slice(1, -1)) {
      const codes = [...x.matchAll(/\x1b\[([0-9;]*)m/g)].map((m) => m[1]);
      expect(codes.at(-1)).toBe('0');
    }
  });
  it('titre trop long : largeur conservée', () => {
    for (const st of [COULEUR, BRUT]) {
      expect(lignes(cadre('X'.repeat(200), ['a'], st)).every((x) => largeur(x) === 80)).toBe(true);
    }
  });
  it('BRUT : ASCII', () => {
    const l = lignes(cadre('TITRE', ['court'], BRUT));
    expect(l[0]!.startsWith('+=')).toBe(true);
    expect(l[1]).toBe('| court' + ' '.repeat(71) + ' |');
    expect(l[2]!.startsWith('+---')).toBe(true);
    expect(l.join('')).not.toContain('\x1b');
  });
});
