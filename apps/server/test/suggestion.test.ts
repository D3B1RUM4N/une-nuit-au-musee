import { describe, expect, it } from 'vitest';
import { suggerer } from '../src/http/suggestion.ts';

const motifs = [
  '/',
  '/nouvelle',
  '/verite',
  '/souvenirs',
  '/casse-briques',
  '/p/:id',
  '/p/:id/caisses',
  '/p/:id/caisse/:type',
  '/p/:id/jouer/:jeu',
];
const valeurs = {
  ':type': ['bronze', 'argent', 'or'],
  ':jeu': ['roulette', 'machine', 'roue', 'grattage'],
};
const s = (c: string) => suggerer(c, motifs, valeurs);

describe('suggerer', () => {
  it('corrige les fautes de frappe', () => {
    expect(s('/p/f7882b/caisses/bronz')).toBe('/p/f7882b/caisse/bronze');
    expect(s('/verit')).toBe('/verite');
    expect(s('/nouvlle')).toBe('/nouvelle');
    expect(s('/p/f7882b/jouer/rouletter')).toBe('/p/f7882b/jouer/roulette');
  });
  it('ignore le / final', () => {
    expect(s('/verite/')).toBe('/verite');
  });
  it('ne suggère rien pour un chemin valide', () => {
    expect(s('/verite')).toBeNull();
    expect(s('/p/f7882b/caisse/bronze')).toBeNull();
  });
  it('renvoie null si trop éloigné, id invalide ou segment trop long', () => {
    expect(s('/zzzzzzzz')).toBeNull();
    expect(s('/p/ZZZ/caisse/bronze')).toBeNull();
    expect(s(`/${'a'.repeat(61)}`)).toBeNull();
  });
  it('ne recopie jamais le texte utilisateur hors id valide', () => {
    expect(s('/p/f7882b/caisses/bronz')).not.toContain('bronz"');
    expect(s('/verit?<script>')).toBeNull();
  });
});
