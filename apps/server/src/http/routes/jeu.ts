import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { CorpsCaisse, CorpsCasse, CorpsJeu, CorpsNouvelle, IdSouvenir, PARIS, ParamsCaisse, ParamsDestruction, ParamsJeu, ParamsPartie, RARETES, TYPES_CAISSE, TYPES_PARI, type InfoCaisse } from '@musee/shared';
import type { Conteneur } from '../../application/conteneur.ts';
import { tirer } from '../../domain/casse.ts';
import { ErreurJeu } from '../../domain/erreurs.ts';
import { baseUrl, entree, repondre, styleDe } from '../negociation.ts';
import { imagesCaisse, imagesJeu } from '../rendus/animation.ts';
import * as texte from '../rendus/texte.ts';

/** Routes du jeu. GET (curl) ou POST (client 3D), mêmes cas d'usage, deux rendus. */
export async function routesJeu(app: FastifyInstance, c: Conteneur): Promise<void> {
  const deux = ['GET', 'POST'] as const;
  const souvenirs = () => c.catalogue.tous();

  app.route({ method: [...deux], url: '/nouvelle', handler: (req, reply) => {
    const { nom } = CorpsNouvelle.parse(entree(req));
    const e = c.creerPartie.executer(nom);
    const croupier = { type: 'bienvenue', texte: "Bienvenue au casino du musée. Ta première caisse t'attend.", source: 'ecrite' as const };
    return repondre(req, reply, { ...e, croupier }, () => texte.etat(e, souvenirs(), baseUrl(req), croupier, styleDe(req)));
  } });

  app.get('/p/:id', (req, reply) => {
    const { id } = ParamsPartie.parse(req.params);
    const e = c.consulterPartie.executer(id);
    return repondre(req, reply, e, () => texte.etat(e, souvenirs(), baseUrl(req), null, styleDe(req)));
  });

  app.get('/p/:id/caisses', (req, reply) => {
    ParamsPartie.parse(req.params);
    const liste: InfoCaisse[] = TYPES_CAISSE.map((type) => {
      const k = c.config.caisses[type];
      const total = RARETES.reduce((t, r) => t + k.poids[r], 0);
      const probas = Object.fromEntries(RARETES.map((r) => [r, k.poids[r] / total])) as InfoCaisse['probas'];
      return { type, nom: k.nom, prix: k.prix, quantite: k.quantite, probas };
    });
    return repondre(req, reply, liste, () => texte.caisses(liste, styleDe(req)));
  });

  // `caisses/:type` : alias, la forme plurielle du catalogue est une faute fréquente.
  for (const url of ['/p/:id/caisse/:type', '/p/:id/caisses/:type']) app.route({ method: [...deux], url, handler: async (req, reply) => {
    const { id, type } = ParamsCaisse.parse(req.params);
    const { ia } = CorpsCaisse.parse(entree(req));
    const r = await c.ouvrirCaisse.executer(id, type, { iaDifferee: ia === 'async' });
    return repondre(req, reply, r, () => texte.caisse(r, baseUrl(req), styleDe(req)), () => imagesCaisse(r, baseUrl(req), styleDe(req)));
  } });

  app.route({ method: [...deux], url: '/p/:id/jouer/:jeu', handler: async (req, reply) => {
    const { id, jeu } = ParamsJeu.parse(req.params);
    const { mise, souvenirs: ids, couleur, pari, numeros, ia } = CorpsJeu.parse(entree(req));
    const r = await c.jouer.executer(id, jeu, { mise, souvenirs: ids, couleur, pari, numeros }, { iaDifferee: ia === 'async' });
    return repondre(req, reply, r, () => texte.jeu(r, baseUrl(req), styleDe(req)), () => imagesJeu(r, baseUrl(req), styleDe(req)));
  } });

  app.get('/p/:id/croupier', async (req, reply) => {
    const { id } = ParamsPartie.parse(req.params);
    const croupier = await c.repliqueDifferee.executer(id);
    return repondre(req, reply, { croupier }, () => `${croupier?.texte ?? ''}\n`);
  });

  app.route({ method: [...deux], url: '/p/:id/arreter', handler: async (req, reply) => {
    const { id } = ParamsPartie.parse(req.params);
    const r = await c.terminerPartie.arreter(id);
    return repondre(req, reply, r, () => texte.fin(r, styleDe(req)));
  } });

  app.get('/p/:id/fin', async (req, reply) => {
    const { id } = ParamsPartie.parse(req.params);
    const r = await c.terminerPartie.bilan(id);
    return repondre(req, reply, r, () => texte.fin(r, styleDe(req)));
  });

  app.get('/verite', (req, reply) => {
    const v = c.consulterVerite.executer();
    return repondre(req, reply, v, () => texte.verite(v, styleDe(req)));
  });

  app.get('/souvenirs', (req, reply) =>
    repondre(req, reply, souvenirs(), () => souvenirs().map((s) => `${s.id} : ${s.titre}`).join('\n') + `\n\nFiche complète : curl -sL "${baseUrl(req)}/souvenirs/<id>"\n`));

  app.get('/classement', (req, reply) => {
    const liste = c.consulterClassement.executer(10);
    return repondre(req, reply, liste, () => texte.classement(liste, baseUrl(req), styleDe(req)));
  });

  // Casse-mémoire : casser un souvenir de son musée (il est revendu à moitié prix).
  app.route({ method: [...deux], url: '/p/:id/detruire/:souvenir', handler: async (req, reply) => {
    const { id, souvenir } = ParamsDestruction.parse(req.params);
    const r = await c.detruire.executer(id, souvenir);
    return repondre(req, reply, r, () => texte.destruction(r, baseUrl(req), styleDe(req)));
  } });

  app.get('/roulette', (req, reply) =>
    repondre(req, reply, { paris: TYPES_PARI.map((t) => ({ type: t, ...PARIS[t] })) }, () => texte.tapisRoulette(baseUrl(req), styleDe(req))));

  app.get('/souvenirs/:souvenir', (req, reply) => {
    const { souvenir } = z.object({ souvenir: IdSouvenir }).parse(req.params);
    const s = souvenirs().find((x) => x.id === souvenir);
    if (!s) throw new ErreurJeu(`Souvenir inconnu : ${souvenir}.`, 'introuvable');
    return repondre(req, reply, s, () => texte.souvenir(s, styleDe(req)));
  });

  app.get('/casse-briques', (req, reply) => {
    const { angle, force } = CorpsCasse.parse(req.query);
    const t = tirer(angle, force);
    return repondre(req, reply, { angle, force, cassees: t.cassees }, () => texte.casse(t, souvenirs(), baseUrl(req), styleDe(req)));
  });
}
