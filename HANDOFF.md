# HANDOFF — état du relais

À réécrire par chaque Claude avant de passer la main (voir CLAUDE.md).

## Dernier relais

- Relais n°1 — socle complet et jouable de bout en bout (navigateur et curl).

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

1. **Économie** : la faillite est encore trop systématique pour le joueur simulé
   (objectif : probable, pas forcée). Rendre le joueur simulé plus réaliste
   (il joue aussi au casino quand il a de l'argent) puis réajuster.
2. **Client 3D** : animations propres à chaque machine (roue qui tourne,
   rouleaux, grattage case par case), particules, presque-gagné visible,
   alerte de faillite qui pousse à miser un souvenir, images des souvenirs
   sur les tableaux (champ `image`).
3. **Serveur MCP** (défi Cyberg) : au moins 3 tools (voir musée, ouvrir une
   caisse, jouer) branchés sur la même logique, transport HTTP, README.
4. **Casse-briques** à part (défi Capgemini) : souvenirs qui tombent, sans
   effet sur la partie ; version terminal résolue en un coup.
5. **RGPD** (défi Conforme by design) : `client/mentions-legales.html` est un
   brouillon à rédiger ; script Umami (sans cookie) via `UMAMI_SCRIPT_URL` et
   `UMAMI_WEBSITE_ID` ; boutons de partage en simples liens ; PDF de 4 pages.
6. Remplacer `server/data/souvenirs.json` (40 souvenirs PROVISOIRES) par le
   fichier de l'équipe, puis `npm run valider-souvenirs`. Images dans
   `server/data/images/` (servies sur `/images/...`).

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
