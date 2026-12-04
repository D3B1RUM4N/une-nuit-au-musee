# HANDOFF : état du relais

À réécrire par chaque Claude avant de passer la main (voir CLAUDE.md).

> 4 déc. 2026 : push de test de la CI/CD (`pnpm test` 73 OK, partie curl OK).
> `pnpm` absent du poste : `corepack pnpm` fonctionne, mais les scripts
> appellent `pnpm` directement, donc il faut un `pnpm` dans le PATH
> (`corepack enable` ou petit script qui lance `corepack pnpm`).

## Défi « curl-moi ça » (branche `dev`, 4 déc. 2026)

- Accueil : animation 3 s (`DUREE_ACCUEIL_MS`), pitch 3 lignes, commandes citées (`"$SITE/..."`).
- `/?partie=<id>` : le client reprend la partie jouée au curl ; lien affiché dans `aide()`.
- « Ensuite : » sur verite, classement, souvenirs, fiches ; `/souvenirs` en cadre 80 col. (`texte.catalogue`).
- Risque connu : dans une copie sans curseur (jury), les images de l'animation s'empilent avant l'accueil ; repli `?anim=0`.
- À faire : `curl -sL --max-time 10` sur le site déployé depuis un autre réseau (après fusion `dev` → `main`).
- Design : `docs/superpowers/specs/2026-12-04-curl-moi-ca-design.md`.

## MCP : IA face au croupier (branche `dev`, 4 déc. 2026)

- Nouveaux tools : `catalogue_souvenirs`, `fiche_souvenir`, `roulette_tapis` ; prompt `joueur_raisonnable`.
- `nouvelle_partie(mode_prudent)` : `Partie.prudent` (persisté dans l'instantané), seuil
  `seuilMiseConfirmation` dans `config.ts`, `jouer(confirmer)`, réplique en `croupier_non_fiable`.
- Bilan : `ResumePartie.manipulation` (`mesurerManipulation` dans `domain/historique.ts`).
- Limite de débit `/mcp` : dépendance ajoutée `@fastify/rate-limit` (service local, pas de tiers).
- Non fait : partie MCP réelle avec une vraie IA ; `pnpm` absent du PATH (j'ai utilisé `mise x pnpm@12.26.0 -- pnpm`).
- Design (fichier ignoré par git) : `docs/superpowers/specs/2026-12-04-mcp-croupier-manipulateur-design.md`.

## Mini tuto (branche `dev`, 4 déc. 2026)

- `ui/tuto.ts` : 6 étapes, la caméra visite chaque lieu (hall, caisses, musée,
  roulette, Hall of Fame, bouton « Arrêter et partir » surligné).
- Lancé au début d'une partie, une fois par session (`sessionStorage` `tuto-vu`),
  revu avec le bouton « ? » du HUD. « Passer le tuto » ou Échap l'arrête ; flèches pour naviguer.

## Hall of Fame (branche `dev`, 4 déc. 2026)

- Score = record de neurones (plus haut solde atteint), `Partie.record`. Seules les
  parties nommées comptent, inscrites après chaque coup (`inscrire` dans cas-usage.ts).
- Port `Classement` : `ClassementMemoire` ou `ClassementPostgres` (table
  `musee_classement`, branché par `creerClassement` dans main.ts). Conservation 30 jours.
- Nom : `/nouvelle?nom=Ada` (schéma `NomJoueur`, 16 car.), champ sur l'accueil,
  outil MCP `nouvelle_partie { nom }` et `hall_of_fame`, route `/classement`.
- Client : stèle à gauche du hall (angle -130, en face de l'arcade), cliquable,
  bouton « Hall of Fame » dans la barre du bas : la caméra s'avance plein écran
  devant la stèle (lieu `classement`), un clic ou Échap ramène au hall.
- Pas de modération des pseudonymes (seulement le format) : à surveiller le jour J.

## Effets de jeu et du musée (branche `dev`, 4 déc. 2026)

- Bandeau du bas : jeux dans l'ordre du hall (gauche → droite), icônes SVG intégrées.
- Résultat d'un coup : plus dans le panneau de droite (seulement une phrase pour
  les lecteurs d'écran, classe `.lecteur`), mais en grand au centre (`#gain` /
  `#perte`) avec le tirage, pour tous les gains et pertes, mode calme compris.
- Ticket à gratter pris en main (`ui/grattage.ts`) : couche argentée en canvas,
  case dévoilée à 45 % grattée, case « tension » qui brille quand une ligne peut
  se compléter, bouton « Tout gratter » (clavier). Le ticket 3D suit.
- Musée : aura selon la rareté sur le mur 3D (`animerTableaux` : pulsation,
  rayons pour épique/légendaire, paillettes pour légendaire) ; au clic, le
  tableau bondit (`mettreEnAvant`) et la fiche entre en se retournant avec aura.
- Non vérifié sur un vrai téléphone (grattage au doigt).
- Révélation des cartes façon jeu vidéo (`ui/revelation.ts`) : montée de couleur
  par palier de rareté, charge, explosion (onde, éclats, bandeau, reflet holo).
  Même langage sur la fiche du musée et le tableau 3D cliqué. Idée non faite :
  expliquer la « montée de couleur » dans les trucages de l'écran de vérité.
- Machine à sous 3D refaite (`construireMachine`, `animerMachine`) : laque et
  chrome, fronton MEGA JACKPOT, 3 symboles visibles par rouleau avec ligne de
  paiement, symboles dessinés (`dessinerSymbole`, plus d'emoji), afficheur LED,
  table des gains, guirlande d'ampoules (attente / tirage / gain via `machineFete`).

## Souvenirs refaits et objets 3D (branche `dev`, 4 déc. 2026)

- 25 souvenirs au style trop « généré » remplacés (mèmes, sport, art, humain,
  inventions) ; 15 gardés. Toujours « fiction + fait vrai » dans `anecdote`.
- Illustrations redessinées (`pnpm illustrer`) : objet cerné, projecteur, sans légende.
- Épiques et légendaires : objet 3D (`scene/Objets3D.ts`) dans une niche du mur,
  dans la fiche et à la révélation (`scene/Apercu3D.ts`, rendu séparé partagé).
- Le croupier retient aussi le joueur qui change de lieu par le bandeau.
- Références curl `verite.txt` et `casse.txt` régénérées (elles dépendent des souvenirs).
- Pas encore vu dans une vraie partie au navigateur (niche du mur, fiche, révélation).

## Relais précédent : branche `amelioration-croupier` (PR vers `dev`)

- Croupier 3D en smoking (`apps/client/src/scene/Croupier.ts`) : il rejoint le
  jeu survolé dans le hall ou le jeu ouvert, et ne bouge plus une fois dans un
  jeu. Postes réglables dans `POSTES_CROUPIER` (`MuseeScene.ts`). Caméra de la
  roulette un peu plus basse pour qu'il tienne dans le cadre.
- Historique des coups côté serveur (`domain/historique.ts`) : séries de 3
  gains/pertes et acharnement alimentent le croupier. L'IA n'est appelée qu'aux
  paliers d'une série (`paliersSerieIA`) et au premier acharnement d'une suite.
  Résumé d'une ligne envoyé à Claude (plus de JSON), `maxTokens` 60.
- Pas testé avec une vraie clé API : la qualité des répliques IA reste à juger.
- Vocabulaire du domaine dans `GLOSSARY.md` (coup, série, gain ≠ victoire).
- Aucun nouveau service externe.

## Rendu curl : accueil animé et 404 stylé (branche `dev`)

- `curl /` : roulette de bienvenue de 5 s (roue ovale de 16 cases, bille qui
  ralentit sur le 0, BIENVENUE au centre), dernière image = accueil inchangé.
- Route inconnue au terminal : 404 « Adresse inconnue » animé 2 s (la bille sort
  de la roue, bordure rouge) et `Tu voulais dire : curl -sL "…" ?`
  (`http/suggestion.ts`, routes collectées par un hook `onRoute`, routes de
  fichiers statiques exclues). Même suggestion pour le 400 d'une valeur fautive
  (`/p/<id>/caisse/bronz`). Statuts 404/400 conservés ; clients JSON inchangés.
- Test : `pnpm test`, `pnpm build && pnpm start`, `apps/server/scripts/partie-curl.sh`,
  puis `curl -sL localhost:3000/`, `curl -sL localhost:3000/p/f7882b/caiss/bronze`.
- Limites : jamais vu dans un vrai terminal (octets vérifiés seulement) ; 256
  couleurs et UTF-8 exigés ; suggestions seulement pour des chemins de même
  profondeur et segments de 60 caractères au plus ; query écartée de la
  suggestion si elle sort de `[\w=&,.\-]` ou dépasse une ligne ; l'accueil dure 5 s,
  donc les scripts doivent utiliser `?anim=0` ; une requête HEAD déclenche aussi
  le minuteur d'animation.
- Aucun nouveau service externe.

## Rendu curl : couleurs et animations (branche `dev`)

- Terminal curl en couleurs ANSI (`rendus/style.ts`) et animé : caisses et
  mini-jeux diffusent des images redessinées sur place (`rendus/animation.ts`,
  2 s par coup au maximum, `routes/jeu.ts`). Paramètres : `?ansi=0`, `?anim=0`.
- Test : `pnpm test`, puis `pnpm build && pnpm start` et
  `apps/server/scripts/partie-curl.sh` (animation active, ~2 s par jeu).
- Limites : l'animation demande un vrai terminal (vérifiée seulement par
  les octets reçus). Vers un fichier ou un tuyau, ajouter `?ansi=0&anim=0`.
- `app.ts` : le hook des en-têtes de sécurité est passé de `onSend` à
  `onRequest`, car `reply.hijack()` (animation) saute `onSend`.
- En-tête `x-accel-buffering: no` pour les proxys : après déploiement, vérifier
  l'animation avec un vrai curl sur le site déployé (ndi26) ; la config du proxy
  est gérée par un humain.
- Aucun nouveau service externe.

## Rendu curl : bordures Unicode, palette 256, caisse théâtrale (branche `dev`)

- Cadres arrondis Unicode et palette 256 couleurs (`rendus/style.ts`, `cadre`) ;
  `?ansi=0` redonne l'ancien cadre ASCII sans couleur. Cadre de caisse à la
  couleur de la rareté, double cadre doré et étincelles `✦ ✧` pour un légendaire.
- Ouverture de caisse théâtrale (`imagesCaisse`) : bordure qui pulse, flash blanc,
  couleur de la rareté, puis cadre final (identique avec `?anim=0`).
- Alias de route `/p/:id/caisses/:type` (boucle dans `routes/jeu.ts`).
- Test : `pnpm test`, `pnpm build && pnpm start`, `partie-curl.sh`, puis
  `curl -sL "http://localhost:3000/p/<id>/caisse/or"` dans un vrai terminal.
- Limites : 256 couleurs et UTF-8 exigés (vieux terminaux, `LANG=C` ignorés par
  choix). Personne ici n'a vu le rendu dans un vrai terminal : vérifier
  l'ouverture de caisse, et après déploiement avec un vrai curl sur le site
  (proxy : l'en-tête `x-accel-buffering: no` existe déjà).
- Aucun nouveau service externe.

## Où on en est : migration TypeScript + Fastify TERMINÉE côté code (branche `dev`)

Workflow et `Dockerfile` adaptés à pnpm par Matthieu ; `dev` fusionnée dans `main`.

Nouvelle version déployée et vérifiée sur https://ndi26.cnampagnon.fr (pages,
assets, partie curl complète).

Fait ensuite : ESLint (`pnpm lint`), compression HTTP et cache des assets,
textures 3D libérées, affichage mobile (390 px : en-tête, raccourcis en bas, caméra
reculée en portrait, casse-briques au doigt), politique de contenu (CSP, origine
Umami ajoutée si configurée), nombre de parties en mémoire borné à 5000.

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
    `routes/jeu.ts`, `mcp.ts` (outils dont `bilan_partie` : bilan + vérité d'une partie terminée), `negociation.ts`, `rendus/texte.ts` (curl 80 col.,
    aide avec une variable `P=` pour rester sous 80 colonnes).
  - Scripts TS : `pnpm valider-souvenirs`, `pnpm simuler` (mêmes résultats
    qu'avant : ~61 % victoires en ~59 actions, faillite ~78 %).
  - 73 tests Vitest OK (`pnpm --filter @musee/server test`) : domaine, HTTP, MCP.
- Ancien code JS supprimé (server/, test/, scripts/ à la racine).

### FAIT depuis : client Vite + TS (`apps/client`)

- `src/main.ts` (branchement), `src/ui/panneaux.ts`, `src/ui/animations.ts`,
  `src/casse-briques.ts` typé, `vite.config.ts` (3 pages, proxy de dev), tsconfig.
- Correction : le serveur plantait au démarrage dès que le client était compilé
  (route `.html` déclarée deux fois), avec test.
- Correction : le champ de mise suit le solde après chaque pari.
- Testé : 19 tests, typecheck, partie curl, et parcours Chromium headless (build et
  `pnpm dev`) : caisse, 4 jeux, musée, faillite, fin, casse-briques, mentions.

### RESTE À FAIRE

1. Essai du croupier et de l'analyste avec une vraie clé API.
2. Vérifier `pnpm build` / `pnpm start` sur un Ubuntu propre.
3. Essai sur de vrais téléphones (testé seulement en émulation Chromium).

## Toujours à faire côté équipe (humains)

- 40 souvenirs et illustrations SVG : FAIT (`pnpm illustrer`). Pour les remplacer :
  `docs/images-souvenirs.md`.
- Compléter les [À COMPLÉTER] de `apps/client/mentions-legales.html` et
  `docs/rgpd.typ`, clé API sur le serveur.
- Événements de jeu envoyés à Umami (`apps/client/src/mesure.ts`) : à relire
  côté RGPD (exemption CNIL).
- Umami : branché et vérifié en ligne (`script.js` et `api/send` en 200, 3 pages,
  aucun cookie). Reste : lien de partage des statistiques et durée de conservation
  pour `docs/rgpd.typ` et les mentions légales.

## Décisions prises

- Économie : capital 1800 (baissé de 2000 le 04/12 : en MCP, 15 caisses suffisaient
  pour 39/40 sans jouer), Bronze 40 (1 souvenir), Argent 100 (2), Or 240 (6),
  remboursement des doublons plafonné. Simulation (`pnpm simuler`) : joueur type
  ~51 % de victoires en ~64 actions, faillite 87 % (acceptée) ; caisses seules :
  0 % de victoire, musée moyen 34/29/32 (Bronze/Argent/Or). Garantie anti-doublons
  à 2 testée : trop dur (joueur type ~28 %). Bronze (40/souvenir) coûte désormais moins cher par
  souvenir qu'Argent (50). (voir `apps/server/src/domain/config.ts`).
- Parties en mémoire, recopiées dans Postgres si `DATABASE_URL` est défini
  (`DepotPartiesPostgres`, table `musee_parties`, une seule instance serveur) ;
  repli en mémoire si la base est injoignable (message dans les logs).
  Test sur vraie base : `TEST_DATABASE_URL=postgres://... pnpm test`.
- Client : la scène 3D et Three.js sont chargés après l'accueil.
- Direction artistique « casino moderne » (velours bordeaux, feutre vert, laiton,
  ivoire, titres à empattements du système) : couleurs dans `style.css`,
  `MuseeScene.ts` et `scripts/illustrations.ts`.
- Scène = hall circulaire (`MuseeScene.ts`) : podium des caisses au centre, jeux en
  taille réelle autour (`ANGLES`), mur courbe des souvenirs. `allerA(lieu)` déplace la
  caméra (vues dans `definirVues`) ; fermer un panneau ramène au hall. Les vraies
  animations 3D : `lancerBille`, `tournerRouleaux`, `majTicket`, rotation de `roue`.
- Lumières « bling-bling » (`scene/Lumieres.ts` + fin de `style.css`), surtout des
  bandes LED dorées ; ampoules seulement sur l'enseigne et les lustres : moins de
  3 changements par seconde, tout coupé ou figé par « Réduire les effets » (aussi
  sur l'accueil) et `prefers-reduced-motion`. À garder pour tout nouvel effet.
- Croupier qui retient le joueur (`ui/retenue.ts` : quand on quitte une table
  juste après une défaite) : **à faire valider par l'équipe**. Le croupier 3D saute
  depuis son poste sur le joueur, bras tendus, et la caméra tremble une demi-seconde
  quand il l'attrape (`MuseeScene.sauterSurJoueur`) ; flash et son à l'arrivée. Mode calme : il est
  déjà face au joueur, sans saut ni son.
- Souvenirs réécrits : 7 faits réels de 2026 (`reel: true`, à revérifier : mes
  connaissances s'arrêtent vers mi-2026, ex. Artemis II en avril 2026) et 33 fictions
  2027-2046 accrochées à un fait vrai (champ `anecdote`, « Le vrai du faux »). 4 mèmes.
  Chaque souvenir a un récit « Ce qui s'est passé » (`recit`) : fiche du client
  (feuilletable ‹ › parmi les souvenirs possédés) et `GET /souvenirs/:id` (texte/JSON).
- En-tête : icônes en pixel art (`apps/client/src/icones/`) à la place des libellés
  « Neurones » et « Musée » ; le texte reste en `alt` pour les lecteurs d'écran.
- Roulette : tous les paris du casino (`packages/shared/src/roulette.ts`, tapis
  `apps/client/src/ui/tapis.ts`, `GET /roulette`). Pas de « la partage » ni « en
  prison » sur le zéro (règles françaises) : le zéro fait perdre les chances simples.
- Casse-mémoire dans le jeu (`ui/casseMemoire.ts`, bouton dans « Mon musée », borne
  d'arcade) : briques = souvenirs possédés, `POST /p/:id/detruire/:souvenir` à chaque
  brique (le serveur fait foi), rachat `rachatDestruction` = 50 %. Réplique écrite
  seulement (pas d'IA par brique). L'ancienne page `/casse-briques` reste, sans effet.
- Commits sans aucune mention de Claude.

## Services externes (registre RGPD)

- API Claude (Anthropic) : événements et résumé chiffré, sans donnée personnelle.
- Umami de l'équipe (sans cookie). Postgres de l'équipe : parties en cours et Hall of Fame (si `DATABASE_URL` est défini).
- Hall of Fame : pseudonyme facultatif, public, gardé 30 jours (`conservationClassementMs`). Aucun service externe.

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
