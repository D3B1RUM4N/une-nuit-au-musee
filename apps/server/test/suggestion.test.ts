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
  it('seuil : 1 édition sous 5 caractères, 2 sinon', () => {
    expect(s('/p/f7882b/jouer/roux')).toBe('/p/f7882b/jouer/roue'); // 4 car., 1 édition
    expect(s('/p/f7882b/jouer/rxux')).toBeNull(); // 4 car., 2 éditions
    expect(s('/p/f7882b/jouer/rouxx')).toBeNull();
    expect(s('/p/f7882b/caisse/ar')).toBe('/p/f7882b/caisse/or'); // 2 car., 1 édition
    expect(s('/p/f7882b/caisse/xx')).toBeNull(); // 2 car., 2 éditions
    expect(s('/p/f7882b/caisse/bronxx')).toBe('/p/f7882b/caisse/bronze'); // 6 car., 2
    expect(s('/p/f7882b/caisse/brxxxe')).toBeNull(); // 3
    expect(s('/p/f7882b/jouer/rouletxx')).toBe('/p/f7882b/jouer/roulette'); // 8 car., 2
    expect(s('/p/f7882b/jouer/rouxetxx')).toBeNull(); // 3
    // "jouer" fait exactement 5 caractères : seuil 2
    expect(s('/p/f7882b/jouxx/roue')).toBe('/p/f7882b/jouer/roue');
    expect(s('/p/f7882b/jxuxx/roue')).toBeNull();
    // "p" fait 1 caractère : seuil 1
    expect(s('/q/f7882b')).toBe('/p/f7882b');
    expect(s('/qq/f7882b')).toBeNull();
  });
  it('exige le même nombre de segments', () => {
    expect(s('/p/f7882b/jouer')).toBeNull();
    expect(s('/p/f7882b/caisse')).toBe('/p/f7882b/caisses'); // 3 segments : proche de /caisses
    expect(s('/p/f7882b/caisse/bronze/extra')).toBeNull();
  });
  it('valide strictement :id et le garde tel quel', () => {
    for (const id of ['F7882B', 'f7882', 'f7882bb', 'g78823']) {
      expect(s(`/p/${id}/caisses/bronz`)).toBeNull();
    }
    expect(s('/p/a1b2c3/caisses/bronz')).toBe('/p/a1b2c3/caisse/bronze');
  });
  it('cas limites : racine, /p/:id, vide', () => {
    expect(s('/p/f7882b')).toBeNull();
    expect(s('/')).toBeNull();
    expect(s('')).toBe('/');
    expect(s('//')).toBe('/');
  });
  it('départage les égalités par l\'ordre des motifs', () => {
    expect(suggerer('/aaad', ['/aaab', '/aaac'], {})).toBe('/aaab');
    expect(suggerer('/aaad', ['/aaac', '/aaab'], {})).toBe('/aaac');
  });
  it('ne recopie jamais le texte utilisateur', () => {
    expect(s('/verit\u001b')).toBe('/verite');
    expect(s('/p/f7882b/jouer/roulett\u001b')).toBe('/p/f7882b/jouer/roulette');
    expect(s('/p/f7882b/jouer/roulett<')).toBe('/p/f7882b/jouer/roulette');
    expect(s('/p/f7882b/caisse/bronz"')).toBe('/p/f7882b/caisse/bronze');
    const entrees = [
      '/p/f7882b/caisses/bronz', '/verit', '/verit/', '/nouvlle', '/souvenir', '/casse-brique',
      '/p/f7882b/jouer/rouletter', '/p/f7882b/jouxx/roux', '/p/f7882b/caisse/ar', '/', '', '//',
      '/verit\u001b', '/p/a1b2c3/jouer/machin', '/p/f7882b/jouer/rouletT<',
    ];
    for (const e of entrees) {
      const r = s(e);
      if (r === null) continue;
      expect(r).toMatch(/^(\/[a-z0-9-]+)+$|^\/$/);
      if (r.startsWith('/p/')) expect(r).toMatch(/^\/p\/[a-f0-9]{6}(\/[a-z0-9-]+)*$/);
    }
  });
});
