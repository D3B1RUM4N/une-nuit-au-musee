import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { creerConteneur } from '../src/application/conteneur.ts';
import { construireApp } from '../src/http/app.ts';
import { caisse, couper, erreur, jeu } from '../src/http/rendus/texte.ts';
import { BRUT, COULEUR, largeur } from '../src/http/rendus/style.ts';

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
      expect(await get(`${u}${u.includes('?') ? '&' : '?'}ansi=0&anim=0`)).not.toContain('\x1b');
    }
    expect(await get('/?ansi=0&anim=0')).toBe(ref('accueil.txt'));
    expect(await get('/verite?ansi=0')).toBe(ref('verite.txt'));
    expect(await get('/casse-briques?angle=70&force=8&ansi=0')).toBe(ref('casse.txt'));
  });

  it('défaut : couleurs, et 80 colonnes visibles', async () => {
    const id = await nouvelle();
    const b = await get(`/p/${id}/caisse/bronze?anim=0`);
    expect(b).toContain('\x1b[');
    expect(b.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
  });

  it('l’aide rappelle ansi=0&anim=0 pour fichiers et tuyaux', async () => {
    const t = await get('/nouvelle');
    expect(t).toContain('anim=0');
    expect(t.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
  });

  it('l’accueil rappelle aussi anim=0, sauf avec ansi=0', async () => {
    const t = await get('/?anim=0');
    expect(t).toContain('anim=0');
    expect(await get('/?ansi=0&anim=0')).not.toContain('anim=0');
    expect(await get('/nouvelle?ansi=0&anim=0')).not.toContain('anim=0');
    expect(t.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
  });

  it('accueil : titre, pitch de 3 lignes, commandes, sans HTML, 80 colonnes', async () => {
    const t = await get('/?ansi=0&anim=0');
    const lignes = t.split('\n');
    expect(lignes[0]).toContain('UNE NUIT AU MUSÉE');
    const corps = lignes.slice(1).map((l) => l.replace(/^\| ?| *\|$/g, ''));
    const fin = corps.findIndex((l) => l === '');
    expect(corps.slice(0, fin).filter(Boolean)).toHaveLength(3);
    for (const c of ['/nouvelle', '/verite', '/classement', '/souvenirs', '/casse-briques', '/p/<id>/caisses', '/p/<id>/jouer/roulette']) expect(t).toContain(c);
    expect(t).not.toContain('<html');
    expect(lignes.every((l) => largeur(l) <= 80)).toBe(true);
  });

  it('nouvelle partie : lien pour la voir dans le navigateur', async () => {
    const id = await nouvelle();
    for (const u of ['/nouvelle', `/p/${id}`]) {
      const t = await get(`${u}${u.includes('?') ? '&' : '?'}ansi=0&anim=0`);
      expect(t).toContain('Vois ta partie dans le navigateur :');
      expect(t).toMatch(/http:\/\/localhost:3000\/p\/[\w-]+/);
      expect(t.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
    }
  });

  it('parcours : chaque écran dit où aller ensuite, et la vérité oppose musée et casino', async () => {
    const id = await nouvelle();
    for (const u of ['/verite', '/classement', '/souvenirs', '/souvenirs/souvenir-2026-eclipse-12-aout', `/p/${id}/arreter`]) {
      const t = await get(`${u}${u.includes('?') ? '&' : '?'}ansi=0&anim=0`);
      expect(t, u).toMatch(/Ensuite : curl -sL "http:\/\/localhost:3000\//);
      expect(t.split('\n').every((l) => largeur(l) <= 80), u).toBe(true);
    }
    expect(await get('/verite?ansi=0')).toContain('le musée garde la mémoire, le casino la vend');
  });

  it('curl -d (form-urlencoded) agit comme le JSON', async () => {
    const id = await nouvelle();
    const post = (url: string, payload: string) => app.inject({ method: 'POST', url, payload, headers: { ...h, 'content-type': 'application/x-www-form-urlencoded' } });
    const r = await post(`/p/${id}/jouer/roulette?ansi=0&anim=0`, 'mise=50&pari=rouge');
    expect(r.statusCode).toBe(200);
    expect(r.body).toContain('ROULETTE');
    expect((await post(`/p/${id}/caisse/bronze?ansi=0&anim=0`, '')).statusCode).toBe(200);
    expect((await post('/nouvelle?ansi=0&anim=0', 'nom=Ada')).statusCode).toBe(200);
  });

  it('/p/<id> : HTML (client 3D) au navigateur, texte à curl, JSON au client', async () => {
    const dossier = mkdtempSync(join(tmpdir(), 'client-'));
    writeFileSync(join(dossier, 'index.html'), '<!doctype html><title>client</title>');
    const a = await construireApp(creerConteneur({ env: {} }), { dossierClient: dossier, dossierImages: '/inexistant' });
    const id = (await a.inject({ url: '/nouvelle?format=json' })).json().id as string;
    const nav = await a.inject({ url: `/p/${id}`, headers: { accept: 'text/html', 'user-agent': 'Mozilla/5.0' } });
    expect(nav.headers['content-type']).toContain('text/html');
    expect(nav.body).toContain('<title>client</title>');
    expect((await a.inject({ url: `/p/${id}?ansi=0`, headers: h })).body).toContain(`PARTIE ${id}`);
    expect((await a.inject({ url: `/p/${id}`, headers: { accept: 'application/json' } })).json().id).toBe(id);
    await a.close();
  });

  it('une réplique de 300 caractères reste dans 80 colonnes', () => {
    const l = couper(`\x1b[3m${'mot '.repeat(75)}\x1b[0m`);
    expect(l.length).toBeGreaterThan(1);
    expect(l.every((x) => largeur(x) <= 78)).toBe(true);
  });

  it('la ligne de suite donne l’URL complète', async () => {
    const id = await nouvelle();
    const c = await get(`/p/${id}/caisse/bronze?ansi=0&anim=0`);
    expect(c).toContain(`Suite : curl -sL "http://localhost:3000/p/${id}"`);
    const j = await get(`/p/${id}/jouer/roue?mise=20&ansi=0&anim=0`);
    expect(j).toContain(`Suite : curl -sL "http://localhost:3000/p/${id}"`);
    expect(j).not.toContain('$P');
  });
});

describe('rendu réel : couleurs équilibrées sur les lignes coupées', () => {
  const st = COULEUR;
  const sain = (s: string) => {
    const nu = (x: string) => x.replace(/\x1b\[[0-9;]*m/g, '');
    for (const l of s.split('\n').filter((x) => /^[│║]/.test(nu(x)))) {
      expect(largeur(l)).toBe(80);
      // contenu seul : la bordure peinte finit toujours par \x1b[0m
      const contenu = l.match(/^\x1b\[[0-9;]*m[│║]\x1b\[0m (.*) \x1b\[[0-9;]*m[│║]\x1b\[0m$/)![1]!;
      const codes = [...contenu.matchAll(/\x1b\[([0-9;]*)m/g)].map((m) => m[1]);
      if (codes.length) expect(codes.at(-1)).toBe('0');
      expect(/ [│║]$/.test(nu(l))).toBe(true);
    }
    expect(s).toContain('\x1b[');
  };
  const etat = { id: 'abc123', neurones: 1, fin: null, progression: { obtenus: 1, total: 40 } };
  const souv = { titre: 'T'.repeat(60), annee: 2030, rarete: 'legendaire', valeur: 999, ascii: 'x', description: 'd' };
  it('erreur longue', () => sain(erreur('mot '.repeat(60), st)));
  it('caisse à titre long', () => {
    const t = { doublon: false, souvenir: souv, remboursement: 500 };
    const r = { caisse: 'or', defilement: ['a'], souvenir: souv, etat, tirages: [t, t], croupier: null } as never;
    sain(caisse(r, 'http://h', st));
  });
  it('caisse légendaire : cadre doré double et étincelles, 80 colonnes', () => {
    const r = { caisse: 'or', defilement: ['a'], souvenir: { ...souv, titre: 'T' }, etat, tirages: [], doublon: false, croupier: null } as never;
    const s = caisse(r, 'http://h', st);
    expect(s).toContain('╔');
    expect(s).toContain('✦');
    expect(s).toContain('38;5;220');
    expect(s.split('\n').filter(Boolean).every((l) => largeur(l) === 80)).toBe(true);
  });
  it('caisse commune : bords arrondis, pas d’étincelles', () => {
    const r = { caisse: 'or', defilement: ['a'], souvenir: { ...souv, rarete: 'commun' }, etat, tirages: [], doublon: false, croupier: null } as never;
    const s = caisse(r, 'http://h', st);
    expect(s).toContain('╭');
    expect(s).not.toContain('✦');
  });
  it('caisse légendaire en BRUT : ASCII pur', () => {
    const r = { caisse: 'or', defilement: ['a'], souvenir: souv, etat, tirages: [], doublon: false, croupier: null } as never;
    const s = caisse(r, 'http://h', BRUT);
    expect(s).toContain('+===');
    expect(s).not.toMatch(/[╭╔✦\x1b]/);
  });
  it('jeu à longue liste de souvenirs perdus', () => {
    const ids = Array.from({ length: 12 }, (_, i) => `souvenir-long-${i}`);
    const r = { jeu: 'roue', mise: 1, souvenirs: ids, total: 1, details: { segments: [0], index: 0 }, gagne: false, gain: 0, presque: false, recuperes: [], perdus: ids, croupier: null, etat } as never;
    sain(jeu(r, 'http://h', st));
  });
});
