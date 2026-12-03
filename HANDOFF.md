# HANDOFF — état du relais

À réécrire par chaque Claude avant de passer la main (voir CLAUDE.md).

## Où on en est : MIGRATION TypeScript + Fastify EN COURS (branche `dev`)

`main` contient encore l'ancienne version JS (node:http), fonctionnelle et
déployée. NE PAS fusionner `dev` dans `main` avant la fin de la migration.

Décisions de l'équipe : TypeScript partout, Fastify, découpage SOLID,
monorepo pnpm (apps/server, apps/client, packages/shared).

### FAIT (testé)

- Monorepo pnpm : `pnpm install` à la racine. Node >= 22.
- `packages/shared` : contrat d'API en zod (schémas + types), messages en français.
- `apps/server` (Fastify, exécuté avec tsx, typecheck `tsc` OK) :
  - `src/domain` : `Partie` (règles, mise mixte, fins, télémétrie), mini-jeux
    derrière l'interface `MiniJeu` + `RegistreMiniJeux` (ajouter un jeu =
    une classe + l'enregistrer), `config.ts`, `verite.ts`, `casse.ts`, `rng.ts`.
  - `src/application` : `ports.ts` (interfaces DepotParties, Catalogue, Croupier,
    Analyste), `cas-usage.ts` (une classe par action), `conteneur.ts` (racine de
    composition : le seul endroit où on choisit les implémentations).
  - `src/infrastructure` : dépôt mémoire, catalogue fichier validé par zod,
    ClientClaude (délai + plafond d'appels), CroupierHybride, AnalysteHybride.
  - `src/http` : `app.ts` (Fastify, erreurs, en-têtes, statiques, Umami),
    `routes/jeu.ts`, `mcp.ts`, `negociation.ts`, `rendus/texte.ts` (curl 80 col.,
    aide avec une variable `P=` pour rester sous 80 colonnes).
  - Scripts TS : `pnpm valider-souvenirs`, `pnpm simuler` (mêmes résultats
    qu'avant : ~72 % victoires en ~41 actions, faillite ~58 %).
  - 18 tests Vitest OK (`pnpm --filter @musee/server test`) : domaine, HTTP, MCP.
- Ancien code JS supprimé (server/, test/, scripts/ à la racine).

### EN COURS : client Vite + TS (`apps/client`)

Déjà écrit : `src/api.ts` (client typé), `src/etat.ts`, `src/sons.ts`,
`src/scene/MuseeScene.ts` (toute la scène 3D en classe : tableaux, machines,
roue, comptoir, croupier, arcade, gerbes, lumières, clic -> ActionScene).

RESTE À FAIRE, dans l'ordre :
1. `src/main.ts` est ENCORE l'ancien `main.js` renommé (non typé, ne compile
   pas). Le remplacer par : un module `ui/panneaux.ts` (HUD, bulle du croupier,
   panneaux caisses / jeu / souvenir / mon musée / faillite / fin, partage,
   raccourcis clavier), un module `ui/animations.ts` (animerJeu : roulette,
   rouleaux, roue via `scene.roue.rotation.z`, grattage) et un `main.ts`
   court qui crée `MuseeScene` et branche `api`. Reprendre la logique de
   l'ancien fichier (même comportement : croupier IA en différé via
   `api.croupier`, alerte de faillite, mise en scène de fin).
2. `src/casse-briques.ts` : ancien JS renommé, à typer (petit).
3. Ajouter `apps/client/vite.config.ts` : multi-pages (index.html,
   casse-briques.html, mentions-legales.html), proxy dev vers le serveur
   (port 3000) pour `/nouvelle`, `/p`, `/souvenirs`, `/verite`, `/casse-briques`
   (requêtes JSON uniquement), `/mcp`, `/images`. Dans les HTML, remplacer
   `/main.js` par `/src/main.ts`, supprimer l'import map (Vite bundle three),
   `style.css` est dans `src/`. Garder `<!-- UMAMI -->` (vérifier que Vite le
   conserve au build, sinon utiliser une balise neutre).
4. `apps/client/tsconfig.json` (lib DOM, moduleResolution Bundler).
5. Le serveur sert `apps/client/dist` (voir `src/main.ts` du serveur).
   Vérifier `pnpm --filter @musee/client build` puis le serveur.
6. Dockerfile à refaire pour pnpm (installer, build client, `pnpm start`).
   La CI/CD reste aux humains : prévenir l'équipe que la commande change.
7. `apps/server/scripts/partie-curl.sh` : marche toujours (même API).
8. Tester dans le navigateur (Playwright headless : caisses, 4 jeux,
   faillite, fin), puis fusionner dans `main`.
9. Mettre à jour README (commandes pnpm).

## Toujours à faire côté équipe (humains)

- Fichier des 40 souvenirs (format : `packages/shared` schéma `Souvenir`)
  dans `apps/server/data/souvenirs.json`, images dans `apps/server/data/images/`.
- Compléter les [À COMPLÉTER] de `apps/client/mentions-legales.html` et
  `docs/rgpd-brouillon.md`, variables Umami et clé API sur le serveur.

## Décisions prises

- Économie : caisses Argent x3 / Or x6, remboursement des doublons plafonné,
  capital 2200 (voir `apps/server/src/domain/config.ts`).
- Parties en mémoire ; Postgres possible via une implémentation de
  `DepotParties` branchée dans `conteneur.ts` (`DATABASE_URL` dans `.env`).
- Commits sans aucune mention de Claude.

## Services externes (registre RGPD)

- API Claude (Anthropic) : événements et résumé chiffré, sans donnée personnelle.
- Umami de l'équipe (sans cookie). Postgres de l'équipe : pas encore utilisé.

## Installation sur Ubuntu (postes de l'équipe et serveur)

Le projet est développé et testé sous Linux. Sur Ubuntu 22.04 ou 24.04 :

```sh
# Node 22 (la version d'Ubuntu par apt est trop ancienne)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs git
# pnpm via corepack (fourni avec Node)
sudo corepack enable && corepack prepare pnpm@10.28.0 --activate
git clone https://github.com/D3B1RUM4N/une-nuit-au-musee && cd une-nuit-au-musee
git checkout dev && pnpm install && pnpm test
```

Points d'attention : ne pas utiliser `apt install nodejs` seul (version < 22),
chemins et scripts en `/` (pas de chemins Windows), `scripts/partie-curl.sh`
demande `curl` et `sed` (présents par défaut). À vérifier lors de la fin de la
migration : `pnpm build` et `pnpm start` sur un Ubuntu propre (conteneur
`ubuntu:24.04` par exemple).
