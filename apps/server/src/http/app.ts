import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest, type FastifyServerOptions } from 'fastify';
import fastifyCompress from '@fastify/compress';
import fastifyFormbody from '@fastify/formbody';
import fastifyStatic from '@fastify/static';
import { JEUX, TYPES_CAISSE } from '@musee/shared';
import { ZodError } from 'zod';
import type { Conteneur } from '../application/conteneur.ts';
import { ErreurJeu } from '../domain/erreurs.ts';
import { routeMcp } from './mcp.ts';
import { DUREE_ACCUEIL_MS, imagesAccueil, imagesNonTrouve } from './rendus/animation.ts';
import { baseUrl, format, repondre, styleDe } from './negociation.ts';
import * as texte from './rendus/texte.ts';
import { routesJeu } from './routes/jeu.ts';
import { suggerer } from './suggestion.ts';

export interface OptionsApp {
  /** Dossier du client 3D compilé (apps/client/dist). */
  dossierClient: string;
  /** Dossier des images des souvenirs. */
  dossierImages: string;
  umami?: { script?: string | undefined; site?: string | undefined };
  journal?: boolean;
}

const VALEURS = { ':type': [...TYPES_CAISSE], ':jeu': [...JEUX] };

const ENTETES = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  'x-frame-options': 'SAMEORIGIN',
};

/** Tout vient de notre serveur ; seule exception possible : l'instance Umami configurée. */
function politiqueContenu(scriptUmami: string | undefined): string {
  const umami = scriptUmami && URL.canParse(scriptUmami) ? ` ${new URL(scriptUmami).origin}` : '';
  return [
    "default-src 'self'",
    `script-src 'self'${umami}`,
    `connect-src 'self'${umami}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; ');
}

export async function construireApp(c: Conteneur, o: OptionsApp): Promise<FastifyInstance> {
  // Un seul proxy de confiance par défaut : un client ne peut pas forger X-Forwarded-For
  // pour changer d'IP (limite de débit). TRUST_PROXY = nombre de proxys devant le serveur, 0 = aucun.
  const sauts = Number(process.env.TRUST_PROXY ?? 1);
  const maxSauts = Number.isInteger(sauts) && sauts > 0 ? sauts : 0;
  const opts: FastifyServerOptions = { logger: o.journal ?? false, trustProxy: (_adresse, saut) => saut < maxSauts };
  const app = Fastify(opts);

  const csp = politiqueContenu(o.umami?.script);
  // onRequest (et non onSend) : une réponse animée fait reply.hijack(), qui saute onSend.
  app.addHook('onRequest', async (_req, reply) => {
    reply.headers(ENTETES);
    reply.header('content-security-policy', csp);
  });
  app.addHook('onSend', async (req, reply) => {
    // Les fichiers de /assets/ portent une empreinte dans leur nom : cache sans limite.
    if (req.url.startsWith('/assets/') && reply.statusCode < 400) reply.header('cache-control', 'public, max-age=31536000, immutable');
  });
  // Compression (Three.js pèse lourd sans elle).
  await app.register(fastifyCompress);
  // `curl -d "mise=50"` envoie du form-urlencoded : même effet que le JSON.
  await app.register(fastifyFormbody);

  // Motifs de routes connus (hook posé avant les routes) pour suggérer une correction.
  // Les routes de fichiers du client (fastify-static) sont exclues : collecte coupée pendant leur enregistrement.
  const motifs: string[] = [];
  let collecte = true;
  app.addHook('onRoute', (r) => {
    if (collecte && typeof r.url === 'string' && r.url !== '/mcp' && !r.url.includes('*') && !motifs.includes(r.url)) motifs.push(r.url);
  });
  // Adresse inconnue (404) ou valeur fautive dans une route connue (400) : message stylé et correction.
  const repondreNonTrouve = (req: FastifyRequest, reply: FastifyReply, statut: number) => {
    const [chemin = '', requete = ''] = req.url.split('?', 2);
    const base = baseUrl(req);
    let suggestion = suggerer(chemin, motifs, VALEURS);
    // Requête reprise si elle est sûre et si l'URL entre guillemets tient seule sur une ligne du cadre (76 col.).
    const avec = suggestion && requete ? `${suggestion}?${requete}` : suggestion;
    if (suggestion && avec !== suggestion && /^[\w=&,.\-]+$/.test(requete) && 2 + base.length + avec!.length <= 76) suggestion = avec;
    reply.code(statut);
    return repondre(req, reply, {}, () => texte.nonTrouve(chemin, suggestion, base, styleDe(req)), () => imagesNonTrouve(chemin, suggestion, base, styleDe(req)));
  };
  app.setNotFoundHandler((req, reply) => {
    if (format(req) !== 'text') {
      return reply.code(404).send({ message: `Route ${req.method}:${req.url} not found`, error: 'Not Found', statusCode: 404 });
    }
    return repondreNonTrouve(req, reply, 404);
  });

  // Erreurs : métier (400/404), validation zod (400), autres (500). Rendu JSON ou texte.
  app.setErrorHandler((err: Error, req, reply) => {
    let statut = 500;
    let message = 'Erreur interne du serveur.';
    if (err instanceof ErreurJeu) {
      statut = err.code === 'introuvable' ? 404 : 400;
      message = err.message;
    } else if (err instanceof ZodError) {
      statut = 400;
      message = err.issues.map((i) => `${i.path.join('.') || 'entrée'} : ${i.message}`).join(' ; ');
    } else if ('statusCode' in err && typeof err.statusCode === 'number' && err.statusCode < 500) {
      statut = err.statusCode;
      message = err.message;
    } else req.log.error(err);
    if (format(req) === 'text' && err instanceof ZodError && suggerer(req.url.split('?')[0]!, motifs, VALEURS)) return repondreNonTrouve(req, reply, 400);
    if (format(req) === 'text') return reply.code(statut).type('text/plain; charset=utf-8').send(texte.erreur(message, styleDe(req)));
    return reply.code(statut).send({ erreur: message });
  });

  // Mesure d'audience Umami (sans cookie), injectée seulement si configurée.
  const scriptUmami = () => {
    const nettoyer = (v: string) => v.replace(/[^\w:/.\-?=&]/g, '');
    return o.umami?.script && o.umami.site
      ? `<script defer src="${nettoyer(o.umami.script)}" data-website-id="${nettoyer(o.umami.site)}" data-do-not-track="true"></script>`
      : '';
  };
  const page = (nom: string) => {
    const chemin = join(o.dossierClient, nom);
    if (!existsSync(chemin)) return null;
    return readFileSync(chemin, 'utf8').replace('<!-- UMAMI -->', scriptUmami());
  };

  // `/p/<id>` dans un navigateur : le client 3D reprend la partie (même adresse que pour curl).
  app.addHook('onRequest', async (req, reply) => {
    if (req.method !== 'GET' || format(req) !== 'html' || !/^\/p\/[\w-]{1,64}\/?(\?.*)?$/.test(req.url)) return;
    const html = page('index.html');
    if (html) return reply.type('text/html; charset=utf-8').send(html);
  });

  collecte = false;
  if (existsSync(o.dossierClient)) {
    // Les pages HTML passent par les routes ci-dessous (injection Umami).
    await app.register(fastifyStatic, { root: o.dossierClient, index: false, wildcard: false, prefix: '/', globIgnore: ['**/*.html'] });
  }
  if (existsSync(o.dossierImages)) {
    await app.register(fastifyStatic, { root: o.dossierImages, prefix: '/images/', decorateReply: false });
  }

  collecte = true;

  // Pages HTML pour le navigateur, aide texte pour curl.
  app.get('/', (req, reply) => {
    const html = format(req) === 'html' ? page('index.html') : null;
    if (html) return reply.type('text/html; charset=utf-8').send(html);
    if (format(req) === 'json') return reply.send({ jeu: 'Une nuit au musée', nouvelle: `${baseUrl(req)}/nouvelle` });
    if (format(req) !== 'text') return reply.type('text/plain; charset=utf-8').send(texte.accueil(baseUrl(req), styleDe(req)));
    return repondre(req, reply, null, () => texte.accueil(baseUrl(req), styleDe(req)), () => imagesAccueil(baseUrl(req), styleDe(req)), DUREE_ACCUEIL_MS);
  });
  for (const nom of ['mentions-legales.html', 'casse-briques.html']) {
    app.get(`/${nom}`, (_req, reply) => {
      const html = page(nom);
      return html ? reply.type('text/html; charset=utf-8').send(html) : reply.code(404).send();
    });
  }
  app.addHook('onRequest', async (req, reply) => {
    // /casse-briques sert la page au navigateur, le tir en un coup aux autres.
    if (req.url.split('?')[0] === '/casse-briques' && format(req) === 'html') {
      const html = page('casse-briques.html');
      if (html) return reply.type('text/html; charset=utf-8').send(html);
    }
  });

  await routesJeu(app, c);
  await routeMcp(app, c);
  return app;
}
