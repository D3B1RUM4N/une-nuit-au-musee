# HANDOFF — état du relais

À réécrire par chaque Claude avant de passer la main (voir CLAUDE.md).

## Dernier relais

- Relais n°1 — socle jouable, serveur MCP, casse-briques, bases RGPD.
  Branche de travail : `dev` ; `main` = ce qui est déployé.

## Fait

- Moteur de jeu pur (`server/game/engine.js`) : caisses + garantie anti-doublons,
  4 mini-jeux (roulette, machine, roue, grattage), mise mixte neurones + souvenirs,
  fins (victoire, défaite, abandon), télémétrie. 10 tests (`npm test`).
- Serveur HTTP sans dépendance (`server/index.js`) : JSON pour le client 3D,
  texte 80 colonnes pour curl, mêmes URL. Script `scripts/partie-curl.sh` OK.
- Écran de vérité (`server/game/verite.js`) : probabilités, retour au joueur,
  coût moyen du musée par type de caisse. Route `/verite`.
- Croupier (`server/ai/croupier.js`) : API Claude seulement sur événements clés,
  délai 2,5 s, repli sur répliques écrites. Analyste de fin : un seul appel,
  repli sur un bilan écrit. Sans `ANTHROPIC_API_KEY`, tout marche en écrit.
  Modèle configurable : `CLAUDE_MODELE_CROUPIER`, `CLAUDE_MODELE_ANALYSTE`.
- Client 3D de base (`client/`) : mur de 40 tableaux (cadre selon la rareté),
  4 machines, comptoir des caisses, hologramme du croupier, panneaux de mise,
  défilement des caisses, flash/secousse, sons synthétisés, bouton « Réduire
  les effets », bouton « Arrêter et partir », écran de fin (bilan + vérité).
  Testé dans Chromium headless : caisses, jeu et fin fonctionnent.
- Économie réglée par simulation (`npm run simuler`) : capital 1800, caisses
  35 / 120 / 300, garantie anti-doublons après 1 doublon. Joueur simulé :
  ~64 % de victoires en ~93 actions, faillite quasi systématique.

## À faire (dans l'ordre)

1. **Économie** : FAIT (caisses à plusieurs souvenirs, remboursement des
   doublons plafonné, capital 2200). Joueur simulé : ~71 % de victoires en ~41
   actions, faillite dans ~58 % des parties. À revalider avec les vrais
   souvenirs et des parties jouées par l'équipe.
2. **RGPD (humains)** : compléter les [À COMPLÉTER] de
   `client/mentions-legales.html` et `docs/rgpd-brouillon.md` (base du PDF de
   4 pages), renseigner `UMAMI_SCRIPT_URL` et `UMAMI_WEBSITE_ID` sur le serveur.
3. Remplacer les 40 souvenirs PROVISOIRES par le fichier de l'équipe
   (`npm run valider-souvenirs`), images dans `server/data/images/`.
4. Finitions possibles : tester avec une vraie clé API (`ANTHROPIC_API_KEY`)
   pour vérifier le ton et le coût du croupier ; jouer des parties complètes
   dans le navigateur et ajuster les durées d'animation ; vérifier le rendu
   mobile ; CSP stricte (l'import map inline demande un hash).

## Fait aussi (relais n°1, suite)

- Serveur MCP sur `POST /mcp` (`server/mcp.js`) : 6 tools, validation zod,
  confirmation obligatoire pour arrêter une partie. Doc de branchement dans README.
- Casse-mémoire (`/casse-briques`) : jeu canvas dans le navigateur (borne
  d'arcade cliquable dans le musée) et tir en un coup au terminal
  (`curl -sL ".../casse-briques?angle=70&force=8"`).
- RGPD : script Umami injecté seulement si les variables sont définies, liens
  de partage simples (LinkedIn, Bluesky, Mastodon) sans script tiers,
  brouillon détaillé des mentions légales.
- 13 tests (`npm test`), dont serveur, MCP et casse-briques.
- Client 3D : animations par jeu (roue 3D qui s'arrête sur le bon segment,
  rouleaux un par un avec presque-gagné qui traîne, grattage case par case,
  roulette), panneau de jeu sur le côté, alerte de faillite qui pousse à miser
  un souvenir, images des souvenirs sur les tableaux (champ `image`),
  raccourcis clavier vers chaque lieu + liste « Mon musée » (accessibilité).
- Le croupier reprend la `replique_croupier` du souvenir obtenu.
- Brouillon du dossier RGPD : `docs/rgpd-brouillon.md`.
- Croupier IA en différé côté client 3D (`ia=async` puis `/p/:id/croupier`) :
  le jeu n'attend plus l'API. Plafond `CLAUDE_APPELS_PAR_MINUTE`.
- Particules 3D sur nouveau souvenir et gain ; mise en scène de la victoire
  (gerbes sur tous les tableaux) et de la défaite (le musée s'éteint).
- En-têtes HTTP de sécurité (nosniff, no-referrer, permissions-policy).

## Décisions prises

- node:http sans framework ; seule dépendance : `three` (servi en local sur
  `/vendor/three/`, aucun CDN).
- Parties en mémoire (`store.js`, expiration 2 h). Postgres disponible via
  `DATABASE_URL` dans `.env` (jamais commité) si besoin de persistance.
- `miseMax` ne porte que sur les neurones, pas sur les souvenirs.
- Identifiant de partie dans `sessionStorage` (nécessaire au service, pas de cookie).
- Commits sans aucune mention de Claude (voir CLAUDE.md).

## Bugs connus

- Le lien vers les mentions légales mène à un brouillon.

## Services externes (pour le registre RGPD)

- API Claude (Anthropic) : événements de jeu et résumé chiffré de fin de partie,
  sans donnée personnelle, si `ANTHROPIC_API_KEY` est défini.
- Umami de l'équipe : pas encore branché.
- Postgres de l'équipe : pas encore utilisé.
