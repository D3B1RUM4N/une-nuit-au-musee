import { join } from 'node:path';
import { creerClassement, creerConteneur, creerDepot } from './application/conteneur.ts';
import { construireApp } from './http/app.ts';

const racine = join(import.meta.dirname, '../../..');
const conteneur = creerConteneur({ depot: await creerDepot(), classement: await creerClassement() });
// RGPD : les parties expirées sont supprimées même sans nouvelle visite.
setInterval(() => {
  conteneur.depot.supprimerExpirees();
  conteneur.classement.supprimerAnciennes();
}, 10 * 60 * 1000).unref();
const app = await construireApp(conteneur, {
  dossierClient: process.env.DOSSIER_CLIENT ?? join(racine, 'apps/client/dist'),
  dossierImages: process.env.DOSSIER_IMAGES ?? join(racine, 'apps/server/data/images'),
  umami: { script: process.env.UMAMI_SCRIPT_URL, site: process.env.UMAMI_WEBSITE_ID },
  journal: true,
});
await app.listen({ port: Number(process.env.PORT ?? 3000), host: process.env.HOST ?? '0.0.0.0' });
