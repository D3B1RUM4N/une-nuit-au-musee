import { PassThrough } from 'node:stream';
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { diffuser } from '../src/http/rendus/animation.ts';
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
    expect(r.body).toContain('\x1b[2A\x1b[J');
    expect(r.body.endsWith(images[2]!)).toBe(true);
  });
});
