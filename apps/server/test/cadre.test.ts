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
    // contenu seul, entre les bordures peintes (qui finissent toujours par \x1b[0m)
    const contenus = lignes(cadre('T', corps, COULEUR)).slice(1, -1)
      .map((x) => x.match(/^\x1b\[[0-9;]*m│\x1b\[0m (.*) \x1b\[[0-9;]*m│\x1b\[0m$/)![1]!);
    expect(contenus.length).toBeGreaterThan(2);
    const peints = contenus.slice(1);
    for (const c of peints) expect(c.trimEnd().endsWith('\x1b[0m')).toBe(true);
    for (const c of peints.slice(1)) expect(c.startsWith('\x1b[3m')).toBe(true);
    expect(contenus[0]!.trimEnd()).toBe('court');
  });
  it('titre trop long : largeur conservée', () => {
    for (const st of [COULEUR, BRUT]) {
      expect(lignes(cadre('X'.repeat(200), ['a'], st)).every((x) => largeur(x) === 80)).toBe(true);
    }
  });
  it('BRUT : ASCII', () => {
    const l = lignes(cadre('TITRE', ['court'], BRUT));
    expect(l[0]!.startsWith('+=')).toBe(true);
    expect(l[1]).toBe('| court' + ' '.repeat(78 - 2 - 'court'.length) + ' |');
    expect(l[2]!.startsWith('+---')).toBe(true);
    expect(l.join('')).not.toContain('\x1b');
  });
});
