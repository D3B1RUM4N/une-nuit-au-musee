import type { OutgoingHttpHeaders } from 'node:http';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { diffuser } from './rendus/animation.ts';
import { BRUT, COULEUR, optionsRendu, type Style } from './rendus/style.ts';

export type Format = 'json' | 'text' | 'html';

/** JSON pour le client 3D et les outils, texte 80 colonnes pour curl, HTML pour le navigateur. */
export function format(req: FastifyRequest): Format {
  const q = req.query as Record<string, unknown> | undefined;
  if (q?.format === 'json') return 'json';
  if (q?.format === 'text') return 'text';
  const accept = req.headers.accept ?? '';
  const ua = req.headers['user-agent'] ?? '';
  if (accept.includes('application/json')) return 'json';
  if (/curl|wget|httpie/i.test(ua) || accept.startsWith('text/plain')) return 'text';
  return 'html';
}

export function baseUrl(req: FastifyRequest): string {
  const proto = (req.headers['x-forwarded-proto'] as string | undefined) ?? req.protocol;
  const hote = (req.headers['x-forwarded-host'] as string | undefined) ?? req.headers.host;
  return `${proto}://${hote}`;
}

/** Une même réponse, deux rendus : JSON (navigateur, outils) ou texte (curl), animé si `images` en fournit. */
export function repondre(req: FastifyRequest, reply: FastifyReply, json: unknown, texte: () => string, images?: () => string[], dureeMs?: number) {
  if (format(req) !== 'text') return reply.type('application/json').send(json);
  const suite = images && optionsRendu(req.query).anim ? images() : [];
  if (suite.length < 2) return reply.type('text/plain; charset=utf-8').send(texte());
  // hijack contourne les hooks onSend : on reprend les en-têtes déjà posés (ex. referrer-policy).
  reply.hijack();
  const brut = reply.raw;
  brut.on('error', () => {});
  brut.writeHead(reply.statusCode, { ...(reply.getHeaders() as OutgoingHttpHeaders), 'content-type': 'text/plain; charset=utf-8', 'x-accel-buffering': 'no' });
  return diffuser(brut, suite, dureeMs).finally(() => brut.end());
}

/** Paramètres d'une action : query (curl, GET) et corps JSON (client, POST) fusionnés. */
export function entree(req: FastifyRequest): Record<string, unknown> {
  const corps = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
  return { ...(req.query as Record<string, unknown>), ...corps };
}

/** Couleurs ANSI par défaut au terminal ; `?ansi=0` les coupe. */
export const styleDe = (req: FastifyRequest): Style => (optionsRendu(req.query).ansi ? COULEUR : BRUT);
