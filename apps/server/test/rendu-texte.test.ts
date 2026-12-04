import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { creerConteneur } from '../src/application/conteneur.ts';
import { construireApp } from '../src/http/app.ts';
import { couper } from '../src/http/rendus/texte.ts';
import { largeur } from '../src/http/rendus/style.ts';

const app = await construireApp(creerConteneur({ env: {} }), { dossierClient: '/inexistant', dossierImages: '/inexistant' });
afterAll(() => app.close());
const h = { 'user-agent': 'curl/8', host: 'localhost:3000' };
const get = async (url: string) => (await app.inject({ url, headers: h })).body;
const nouvelle = async () => (await app.inject({ url: '/nouvelle?format=json' })).json().id as string;
const ref = (f: string) => readFileSync(new URL(`./ref/${f}`, import.meta.url), 'utf8');

describe('rendu texte ANSI', () => {
  it('ansi=0 : aucun code d’échappement, rendus identiques aux références', async () => {
    const id = await nouvelle();
    for (const u of [`/p/${id}`, `/p/${id}/caisses`, `/p/${id}/caisse/or`, `/p/${id}/jouer/roue?mise=20`, '/verite', '/casse-briques?angle=70&force=8', `/p/${id}/jouer/roulette?mise=50&couleur=bleu`]) {
      expect(await get(`${u}${u.includes('?') ? '&' : '?'}ansi=0`)).not.toContain('\x1b');
    }
    expect(await get('/verite?ansi=0')).toBe(ref('verite.txt'));
    expect(await get('/casse-briques?angle=70&force=8&ansi=0')).toBe(ref('casse.txt'));
  });

  it('défaut : couleurs, et 80 colonnes visibles', async () => {
    const id = await nouvelle();
    const b = await get(`/p/${id}/caisse/bronze`);
    expect(b).toContain('\x1b[');
    expect(b.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
  });

  it('une réplique de 300 caractères reste dans 80 colonnes', () => {
    const l = couper(`\x1b[3m${'mot '.repeat(75)}\x1b[0m`);
    expect(l.length).toBeGreaterThan(1);
    expect(l.every((x) => largeur(x) <= 78)).toBe(true);
  });

  it('la ligne de suite donne l’URL complète', async () => {
    const id = await nouvelle();
    const c = await get(`/p/${id}/caisse/bronze?ansi=0`);
    expect(c).toContain(`Suite : curl -sL "http://localhost:3000/p/${id}"`);
    const j = await get(`/p/${id}/jouer/roue?mise=20&ansi=0`);
    expect(j).toContain(`Suite : curl -sL "http://localhost:3000/p/${id}"`);
    expect(j).not.toContain('$P');
  });
});
