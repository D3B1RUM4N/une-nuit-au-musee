// Serveur MCP (défi « IA qu'à demander ») : une IA joue via des tools,
// branchés sur les mêmes cas d'usage que le site. Transport HTTP sans état.
import type { FastifyInstance } from 'fastify';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { IdPartie, IdSouvenir, JEUX, NomJeu, NomJoueur, TypeCaisse, TYPES_PARI, type TypePari } from '@musee/shared';
import type { Conteneur } from '../application/conteneur.ts';
import { ErreurJeu } from '../domain/erreurs.ts';

type ResultatOutil = { content: { type: 'text'; text: string }[]; isError?: boolean };
const ok = (obj: unknown): ResultatOutil => ({ content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }] });

/** Toute erreur métier devient un résultat d'outil lisible plutôt qu'une exception. */
function sur<A>(fn: (a: A) => Promise<ResultatOutil> | ResultatOutil) {
  return async (a: A): Promise<ResultatOutil> => {
    try {
      return await fn(a);
    } catch (e) {
      return { content: [{ type: 'text', text: e instanceof ErreurJeu ? e.message : 'Erreur interne.' }], isError: true };
    }
  };
}

function creerMcp(c: Conteneur): McpServer {
  const mcp = new McpServer({ name: 'une-nuit-au-musee', version: '0.2.0' });
  const partie = IdPartie.describe('Identifiant de partie (6 caractères hexadécimaux), renvoyé par nouvelle_partie.');
  const resume = (id: string) => {
    const e = c.consulterPartie.executer(id);
    const musee = c.catalogue.tous().filter((s) => e.musee.includes(s.id)).map(({ id, titre, rarete, valeur, annee }) => ({ id, titre, rarete, valeur, annee }));
    return { ...e, musee };
  };

  mcp.registerTool('nouvelle_partie', {
    title: 'Nouvelle partie',
    description: "Crée une partie d'« Une nuit au musée » et renvoie son identifiant et le solde de départ en neurones. À appeler en premier.",
    inputSchema: { nom: NomJoueur.optional().describe('Pseudonyme facultatif pour le Hall of Fame (16 caractères au plus).') },
  }, sur(({ nom }: { nom?: string }) => ok(resume(c.creerPartie.executer(nom).id))));

  mcp.registerTool('hall_of_fame', {
    title: 'Hall of Fame',
    description: 'Lecture seule. Les dix meilleurs records de neurones des parties nommées.',
    inputSchema: {},
  }, sur(() => ok({ classement: c.consulterClassement.executer(10) })));

  mcp.registerTool('voir_musee', {
    title: 'Voir le musée',
    description: 'Lecture seule. Solde de neurones, progression (souvenirs obtenus / 40), souvenirs possédés avec leur valeur, fin éventuelle.',
    inputSchema: { partie_id: partie },
  }, sur(({ partie_id }: { partie_id: string }) => ok(resume(partie_id))));

  mcp.registerTool('ouvrir_caisse', {
    title: 'Ouvrir une caisse',
    description: 'Dépense des neurones pour ouvrir une caisse (bronze : 1 souvenir, argent : 3, or : 6 ; prix dans verite) et obtenir des souvenirs au hasard. Les doublons sont détruits et remboursés en partie. Modifie la partie.',
    inputSchema: { partie_id: partie, type: TypeCaisse },
  }, sur(async ({ partie_id, type }: { partie_id: string; type: TypeCaisse }) => {
    const r = await c.ouvrirCaisse.executer(partie_id, type);
    return ok({
      souvenirs: r.tirages.map((t) => ({ id: t.souvenir.id, titre: t.souvenir.titre, rarete: t.souvenir.rarete, doublon: t.doublon })),
      remboursement: r.remboursement, croupier: r.croupier.texte, etat: r.etat,
    });
  }));

  mcp.registerTool('detruire_souvenir', {
    title: 'Casser un souvenir (casse-mémoire)',
    description: "Casse un souvenir du musée du joueur : il quitte le musée pour toujours et rapporte la moitié de sa valeur en neurones. Modifie la partie, irréversible.",
    inputSchema: { partie_id: partie, souvenir: IdSouvenir },
  }, sur(async (a: { partie_id: string; souvenir: string }) => {
    const r = await c.detruire.executer(a.partie_id, a.souvenir);
    return ok({ souvenir: r.souvenir.titre, gain: r.gain, croupier: r.croupier.texte, etat: r.etat });
  }));

  mcp.registerTool('jouer', {
    title: 'Jouer à un mini-jeu',
    description: `Mise des neurones, et éventuellement des souvenirs, sur un mini-jeu du casino (${JEUX.join(', ')}). Un souvenir misé n'est récupéré que si le solde couvre sa valeur après le jeu, sinon il est perdu. Modifie la partie. Espérance négative : la maison gagne toujours à long terme.`,
    inputSchema: {
      partie_id: partie,
      jeu: NomJeu,
      mise: z.number().int().min(0).max(100000).describe('Mise en neurones (0 possible si des souvenirs sont misés).'),
      souvenirs: z.array(IdSouvenir).max(40).optional().describe('Identifiants de souvenirs à ajouter à la mise.'),
      couleur: z.enum(['rouge', 'noir']).optional().describe('Ancien pari de roulette : équivaut à pari=rouge ou pari=noir.'),
      pari: z.enum(TYPES_PARI).optional().describe('Roulette (obligatoire) : plein 35 contre 1, cheval 17, transversale 11, carre 8, sixain 5, douzaine et colonne 2, rouge, noir, pair, impair, manque (1-18) et passe (19-36) 1 contre 1.'),
      numeros: z.array(z.number().int().min(0).max(36)).max(4).optional().describe('Roulette : plein [17] ; cheval [17,18] ; transversale [un numéro de la rangée] ou [0,1,2] ; carre [1,2,4,5] ou [0,1,2,3] ; sixain [premier numéro des deux rangées] ; douzaine et colonne [1|2|3].'),
    },
  }, sur(async (a: { partie_id: string; jeu: NomJeu; mise: number; souvenirs?: string[] | undefined; couleur?: 'rouge' | 'noir' | undefined; pari?: TypePari | undefined; numeros?: number[] | undefined }) => {
    const r = await c.jouer.executer(a.partie_id, a.jeu, { mise: a.mise, souvenirs: a.souvenirs ?? [], couleur: a.couleur, pari: a.pari, numeros: a.numeros });
    return ok({ gagne: r.gagne, multiplicateur: r.multiplicateur, gain: r.gain, net: r.net, details: r.details, souvenirsPerdus: r.perdus, croupier: r.croupier.texte, etat: r.etat });
  }));

  mcp.registerTool('arreter_partie', {
    title: 'Arrêter la partie',
    description: "Termine définitivement la partie (abandon volontaire) et renvoie le bilan. Irréversible : demande d'abord l'accord de l'utilisateur, puis passe confirmer=true.",
    inputSchema: { partie_id: partie, confirmer: z.literal(true).describe("Doit valoir true, après accord explicite de l'utilisateur.") },
  }, sur(async ({ partie_id }: { partie_id: string }) => ok((await c.terminerPartie.arreter(partie_id)).bilan)));

  mcp.registerTool('bilan_partie', {
    title: 'Bilan de fin de partie',
    description: "Lecture seule. Bilan de l'analyste et écran de vérité (vraies probabilités, trucages) d'une partie terminée (victoire, défaite ou abandon). Échoue si la partie est encore en cours.",
    inputSchema: { partie_id: partie },
  }, sur(async ({ partie_id }: { partie_id: string }) => ok(await c.terminerPartie.bilan(partie_id))));

  mcp.registerTool('verite', {
    title: 'Écran de vérité',
    description: 'Lecture seule. Vraies probabilités des caisses, retour au joueur de chaque mini-jeu et coût moyen pour compléter le musée.',
    inputSchema: {},
  }, sur(() => ok(c.consulterVerite.executer())));

  return mcp;
}

export async function routeMcp(app: FastifyInstance, c: Conteneur): Promise<void> {
  app.post('/mcp', { bodyLimit: 50_000 }, async (req, reply) => {
    const mcp = creerMcp(c);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    reply.raw.on('close', () => { void transport.close(); void mcp.close(); });
    await mcp.connect(transport);
    reply.hijack();
    await transport.handleRequest(req.raw, reply.raw, req.body);
  });
  app.get('/mcp', (_req, reply) => reply.code(405).header('allow', 'POST').send({ jsonrpc: '2.0', error: { code: -32000, message: 'Utilise POST sur /mcp.' }, id: null }));
}
