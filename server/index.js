// Serveur HTTP (node:http, sans framework). Une seule API pour trois clients :
// client 3D (JSON), terminal (curl, texte 80 colonnes) et serveur MCP.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, createReadStream } from 'node:fs';
import { join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG } from './game/config.js';
import { ouvrirCaisse, jouer, arreter, etat, resumeTelemetrie, ErreurJeu, JEUX } from './game/engine.js';
import { creerStore } from './game/store.js';
import { verite } from './game/verite.js';
import { repliqueCroupier, bilanAnalyste } from './ai/croupier.js';
import * as txt from './render/text.js';
import { gererMcp } from './mcp.js';
import { tirer, casseTexte } from './game/casse.js';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
const catalogue = JSON.parse(readFileSync(join(RACINE, 'server/data/souvenirs.json'), 'utf8'));
const store = creerStore(catalogue, { dureeMaxMs: CONFIG.dureePartieMaxMs });

// Fichiers statiques : client 3D, images des souvenirs, Three.js servi localement (RGPD).
const STATIQUES = [
  ['/vendor/three/', join(RACINE, 'node_modules/three/')],
  ['/images/', join(RACINE, 'server/data/images/')],
  ['/', join(RACINE, 'client/')],
];
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2',
};

function scriptUmami() {
  const { UMAMI_SCRIPT_URL: src, UMAMI_WEBSITE_ID: id } = process.env;
  if (!src || !id) return '';
  const attr = (v) => String(v).replace(/[^\w:/.\-?=&]/g, '');
  return `<script defer src="${attr(src)}" data-website-id="${attr(id)}" data-do-not-track="true"></script>`;
}

function format(req, url) {
  if (url.searchParams.get('format') === 'json') return 'json';
  if (url.searchParams.get('format') === 'text') return 'text';
  const accept = req.headers.accept ?? '';
  const ua = req.headers['user-agent'] ?? '';
  if (accept.includes('application/json')) return 'json';
  if (/curl|wget|httpie/i.test(ua) || accept.startsWith('text/plain')) return 'text';
  return 'html';
}

function baseUrl(req) {
  const proto = req.headers['x-forwarded-proto'] ?? 'http';
  return `${proto}://${req.headers['x-forwarded-host'] ?? req.headers.host}`;
}

// En-têtes de sécurité et de confidentialité communs à toutes les réponses.
const ENTETES = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  'x-frame-options': 'SAMEORIGIN',
};

function envoyer(res, statut, corps, type) {
  res.writeHead(statut, { ...ENTETES, 'content-type': type, 'cache-control': 'no-store' });
  res.end(corps);
}

function servirStatique(res, chemin) {
  for (const [prefixe, dossier] of STATIQUES) {
    if (!chemin.startsWith(prefixe)) continue;
    let fichier = normalize(join(dossier, chemin.slice(prefixe.length)));
    if (!fichier.startsWith(dossier)) return false;
    if (existsSync(fichier) && statSync(fichier).isDirectory()) fichier = join(fichier, 'index.html');
    if (!existsSync(fichier)) continue;
    if (fichier.endsWith('.html')) {
      // Mesure d'audience Umami (sans cookie) injectée seulement si configurée.
      const html = readFileSync(fichier, 'utf8').replace('<!-- UMAMI -->', scriptUmami());
      res.writeHead(200, { ...ENTETES, 'content-type': TYPES['.html'] });
      res.end(html);
      return true;
    }
    res.writeHead(200, { ...ENTETES, 'content-type': TYPES[extname(fichier)] ?? 'application/octet-stream', 'cache-control': 'public, max-age=300' });
    createReadStream(fichier).pipe(res);
    return true;
  }
  return false;
}

async function lireCorps(req) {
  if (req.method !== 'POST') return {};
  let data = '';
  for await (const morceau of req) {
    data += morceau;
    if (data.length > 10_000) throw new ErreurJeu('Requête trop grosse.');
  }
  try { return data ? JSON.parse(data) : {}; } catch { throw new ErreurJeu('JSON invalide.'); }
}

const listeSouvenirs = (v) => (Array.isArray(v) ? v : String(v ?? '').split(',')).map((s) => s.trim()).filter(Boolean);

// Bilan de fin : calculé une fois, puis la télémétrie détaillée est effacée (RGPD).
async function bilan(partie) {
  if (!partie.bilan) {
    const resume = resumeTelemetrie(partie);
    partie.bilan = { resume, analyse: await bilanAnalyste(resume) };
    partie.telemetrie = null;
    partie.historique = [];
  }
  return partie.bilan;
}

async function router(req, res) {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/mcp') return gererMcp(req, res, { store, catalogue });
  const fmt = format(req, url);
  const base = baseUrl(req);
  const morceaux = url.pathname.split('/').filter(Boolean);
  const params = { ...Object.fromEntries(url.searchParams), ...(await lireCorps(req)) };
  const repondre = (json, texte) =>
    fmt === 'json' ? envoyer(res, 200, JSON.stringify(json), 'application/json') : envoyer(res, 200, texte, 'text/plain; charset=utf-8');

  // Accueil
  if (morceaux.length === 0) {
    if (fmt === 'html' && servirStatique(res, '/')) return;
    return repondre({ jeu: 'Une nuit au musée', nouvelle: `${base}/nouvelle` }, txt.accueil(base));
  }
  if (morceaux[0] === 'verite' && morceaux.length === 1) {
    const v = verite(catalogue);
    return repondre(v, txt.veriteTexte(v));
  }
  if (morceaux[0] === 'casse-briques' && morceaux.length === 1 && fmt === 'html' && servirStatique(res, '/casse-briques.html')) return;
  if (morceaux[0] === 'casse-briques' && morceaux.length === 1) {
    const r = tirer(params);
    return repondre({ ...r, briques: undefined, restantes: r.briques.flat().filter(Boolean).length }, casseTexte(r, catalogue, base));
  }
  if (morceaux[0] === 'souvenirs' && morceaux.length === 1) {
    return repondre(catalogue.map(({ ascii, ...s }) => s), catalogue.map((s) => `${s.id} : ${s.titre}`).join('\n') + '\n');
  }
  if (morceaux[0] === 'nouvelle' && morceaux.length === 1) {
    const partie = store.nouvelle();
    const e = etat(partie);
    return repondre({ ...e, croupier: { type: 'bienvenue', texte: 'Bienvenue au casino du musée. Ta première caisse t\'attend.', source: 'ecrite' } },
      txt.etatTexte(e, catalogue, base));
  }

  if (morceaux[0] === 'p' && morceaux[1]) {
    const partie = store.get(morceaux[1]);
    if (!partie) throw new ErreurJeu(`Partie introuvable : ${morceaux[1]}. Nouvelle partie : ${base}/nouvelle`, 'introuvable');
    const action = morceaux[2] ?? '';

    if (action === '') { const e = etat(partie); return repondre(e, txt.etatTexte(e, catalogue, base)); }
    if (action === 'caisses') {
      return repondre(Object.entries(partie.config.caisses).map(([type, c]) => ({ type, nom: c.nom, prix: c.prix, quantite: c.quantite ?? 1 })), txt.caissesTexte(partie.config));
    }
    if (action === 'caisse' && morceaux[3]) {
      const r = ouvrirCaisse(partie, morceaux[3]);
      const e = etat(partie);
      const ctx = { souvenir: r.souvenir.titre, rarete: r.souvenir.rarete, neurones: e.neurones, replique: r.doublon ? null : r.souvenir.replique_croupier };
      partie.dernierCroupier = { evenements: r.evenements, ctx };
      // Le client 3D demande la réplique IA à part (params.ia=async) pour ne pas ralentir le jeu.
      const replique = await repliqueCroupier(r.evenements, ctx, { ia: params.ia !== 'async' });
      return repondre({ ...r, etat: e, croupier: replique }, txt.caisseTexte(r, e, base, replique));
    }
    if (action === 'jouer' && morceaux[3]) {
      const r = jouer(partie, morceaux[3], { ...params, mise: params.mise ?? 0, souvenirs: listeSouvenirs(params.souvenirs) });
      const e = etat(partie);
      const ctx = { jeu: r.jeu, mise: r.total, gain: r.gain, neurones: e.neurones, souvenirsRestants: e.musee.length };
      partie.dernierCroupier = { evenements: r.evenements, ctx };
      const replique = await repliqueCroupier(r.evenements, ctx, { ia: params.ia !== 'async' });
      return repondre({ ...r, etat: e, croupier: replique }, txt.jeuTexte(r, e, base, replique));
    }
    if (action === 'croupier') {
      // Réplique IA du dernier événement, demandée en différé par le client 3D.
      const d = partie.dernierCroupier;
      const replique = d ? await repliqueCroupier(d.evenements, d.ctx) : null;
      return repondre({ croupier: replique }, replique ? `${replique.texte}\n` : '\n');
    }
    if (action === 'arreter') {
      arreter(partie);
      const b = await bilan(partie);
      const v = verite(catalogue);
      return repondre({ etat: etat(partie), bilan: b, verite: v }, txt.finTexte(b, v));
    }
    if (action === 'fin') {
      if (!partie.fin) throw new ErreurJeu('La partie est encore en cours.');
      const b = await bilan(partie);
      const v = verite(catalogue);
      return repondre({ etat: etat(partie), bilan: b, verite: v }, txt.finTexte(b, v));
    }
  }

  if (fmt === 'html' && servirStatique(res, url.pathname)) return;
  throw new ErreurJeu(`Page inconnue : ${url.pathname}. Jeux : ${JEUX.join(', ')}.`, 'introuvable');
}

export function creerServeur() {
  return createServer(async (req, res) => {
    try {
      await router(req, res);
    } catch (err) {
      const url = new URL(req.url, 'http://x');
      const fmt = format(req, url);
      const jeu = err instanceof ErreurJeu;
      if (!jeu) console.error(err);
      const statut = jeu ? (err.code === 'introuvable' ? 404 : 400) : 500;
      const message = jeu ? err.message : 'Erreur interne du serveur.';
      if (fmt === 'json') envoyer(res, statut, JSON.stringify({ erreur: message, code: err.code ?? 'interne' }), 'application/json');
      else envoyer(res, statut, txt.erreurTexte(message), 'text/plain; charset=utf-8');
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT ?? 3000);
  creerServeur().listen(port, () => console.log(`Une nuit au musée : http://localhost:${port}`));
}
