import { PassThrough } from 'node:stream';
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { diffuser, imagesAccueil, imagesCaisse, imagesJeu } from '../src/http/rendus/animation.ts';
import { BRUT, COULEUR, largeur } from '../src/http/rendus/style.ts';
import * as texte from '../src/http/rendus/texte.ts';
import { creerConteneur } from '../src/application/conteneur.ts';
import { construireApp } from '../src/http/app.ts';
import { repondre } from '../src/http/negociation.ts';

const images = ['a1\na2\n', 'b1\nb2\n', 'c1\nc2\n'];

describe('diffuser', () => {
  it('redessine sur place et garde la dernière image', async () => {
    const s = new PassThrough();
    let sortie = '';
    s.on('data', (d) => (sortie += d));
    const t = Date.now();
    await diffuser(s, images, 90);
    expect(Date.now() - t).toBeLessThanOrEqual(190);
    expect(sortie).toBe(`${images[0]}\x1b[2A\x1b[J${images[1]}\x1b[2A\x1b[J${images[2]}`);
  });

  it('ne lève pas si le flux est détruit', async () => {
    const s = new PassThrough();
    setTimeout(() => s.destroy(), 10);
    await expect(diffuser(s, images, 90)).resolves.toBeUndefined();
  });
});

describe('repondre animé', () => {
  const app = Fastify();
  app.addHook('onRequest', async (_r, reply) => {
    reply.header('referrer-policy', 'no-referrer');
  });
  app.get('/t', (req, reply) => repondre(req, reply, {}, () => 'fin\n', () => images));
  app.get('/u', (req, reply) => repondre(req, reply, {}, () => 'fin\n', () => ['x\n']));
  const get = (url: string) => app.inject({ url, headers: { 'user-agent': 'curl/8' } });

  it('anim=0 : texte seul', async () => {
    const r = await get('/t?anim=0');
    expect(r.body).toBe('fin\n');
  });
  it('une seule image : pas d\'animation', async () => {
    expect((await get('/u')).body).toBe('fin\n');
  });
  it('animé : images + referrer-policy', async () => {
    const r = await get('/t');
    expect(r.statusCode).toBe(200);
    expect(r.headers['referrer-policy']).toBe('no-referrer');
    expect(r.headers['content-type']).toContain('text/plain');
    expect(r.headers['x-accel-buffering']).toBe('no');
    expect(r.body).toContain('\x1b[2A\x1b[J');
    expect(r.body.endsWith(images[2]!)).toBe(true);
  });
});

describe('images de coup et de caisse', () => {
  const etat = { id: 'abc123', neurones: 10, fin: null, progression: { obtenus: 1, total: 40 } };
  const souv = { titre: 'Titre', annee: 2030, rarete: 'rare', valeur: 100, ascii: 'x', description: 'd' };
  const base = (jeu: string, details: object) => ({ jeu, mise: 5, souvenirs: [], total: 5, multiplicateur: 0, gain: 0, gagne: false, presque: false, details, recuperes: [], perdus: [], croupier: { texte: 'REPLIQUE-FINALE' }, etat }) as never;
  const jeux = {
    roulette: base('roulette', { numero: 17, tombe: 'noir', couleur: 'rouge' }),
    machine: base('machine', { rouleaux: ['AAA', 'BBB', 'CCC'] }),
    roue: base('roue', { segments: [0, 2, 5, 10], index: 3 }),
    grattage: base('grattage', { grille: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] }),
  } as Record<string, never>;

  for (const [nom, r] of Object.entries(jeux)) {
    it(`${nom} : 6 à 12 images, dernière = rendu final, jamais plus hautes`, () => {
      const im = imagesJeu(r, 'http://h', BRUT);
      expect(im.length).toBeGreaterThanOrEqual(6);
      expect(im.length).toBeLessThanOrEqual(12);
      expect(im.at(-1)).toBe(texte.jeu(r, 'http://h', BRUT));
      const h = (x: string) => x.split('\n').length;
      for (const x of im) {
        expect(x.endsWith('\n')).toBe(true);
        expect(x.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
        expect(h(x)).toBeLessThanOrEqual(h(im.at(-1)!));
      }
      for (const x of im.slice(0, -1)) expect(x).not.toContain('REPLIQUE-FINALE');
    });
  }

  it('roulette : plusieurs numéros avant le numéro final', () => {
    const im = imagesJeu(jeux.roulette!, 'http://h', BRUT).slice(0, -1);
    const nums = new Set(im.map((x) => /roule\.\.\. (\d+)/.exec(x)![1]));
    expect(nums.size).toBeGreaterThan(3);
    expect(im.at(-1)).toContain('roule... 17');
  });

  it('machine : rouleaux fixés de gauche à droite', () => {
    const im = imagesJeu(jeux.machine!, 'http://h', BRUT).slice(0, -1);
    const fixes = (x: string) => (x.match(/\[ (.{7}) \| (.{7}) \| (.{7}) \]/)!.slice(1) as string[]).map((c, j) => c.trim() === ['AAA', 'BBB', 'CCC'][j]);
    // Indice à partir duquel un rouleau reste sur sa valeur finale.
    const depuis = (j: number) => {
      let k = im.length;
      while (k > 0 && fixes(im[k - 1]!)[j]) k--;
      return k;
    };
    expect(depuis(0)).toBeLessThan(depuis(1));
    expect(depuis(1)).toBeLessThan(depuis(2));
  });

  it('machine : un jackpot 7-7-7 tourne quand même avant de se figer', () => {
    const r = base('machine', { rouleaux: ['7', '7', '7'] });
    const im = imagesJeu(r, 'http://h', BRUT);
    expect(im.at(-1)).toBe(texte.jeu(r, 'http://h', BRUT));
    const inter = im.slice(0, -1);
    const reels = (x: string) => x.match(/\[ (.{7}) \| (.{7}) \| (.{7}) \]/)!.slice(1).map((c) => c.trim());
    expect(inter.some((x) => reels(x).some((c) => c !== '7'))).toBe(true);
    const depuis = (j: number) => {
      let k = inter.length;
      while (k > 0 && reels(inter[k - 1]!)[j] === '7') k--;
      return k;
    };
    expect(depuis(0)).toBeLessThan(depuis(1));
    expect(depuis(1)).toBeLessThan(depuis(2));
  });

  it('caisse : défilement puis souvenir', () => {
    const r = { caisse: 'or', defilement: Array.from({ length: 12 }, (_, i) => `id-${i}`), souvenir: souv, etat, tirages: [], doublon: false, remboursement: 0, croupier: null } as never;
    const im = imagesCaisse(r, 'http://h', BRUT);
    expect(im.length).toBeGreaterThanOrEqual(6);
    expect(im.at(-1)).toBe(texte.caisse(r, 'http://h', BRUT));
    expect(im[0]).toContain('id-');
    expect(im.slice(0, -1).some((x) => x.includes('id-11'))).toBe(true);
    for (const x of im.slice(0, -1)) {
      expect(x).not.toContain('Titre');
      expect(x.split('\n').length).toBeLessThanOrEqual(im.at(-1)!.split('\n').length);
    }
  });

  const caisseR = (rarete: string, tirages: object[] = []) => ({ caisse: 'or', defilement: Array.from({ length: 12 }, (_, i) => `id-${i}`), souvenir: { ...souv, rarete, ascii: 'x\ny' }, etat, tirages, doublon: false, remboursement: 0, croupier: null }) as never;
  const code = { commun: '38;5;244', rare: '38;5;39', epique: '38;5;135', legendaire: '38;5;220' } as Record<string, string>;
  const bordure = (x: string) => /^\x1b\[(38;5;\d+)m/.exec(x)![1];

  it('caisse couleur : images valides, dernière = rendu final, bordure qui pulse', () => {
    const r = caisseR('rare');
    const im = imagesCaisse(r, 'http://h', COULEUR);
    expect(im).toHaveLength(10);
    expect(im.at(-1)).toBe(texte.caisse(r, 'http://h', COULEUR));
    const h = im.at(-1)!.split('\n').length;
    for (const x of im) {
      expect(x.endsWith('\n')).toBe(true);
      expect(x.split('\n').length).toBeLessThanOrEqual(h);
      for (const l of x.split('\n').filter(Boolean)) expect(largeur(l)).toBe(80);
    }
    expect(new Set(im.slice(0, 6).map(bordure)).size).toBeGreaterThan(2);
    expect(im[6]).toContain('38;5;231');
  });

  for (const [rar, c] of Object.entries(code)) {
    it(`caisse ${rar} : révélation en ${c}${rar === 'legendaire' ? ' avec cadre double' : ''}, final de même couleur`, () => {
      const r = caisseR(rar);
      const im = imagesCaisse(r, 'http://h', COULEUR);
      expect(im[7]).toContain(c);
      expect(im[7]!.includes('╔')).toBe(rar === 'legendaire');
      const f = im.at(-1)!;
      expect(f.startsWith(`\x1b[${c}m`)).toBe(true);
      expect(f.includes('╔')).toBe(rar === 'legendaire');
      expect(f.includes('╭')).toBe(rar !== 'legendaire');
      expect(f.includes('✦')).toBe(rar === 'legendaire');
    });
  }

  it('caisse BRUT : aucun code ni cadre Unicode', () => {
    for (const rar of Object.keys(code)) {
      for (const x of imagesCaisse(caisseR(rar), 'http://h', BRUT)) {
        expect(x).not.toContain('\x1b');
        expect(x).not.toMatch(/[╭╔✦]/);
      }
    }
  });

  it('roulette de bout en bout : ~2 s, même cadre final qu\'anim=0', async () => {
    const app = await construireApp(creerConteneur({ env: {} }), { dossierClient: '/inexistant', dossierImages: '/inexistant' });
    const h = { 'user-agent': 'curl/8', host: 'localhost:3000' };
    const { id } = (await app.inject({ url: '/nouvelle?format=json' })).json();
    const url = `/p/${id}/jouer/roulette?mise=50&couleur=rouge&ansi=0`;
    const t = Date.now();
    const anime = (await app.inject({ url, headers: h })).body;
    expect(Date.now() - t).toBeLessThanOrEqual(2300);
    expect(anime).toContain('\x1b[');
    const dernier = anime.slice(anime.lastIndexOf('\x1b[J') + 3);
    expect(dernier).toContain('ROULETTE');
    expect(dernier).toContain('Neurones :');
    expect(dernier).toMatch(/GAGNÉ|PERDU|Retour/);
    await app.close();
  });
});

describe('accueil animé', () => {
  const h = (x: string) => x.split('\n').length;
  const nu = (x: string) => x.replace(/\x1b\[[0-9;]*m/g, '');
  const bille = (x: string) => Number(/\[\s*(\d+)\]/.exec(nu(x))![1]);

  for (const [nom, st] of [['COULEUR', COULEUR], ['BRUT', BRUT]] as const) {
    it(`${nom} : dernière image = accueil, images bornées`, () => {
      const im = imagesAccueil('http://h', st);
      expect(im.length).toBe(25);
      expect(im.at(-1)).toBe(texte.accueil('http://h', st));
      for (const x of im) {
        expect(x.endsWith('\n')).toBe(true);
        expect(x.split('\n').every((l) => largeur(l) <= 80)).toBe(true);
        expect(h(x)).toBeLessThanOrEqual(h(im.at(-1)!));
      }
    });
  }

  it('la bille passe par plusieurs alvéoles et finit sur le 0 avec BIENVENUE', () => {
    const inter = imagesAccueil('http://h', BRUT).slice(0, -1);
    expect(new Set(inter.map(bille)).size).toBeGreaterThan(8);
    expect(bille(inter.at(-1)!)).toBe(0);
    expect(inter.at(-1)).toContain('BIENVENUE');
    expect(inter[0]).not.toContain('BIENVENUE');
  });

  it('couleurs : rouges au milieu ; BRUT : ASCII pur', () => {
    const c = imagesAccueil('http://h', COULEUR);
    expect(c[10]).toContain('38;5;196');
    for (const x of imagesAccueil('http://h', BRUT)) expect(x).not.toMatch(/[\x1b╭╔●]/);
  });

  it('repondre transmet dureeMs', async () => {
    const app = Fastify();
    app.get('/d', (req, reply) => repondre(req, reply, {}, () => 'fin\n', () => images, 90));
    const t = Date.now();
    const r = await app.inject({ url: '/d', headers: { 'user-agent': 'curl/8' } });
    expect(Date.now() - t).toBeLessThanOrEqual(250);
    expect(r.body).toContain('\x1b[2A\x1b[J');
  });
});
