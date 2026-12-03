// Serveur MCP (défi « IA qu'à demander ») : une IA peut jouer au musée via des tools.
// Transport Streamable HTTP sans état sur /mcp, branché sur la même logique que le site.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { ouvrirCaisse, jouer, arreter, etat, ErreurJeu, JEUX } from './game/engine.js';
import { verite } from './game/verite.js';
import { repliqueCroupier } from './ai/croupier.js';

const idPartie = z.string().regex(/^[a-f0-9]{6}$/).describe('Identifiant de partie (6 caractères hexadécimaux), renvoyé par nouvelle_partie.');

function texte(obj) {
  return { content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }] };
}
function erreur(message) {
  return { content: [{ type: 'text', text: message }], isError: true };
}

function creerMcp({ store, catalogue }) {
  const mcp = new McpServer({ name: 'une-nuit-au-musee', version: '0.1.0' });
  const partie = (id) => {
    const p = store.get(id);
    if (!p) throw new ErreurJeu(`Partie introuvable : ${id}. Appelle d'abord nouvelle_partie.`);
    return p;
  };
  const resumeMusee = (p) => {
    const e = etat(p);
    return {
      ...e,
      musee: catalogue.filter((s) => e.musee.includes(s.id)).map(({ id, titre, rarete, valeur, annee }) => ({ id, titre, rarete, valeur, annee })),
    };
  };
  const sur = (fn) => async (args) => {
    try { return await fn(args); } catch (e) { return erreur(e instanceof ErreurJeu ? e.message : 'Erreur interne.'); }
  };

  mcp.registerTool('nouvelle_partie', {
    title: 'Nouvelle partie',
    description: "Crée une partie d'« Une nuit au musée » et renvoie son identifiant et le solde de départ en neurones. À appeler en premier.",
    inputSchema: {},
  }, sur(async () => texte(resumeMusee(store.nouvelle()))));

  mcp.registerTool('voir_musee', {
    title: 'Voir le musée',
    description: 'Lecture seule. Renvoie le solde de neurones, la progression (souvenirs obtenus / 40), la liste des souvenirs possédés avec leur valeur, et si la partie est finie.',
    inputSchema: { partie_id: idPartie },
  }, sur(async ({ partie_id }) => texte(resumeMusee(partie(partie_id)))));

  mcp.registerTool('ouvrir_caisse', {
    title: 'Ouvrir une caisse',
    description: 'Dépense des neurones pour ouvrir une caisse (bronze : 1 souvenir, argent : 3, or : 6 ; prix dans voir_musee ou verite) et obtenir des souvenirs au hasard. Un doublon est détruit et remboursé à 50 %. Modifie la partie.',
    inputSchema: { partie_id: idPartie, type: z.enum(['bronze', 'argent', 'or']).describe('Type de caisse.') },
  }, sur(async ({ partie_id, type }) => {
    const p = partie(partie_id);
    const r = ouvrirCaisse(p, type);
    const croupier = await repliqueCroupier(r.evenements, { souvenir: r.souvenir.titre });
    return texte({ souvenirs: r.tirages.map((t) => ({ id: t.souvenir.id, titre: t.souvenir.titre, rarete: t.souvenir.rarete, doublon: t.doublon })), remboursement: r.remboursement, croupier: croupier.texte, etat: etat(p) });
  }));

  mcp.registerTool('jouer', {
    title: 'Jouer à un mini-jeu',
    description: `Mise des neurones, et éventuellement des souvenirs, sur un mini-jeu du casino (${JEUX.join(', ')}). Un souvenir misé n'est récupéré que si le solde couvre sa valeur après le jeu, sinon il est perdu. Modifie la partie. Les jeux ont une espérance négative : la maison gagne toujours à long terme.`,
    inputSchema: {
      partie_id: idPartie,
      jeu: z.enum(JEUX),
      mise: z.number().int().min(0).max(100000).describe('Mise en neurones (peut être 0 si des souvenirs sont misés).'),
      souvenirs: z.array(z.string().regex(/^[a-z0-9-]+$/)).max(40).optional().describe('Identifiants de souvenirs à ajouter à la mise.'),
      couleur: z.enum(['rouge', 'noir']).optional().describe('Obligatoire pour la roulette.'),
    },
  }, sur(async ({ partie_id, jeu, mise, souvenirs = [], couleur }) => {
    const p = partie(partie_id);
    const r = jouer(p, jeu, { mise, souvenirs, couleur });
    const croupier = await repliqueCroupier(r.evenements, { jeu, mise: r.total, gain: r.gain });
    return texte({ gagne: r.gagne, multiplicateur: r.multiplicateur, gain: r.gain, net: r.net, details: r.details, souvenirsPerdus: r.perdus, croupier: croupier.texte, etat: etat(p) });
  }));

  mcp.registerTool('arreter_partie', {
    title: 'Arrêter la partie',
    description: "Termine définitivement la partie (abandon volontaire). Action irréversible : demande d'abord l'accord de l'utilisateur, puis passe confirmer=true.",
    inputSchema: { partie_id: idPartie, confirmer: z.literal(true).describe("Doit valoir true, après accord explicite de l'utilisateur.") },
  }, sur(async ({ partie_id }) => {
    const p = partie(partie_id);
    arreter(p);
    return texte({ fin: p.fin, etat: etat(p), message: 'Partie arrêtée. Le bilan complet est sur /p/<id>/fin.' });
  }));

  mcp.registerTool('verite', {
    title: 'Écran de vérité',
    description: 'Lecture seule. Vraies probabilités des caisses, retour au joueur de chaque mini-jeu et coût moyen pour compléter le musée.',
    inputSchema: {},
  }, sur(async () => texte(verite(catalogue))));

  return mcp;
}

// Une instance par requête (mode sans état) : simple et sans fuite entre clients.
export async function gererMcp(req, res, ctx) {
  if (req.method !== 'POST') {
    res.writeHead(405, { 'content-type': 'application/json', allow: 'POST' });
    return res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message: 'Utilise POST sur /mcp.' }, id: null }));
  }
  let corps = '';
  for await (const m of req) {
    corps += m;
    if (corps.length > 50_000) { res.writeHead(413); return res.end(); }
  }
  let json;
  try { json = JSON.parse(corps); } catch { res.writeHead(400); return res.end('JSON invalide'); }
  const mcp = creerMcp(ctx);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on('close', () => { transport.close(); mcp.close(); });
  await mcp.connect(transport);
  await transport.handleRequest(req, res, json);
}
