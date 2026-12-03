import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { creerServeur } from '../server/index.js';

const serveur = creerServeur().listen(0);
const base = `http://localhost:${serveur.address().port}`;
after(() => serveur.close());

test('curl reçoit du texte, le client du JSON', async () => {
  const t = await fetch(`${base}/nouvelle`, { headers: { 'user-agent': 'curl/8' } });
  assert.match(t.headers.get('content-type'), /text\/plain/);
  const j = await (await fetch(`${base}/nouvelle?format=json`)).json();
  assert.match(j.id, /^[a-f0-9]{6}$/);
});

test('MCP : liste des tools et partie', async () => {
  const appel = async (method, params) => (await fetch(`${base}/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })).json();
  const liste = await appel('tools/list');
  assert.ok(liste.result.tools.length >= 3);
  const r = await appel('tools/call', { name: 'nouvelle_partie', arguments: {} });
  const id = JSON.parse(r.result.content[0].text).id;
  const c = await appel('tools/call', { name: 'ouvrir_caisse', arguments: { partie_id: id, type: 'bronze' } });
  assert.equal(c.result.isError, undefined);
});

test('casse-briques en un coup au terminal', async () => {
  const t = await (await fetch(`${base}/casse-briques?angle=70&force=8`, { headers: { 'user-agent': 'curl/8' } })).text();
  assert.match(t, /CASSE-MÉMOIRE/);
  assert.ok(t.split('\n').every((l) => l.length <= 80));
});
