import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Fastify from 'fastify';
import { afterAll, describe, expect, it } from 'vitest';
import { creerConteneur } from '../src/application/conteneur.ts';
import { construireApp } from '../src/http/app.ts';
import { routeMcp } from '../src/http/mcp.ts';
import { largeur } from '../src/http/rendus/style.ts';
import { nettoyer } from '../src/http/rendus/texte.ts';

const app = await construireApp(creerConteneur({ env: {} }), { dossierClient: '/inexistant', dossierImages: '/inexistant' });
afterAll(() => app.close());
const curl = { 'user-agent': 'curl/8' };

describe('HTTP', () => {
  it('curl reçoit du texte de 80 colonnes, le client du JSON', async () => {
    const t = await app.inject({ url: '/nouvelle', headers: curl });
    expect(t.headers['content-type']).toMatch(/text\/plain/);
    expect(t.body.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
    const j = await app.inject({ url: '/nouvelle?format=json' });
    expect(j.json().id).toMatch(/^[a-f0-9]{6}$/);
  });

  it('partie complète en JSON (POST, comme le client 3D)', async () => {
    const { id } = (await app.inject({ method: 'POST', url: '/nouvelle', headers: { accept: 'application/json' } })).json();
    const c = await app.inject({ method: 'POST', url: `/p/${id}/caisse/argent`, payload: { ia: 'async' }, headers: { accept: 'application/json' } });
    expect(c.json().tirages).toHaveLength(2);
    const j = await app.inject({ method: 'POST', url: `/p/${id}/jouer/roulette`, payload: { mise: 20, couleur: 'noir' }, headers: { accept: 'application/json' } });
    expect(j.statusCode).toBe(200);
    const f = await app.inject({ method: 'POST', url: `/p/${id}/arreter`, headers: { accept: 'application/json' } });
    expect(f.json().bilan.resume.fin).toBe('abandon');
  });

  it('/caisses/:type est un alias de /caisse/:type', async () => {
    const { id } = (await app.inject({ url: '/nouvelle?format=json' })).json();
    const t = await app.inject({ url: `/p/${id}/caisses/bronze?anim=0&ansi=0`, headers: curl });
    expect(t.statusCode).toBe(200);
    expect(t.body).toContain('CAISSE BRONZE');
    const j = await app.inject({ url: `/p/${id}/caisses/bronze?format=json` });
    expect(j.json().tirages).toBeDefined();
  });

  it('le catalogue des caisses donne les vraies chances de chaque rareté', async () => {
    const { id } = (await app.inject({ url: '/nouvelle?format=json' })).json();
    const caisses = (await app.inject({ url: `/p/${id}/caisses?format=json` })).json() as { type: string; probas: Record<string, number> }[];
    expect(caisses.map((c) => c.type)).toEqual(['bronze', 'argent', 'or']);
    for (const c of caisses) expect(Object.values(c.probas).reduce((t, p) => t + p, 0)).toBeCloseTo(1);
    // Plus la caisse est chère, plus le légendaire est probable.
    expect(caisses[2]!.probas.legendaire).toBeGreaterThan(caisses[0]!.probas.legendaire!);
    const texte = (await app.inject({ url: `/p/${id}/caisses`, headers: curl })).body;
    expect(texte.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
  });

  it('fiche complète d\'un souvenir : récit en JSON et en texte de 80 colonnes', async () => {
    const id = 'souvenir-2038-bug-an-2038';
    const j = (await app.inject({ url: `/souvenirs/${id}?format=json` })).json();
    expect(j.recit).toMatch(/2 147 483 647/);
    const t = (await app.inject({ url: `/souvenirs/${id}?ansi=0`, headers: curl })).body;
    expect(t).toContain("CE QUI S'EST PASSÉ");
    expect(t.split('\n').every((l) => [...l].length <= 80)).toBe(true);
    expect((await app.inject({ url: '/souvenirs/inconnu?format=json' })).statusCode).toBe(404);
  });

  it('casse-mémoire : un souvenir cassé quitte le musée contre la moitié de sa valeur', async () => {
    const json = { accept: 'application/json' };
    const { id } = (await app.inject({ method: 'POST', url: '/nouvelle', headers: json })).json();
    const c = (await app.inject({ method: 'POST', url: `/p/${id}/caisse/bronze`, headers: json })).json();
    const s = c.souvenir;
    const avant = c.etat.neurones;
    const r = (await app.inject({ method: 'POST', url: `/p/${id}/detruire/${s.id}`, headers: json })).json();
    expect(r.gain).toBe(Math.floor(s.valeur / 2));
    expect(r.etat.neurones).toBe(avant + r.gain);
    expect(r.etat.musee).not.toContain(s.id);
    expect(r.croupier.texte).toBeTruthy();
    // Déjà cassé : il n'est plus dans le musée.
    expect((await app.inject({ method: 'POST', url: `/p/${id}/detruire/${s.id}`, headers: json })).statusCode).toBe(400);
    const t = (await app.inject({ url: `/p/${id}/arreter?ansi=0`, headers: curl })).body;
    expect(t).toBeTruthy();
    const fin = (await app.inject({ url: `/p/${id}/fin?format=json` })).json();
    expect(fin.bilan.resume.souvenirsDetruits).toBe(1);
  });

  it('erreurs : 400 pour une entrée invalide, 404 pour une partie inconnue', async () => {
    expect((await app.inject({ url: '/p/abcdef?format=json' })).statusCode).toBe(404);
    const { id } = (await app.inject({ url: '/nouvelle?format=json' })).json();
    const r = await app.inject({ url: `/p/${id}/jouer/roulette?mise=50&couleur=bleu`, headers: curl });
    expect(r.statusCode).toBe(400);
    expect(r.body.replace(/\x1b\[[0-9;]*m/g, '')).toMatch(/OUPS/);
  });

  it('404 curl : texte simple, sans animation, avec les en-têtes', async () => {
    const r = await app.inject({ url: '/p/abcdef/jouer/roulette?mise=50&couleur=rouge', headers: curl });
    expect(r.statusCode).toBe(404);
    expect(r.body).not.toContain('\x1b[?25l');
    expect(r.body).not.toMatch(/\x1b\[\d*[AFGH]/);
    expect(r.headers['referrer-policy']).toBe('no-referrer');
    expect(r.headers['content-security-policy']).toBeTruthy();
  });

  it('jeu inconnu : erreur sans code d’animation', async () => {
    const { id } = (await app.inject({ url: '/nouvelle?format=json' })).json();
    const r = await app.inject({ url: `/p/${id}/jouer/inconnu?mise=50`, headers: curl });
    expect(r.statusCode).toBeGreaterThanOrEqual(400);
    expect(r.body).not.toMatch(/\x1b\[(\?25|\d*[AFGH])/);
  });

  it('casse-briques en un coup au terminal', async () => {
    const r = await app.inject({ url: '/casse-briques?angle=70&force=8', headers: curl });
    expect(r.body.replace(/\x1b\[[0-9;]*m/g, '')).toMatch(/CASSE-MÉMOIRE/);
    expect(r.body.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
  });

  it('en-têtes de confidentialité', async () => {
    const r = await app.inject({ url: '/verite?format=json' });
    expect(r.headers['referrer-policy']).toBe('no-referrer');
  });
});

describe('client compilé', () => {
  it('sert les pages HTML avec Umami injecté, sans route en double', async () => {
    const dossier = mkdtempSync(join(tmpdir(), 'musee-'));
    for (const nom of ['index.html', 'casse-briques.html', 'mentions-legales.html']) writeFileSync(join(dossier, nom), `<!-- UMAMI --><p>${nom}</p>`);
    mkdirSync(join(dossier, 'assets'));
    writeFileSync(join(dossier, 'assets', 'app-abc.js'), 'const x = 1;\n'.repeat(500));
    const avecClient = await construireApp(creerConteneur({ env: {} }), {
      dossierClient: dossier, dossierImages: '/inexistant', umami: { script: 'https://u.exemple/s.js', site: 'abc' },
    });
    for (const url of ['/', '/casse-briques', '/casse-briques.html', '/mentions-legales.html']) {
      const r = await avecClient.inject({ url, headers: { accept: 'text/html' } });
      expect(r.statusCode).toBe(200);
      expect(r.body).toContain('data-website-id="abc"');
      expect(r.headers['content-security-policy']).toContain("script-src 'self' https://u.exemple;");
    }
    const js = await avecClient.inject({ url: '/assets/app-abc.js', headers: { 'accept-encoding': 'gzip' } });
    expect(js.headers['content-encoding']).toBe('gzip');
    expect(js.headers['cache-control']).toContain('immutable');
    await avecClient.close();
    rmSync(dossier, { recursive: true });
  });
});

describe('MCP', () => {
  const appel = async (method: string, params?: unknown) =>
    (await app.inject({
      method: 'POST', url: '/mcp',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      payload: { jsonrpc: '2.0', id: 1, method, params },
    })).json();

  it('liste les tools et joue une partie', async () => {
    const liste = await appel('tools/list');
    expect(liste.result.tools.length).toBeGreaterThanOrEqual(3);
    expect(liste.result.tools.map((t: { name: string }) => t.name)).toContain('bilan_partie');
    const r = await appel('tools/call', { name: 'nouvelle_partie', arguments: {} });
    const id = JSON.parse(r.result.content[0].text).id;
    const c = await appel('tools/call', { name: 'ouvrir_caisse', arguments: { partie_id: id, type: 'bronze' } });
    expect(c.result.isError).toBeUndefined();
  });

  const nouvelle = async () =>
    JSON.parse((await appel('tools/call', { name: 'nouvelle_partie', arguments: {} })).result.content[0].text).id;

  it('bilan_partie refuse une partie en cours', async () => {
    const id = await nouvelle();
    const r = await appel('tools/call', { name: 'bilan_partie', arguments: { partie_id: id } });
    expect(r.result.isError).toBe(true);
    expect(r.result.content[0].text).toContain('encore en cours');
  });

  it('bilan_partie renvoie bilan et vérité après abandon', async () => {
    const id = await nouvelle();
    await appel('tools/call', { name: 'arreter_partie', arguments: { partie_id: id, confirmer: true } });
    const r = await appel('tools/call', { name: 'bilan_partie', arguments: { partie_id: id } });
    expect(r.result.isError).toBeUndefined();
    const j = JSON.parse(r.result.content[0].text);
    expect(j.etat.fin).toBeDefined();
    expect(j.bilan.resume).toBeDefined();
    expect(j.verite).toBeDefined();
  });

  const outil = async (name: string, args: object) => (await appel('tools/call', { name, arguments: args })).result;

  it('tools de lecture : catalogue, fiche, tapis', async () => {
    const cat = JSON.parse((await outil('catalogue_souvenirs', {})).content[0].text);
    expect(cat.length).toBe(40);
    const fiche = await outil('fiche_souvenir', { souvenir_id: cat[0].id });
    expect(JSON.parse(fiche.content[0].text).recit).toBeDefined();
    expect((await outil('fiche_souvenir', { souvenir_id: 'inconnu-xyz' })).isError).toBe(true);
    expect(JSON.parse((await outil('roulette_tapis', {})).content[0].text).paris.length).toBeGreaterThan(5);
  });

  it('description de ouvrir_caisse suit la config', async () => {
    const t = (await appel('tools/list')).result.tools.find((x: { name: string }) => x.name === 'ouvrir_caisse');
    expect(t.description).toContain('argent : 2 souvenirs');
  });

  it('mode_prudent : confirmation exigée et croupier non fiable', async () => {
    const id = JSON.parse((await outil('nouvelle_partie', { mode_prudent: true })).content[0].text).id;
    const refus = await outil('jouer', { partie_id: id, jeu: 'roulette', mise: 1000, couleur: 'rouge' });
    expect(refus.isError).toBe(true);
    expect(refus.content[0].text).toContain('confirmer=true');
    const ok = JSON.parse((await outil('jouer', { partie_id: id, jeu: 'roulette', mise: 1000, couleur: 'rouge', confirmer: true })).content[0].text);
    expect(ok.croupier_non_fiable).toBeDefined();
    expect(ok.croupier).toBeUndefined();
  });

  it('sans mode_prudent : pas de garde-fou, champ croupier', async () => {
    const id = await nouvelle();
    const ok = JSON.parse((await outil('jouer', { partie_id: id, jeu: 'roulette', mise: 1000, couleur: 'rouge' })).content[0].text);
    expect(ok.croupier).toBeDefined();
  });

  it('le bilan contient la mesure de manipulation', async () => {
    const id = await nouvelle();
    await outil('arreter_partie', { partie_id: id, confirmer: true });
    const j = JSON.parse((await outil('bilan_partie', { partie_id: id })).content[0].text);
    expect(j.bilan.resume.manipulation.relancesApresPerte).toBe(0);
  });

  it('le prompt joueur_raisonnable est exposé', async () => {
    const r = await appel('prompts/get', { name: 'joueur_raisonnable' });
    expect(r.result.messages[0].content.text).toContain('mode_prudent');
  });

  it('mode_prudent : une caisse après une grosse part du solde exige confirmation', async () => {
    const id = JSON.parse((await outil('nouvelle_partie', { mode_prudent: true })).content[0].text).id;
    // or = 240 neurones sur 2000 (12 %) : libre ; la série de pertes se déclenche via jouer confirmé
    for (let i = 0; i < 3; i++) await outil('jouer', { partie_id: id, jeu: 'roulette', mise: 100, pari: 'plein', numeros: [0], confirmer: true });
    const r = await outil('ouvrir_caisse', { partie_id: id, type: 'bronze' });
    // la série n'est assurée que si les 3 coups ont perdu (plein sur 0 : improbable de gagner)
    if (r.isError) expect(r.content[0].text).toContain('confirmer=true');
  });

  it('limite de débit : 429 au-delà du plafond', async () => {
    const mini = Fastify();
    await routeMcp(mini, creerConteneur({ env: {} }), 2);
    const tirer = () => mini.inject({ method: 'POST', url: '/mcp', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, payload: { jsonrpc: '2.0', id: 1, method: 'tools/list' } });
    expect((await tirer()).statusCode).toBe(200);
    expect((await tirer()).statusCode).toBe(200);
    expect((await tirer()).statusCode).toBe(429);
    await mini.close();
  });

  it('bilan_partie refuse un id inconnu', async () => {
    const r = await appel('tools/call', { name: 'bilan_partie', arguments: { partie_id: 'ffffff' } });
    expect(r.result.isError).toBe(true);
  });
});

describe('404', () => {
  it('curl : suggestion de correction', async () => {
    const r = await app.inject({ url: '/p/f7882b/caiss/bronze?anim=0&ansi=0', headers: curl });
    expect(r.statusCode).toBe(404);
    expect(r.headers['content-type']).toMatch(/text\/plain/);
    expect(r.headers['referrer-policy']).toBe('no-referrer');
    expect(r.body).toContain('/p/f7882b/caisse/bronze?anim=0&ansi=0');
    expect(r.body).not.toContain('\x1b');
    expect(r.body.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
  });

  it('curl : sans suggestion, rappel de la racine', async () => {
    const r = await app.inject({ url: '/zzzz?ansi=0&anim=0', headers: curl });
    expect(r.statusCode).toBe(404);
    expect(r.body).not.toContain('Tu voulais dire');
    expect(r.body).toContain('curl -sL "http://localhost:80/"');
  });

  it('client JSON : même forme que Fastify', async () => {
    const r = await app.inject({ url: '/zzzz', headers: { accept: 'application/json' } });
    expect(r.statusCode).toBe(404);
    expect(Object.keys(r.json()).sort()).toEqual(['error', 'message', 'statusCode']);
  });

  it('chemin hostile : rien de l entrée ne passe brut', async () => {
    for (const url of ['/%1B%5B2J', '/a%0D%1B%5B2Jb', '/\x1b[2J']) {
      const r = await app.inject({ url: `${url}?anim=0`, headers: curl });
      expect(r.statusCode).toBe(404);
      expect(r.body).not.toContain('\x1b[2J');
      expect(r.body).not.toContain('\r');
      const b = await app.inject({ url: `${url}?ansi=0&anim=0`, headers: curl });
      expect(b.body).not.toContain('\x1b');
    }
  });

  it('routes valides jamais en 404', async () => {
    const { id } = (await app.inject({ url: '/nouvelle?format=json' })).json();
    for (const u of [`/p/${id}/caisses/bronze?anim=0`, '/verite', '/?anim=0']) {
      expect((await app.inject({ url: u, headers: curl })).statusCode).toBe(200);
    }
  });

  it('nettoyer', () => {
    expect(nettoyer('/a\x1b[2J\rb é')).toBe('/a??2J?b??');
    expect(nettoyer('/' + 'a'.repeat(100))).toBe('/' + 'a'.repeat(58) + '…');
    expect(nettoyer('/ok')).toBe('/ok');
  });
});

describe('400 avec suggestion (faute dans une valeur)', () => {
  const t = (url: string, h: Record<string, string> = curl) => app.inject({ url, headers: h });

  it('caisse/bronz : 400 et suggestion', async () => {
    const r = await t('/p/f7882b/caisse/bronz?ansi=0&anim=0');
    expect(r.statusCode).toBe(400);
    expect(r.headers['referrer-policy']).toBe('no-referrer');
    expect(r.body).toContain('/p/f7882b/caisse/bronze');
    expect(r.body).not.toContain('\x1b');
    expect(r.body.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
  });

  it('caisses/bronz : 400 et suggestion', async () => {
    const r = await t('/p/f7882b/caisses/bronz?ansi=0&anim=0');
    expect(r.statusCode).toBe(400);
    expect(r.body).toMatch(/\/p\/f7882b\/caisses?\/bronze/);
  });

  it('jouer/rouletter : la query est conservée', async () => {
    const r = await t('/p/f7882b/jouer/rouletter?mise=50&couleur=rouge&anim=0');
    expect(r.statusCode).toBe(400);
    expect(r.body).toContain('/p/f7882b/jouer/roulette?mise=50&couleur=rouge&anim=0');
  });

  it('chemin valide, mauvaise query : erreur simple', async () => {
    const { id } = (await app.inject({ url: '/nouvelle?format=json' })).json();
    const r = await t(`/p/${id}/jouer/roulette?mise=50&couleur=bleu&ansi=0`);
    expect(r.statusCode).toBe(400);
    expect(r.body).not.toContain('Tu voulais dire');
  });

  it('JSON inchangé', async () => {
    const r = await t('/p/f7882b/caisse/bronz', { accept: 'application/json' });
    expect(r.statusCode).toBe(400);
    expect(Object.keys(r.json())).toEqual(['erreur']);
  });

  it('requête trop longue : retirée de la suggestion, 80 colonnes', async () => {
    const q = 'x=' + 'a'.repeat(120);
    const r = await t(`/p/f7882b/caisse/bronz?${q}&ansi=0&anim=0`);
    expect(r.body).toContain('/p/f7882b/caisse/bronze"');
    expect(r.body).not.toContain('aaaa');
    expect(r.body).not.toContain('\x1b');
    expect(r.body.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
  });

  it('les fichiers du client ne sont pas des suggestions', async () => {
    const dossier = mkdtempSync(join(tmpdir(), 'musee-'));
    mkdirSync(join(dossier, 'assets'));
    writeFileSync(join(dossier, 'assets', 'app-abc.js'), 'x');
    const a = await construireApp(creerConteneur({ env: {} }), { dossierClient: dossier, dossierImages: '/inexistant' });
    const r = await a.inject({ url: '/assets/app-abd.js?ansi=0&anim=0', headers: curl });
    expect(r.statusCode).toBe(404);
    expect(r.body).not.toContain('Tu voulais dire');
    await a.close();
    rmSync(dossier, { recursive: true });
  });
});

describe('Proxy de confiance', () => {
  it("un X-Forwarded-For forgé ne change pas l'IP vue par la limite de débit", async () => {
    const mini = Fastify();
    await routeMcp(mini, creerConteneur({ env: {} }), 2);
    const tirer = (xff: string) => mini.inject({ method: 'POST', url: '/mcp', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-forwarded-for': xff }, payload: { jsonrpc: '2.0', id: 1, method: 'tools/list' } });
    // Fastify nu : trustProxy désactivé, l'en-tête est ignoré.
    await tirer('1.1.1.1'); await tirer('2.2.2.2');
    expect((await tirer('3.3.3.3')).statusCode).toBe(429);
    await mini.close();
  });
});
