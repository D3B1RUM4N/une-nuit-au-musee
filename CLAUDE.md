# CLAUDE.md : Une nuit au musée (2046)

Jeu sérieux pour la Nuit de l'Info 2026 (sujet national « Musée 2026 »).
Le joueur, en 2046, reconstitue le musée des souvenirs de l'humanité (2026-2046 :
exploits, découvertes, inventions, mèmes). Le casino (caisses + mini-jeux) n'est
qu'un support pour remplir le musée, et sert à montrer les mécanismes d'addiction.
Un croupier IA manipule le joueur ; un analyste IA fait le bilan en fin de partie.

Le cahier des charges complet (V4) est dans `docs/cahier-des-charges.md` : à lire
pour le contexte (objectifs, mécaniques, défis visés). Ce fichier en garde
l'essentiel technique et prime en cas de différence.

## Travail en relais

- Un seul Claude travaille à la fois. Avant de partir : mettre à jour `HANDOFF.md`,
  lancer `pnpm test`, commit, push.
- En arrivant : lire ce fichier puis `HANDOFF.md`, `git pull`, `pnpm test`.
- Petits commits fréquents sur la branche `dev`. Ne pas réécrire l'historique.
- **Fusionner `dev` dans `main` de temps en temps**, uniquement quand `pnpm test`
  et `scripts/partie-curl.sh` passent : la CI/CD déploie `main` pour que l'équipe
  teste en ligne. Fusion sans réécriture (`git checkout main && git merge --no-ff dev`).
- **Commits : ne JAMAIS ajouter Claude en co-auteur.** Pas de ligne
  `Co-Authored-By`, pas de lien de session, pas de mention « Generated with
  Claude » dans les messages de commit ni dans les PR. Auteur = l'identité Git
  configurée sur la machine.
- **Ne jamais toucher à la CI/CD** (workflows, pipelines, déploiement) : c'est un
  humain de l'équipe qui s'en occupe.
- Avant de passer la main, tester soi-même : `pnpm test`, puis une partie complète
  avec curl (`pnpm build && pnpm start` puis `apps/server/scripts/partie-curl.sh`).

## Architecture (TypeScript, Fastify, SOLID, monorepo pnpm)

Toute la logique est sur le serveur. Trois clients utilisent les mêmes URL et les
mêmes cas d'usage : client 3D (JSON), terminal curl (texte 80 col.), serveur MCP.

```
packages/shared/      contrat d'API : schémas zod + types (serveur ET client)
apps/server/src/
  domain/             règles pures : Partie, minijeux/ (interface MiniJeu + registre),
                      config.ts (TOUS les réglages d'économie), verite, casse, rng
  application/        ports.ts (interfaces), cas-usage.ts (une classe par action),
                      conteneur.ts (racine de composition : branche les implémentations)
  infrastructure/     dépôts mémoire et Postgres, catalogue fichier, IA (Claude + repli écrit)
  http/               app.ts (Fastify), routes/, mcp.ts, negociation.ts, rendus/texte.ts
apps/server/data/     souvenirs.json, images/
apps/client/          Vite + TS + Three.js (src/scene, src/ui, src/api.ts)
```

Principes : le domaine ne fait aucune E/S ; les cas d'usage dépendent
d'interfaces (ports) ; on ajoute un mini-jeu ou un stockage sans modifier
l'existant (nouvelle classe + enregistrement dans le registre ou le conteneur).

### Négociation de format

- `?format=json` ou `Accept: application/json` → JSON.
- User-Agent `curl` ou `Accept: text/plain` → texte 80 colonnes.
- Texte : par défaut (`ansi` actif), bordures Unicode arrondies, palette 256
  couleurs et cadres à la couleur de la rareté (UTF-8 et 256 couleurs exigés).
  `?ansi=0` redonne le cadre ASCII `+===` sans couleur ; `?anim=0` coupe l'animation (images
  redessinées sur place, budget 2 s par coup, `DUREE_ANIM_MS`). Attention : `couleur`
  est déjà la couleur de la roulette, d'où `ansi` et non `couleur`. Redirigé ou
  en tuyau, curl garde les codes : ajouter `?ansi=0&anim=0`.
- `curl /` joue une roulette de bienvenue de 3 s (bille qui ralentit sur le 0),
  puis l'accueil ; en script, `?anim=0` (`?ansi=0&anim=0` = `test/ref/accueil.txt`).
- Route inconnue au terminal : 404 stylé « Adresse inconnue » (2 s animé) avec
  `Tu voulais dire : curl -sL "…" ?`. La même suggestion accompagne le 400 d'une
  valeur fautive (`/p/<id>/caisse/bronz`). Statuts inchangés ; JSON inchangé.
- Sinon (navigateur) → `/` sert le client 3D.

### Routes (GET ou POST, paramètres en query ou corps JSON ou `curl -d` form-urlencoded)

| Route | Effet |
| --- | --- |
| `/` | accueil (client 3D ou aide texte) |
| `/nouvelle?nom=` | crée une partie, renvoie son id (`nom` facultatif : pseudonyme du Hall of Fame) |
| `/p/:id` | état : solde, musée, fin éventuelle |
| `/p/:id` (navigateur) | même adresse qu'au terminal : le client 3D reprend la partie ; la pastille `>_ id` du HUD copie la commande curl (`/?partie=:id` aussi accepté) |
| `/p/:id/caisses` | catalogue des caisses |
| `/p/:id/caisse/:type` | ouvre une caisse (alias `/p/:id/caisses/:type`) |
| `/p/:id/jouer/:jeu?mise=&souvenirs=a,b&...` | mini-jeu (roulette, machine, roue, grattage) |
| `/roulette` | tapis et paris de la roulette (`pari=plein&numeros=17`, `pari=douzaine&numeros=2`…) |
| `/p/:id/detruire/:souvenir` | casse-mémoire : casse un souvenir du musée, racheté à `rachatDestruction` (50 %) |
| `/p/:id/arreter` | abandon volontaire |
| `/p/:id/fin` | bilan + écran de vérité |
| `/verite` | probabilités et espérances réelles |
| `/classement` | Hall of Fame : dix meilleurs records de neurones des parties nommées |
| `/p/:id/croupier` | réplique IA du dernier événement (le client 3D l'appelle en différé avec `ia=async`) |
| `/souvenirs` | catalogue des souvenirs |
| `/souvenirs/:id` | fiche complète d'un souvenir (récit, le vrai du faux) |
| `/casse-briques?angle=&force=` | casse-briques (page canvas au navigateur, tir en un coup au terminal) |
| `/mcp` | serveur MCP (POST, Streamable HTTP sans état ; limite de débit ; `nouvelle_partie(mode_prudent)` ajoute des garde-fous, voir README) |

## Règles de jeu (résumé)

- Roulette européenne (un zéro), tous les paris du casino : règles pures dans
  `packages/shared/src/roulette.ts` (serveur et tapis du client). Chaque pari paie
  36/numéros couverts, mise comprise : espérance 36/37 pour tous. `couleur=rouge|noir`
  reste accepté (ancien pari).

- Monnaie : neurones. Capital initial dans `config.ts`.
- Caisses : bronze 1 souvenir, argent 2, or 6 (`quantite` dans config.ts).
- Doublon : détruit, remboursé à 50 % de sa valeur, plafonné à 50 % du prix payé
  pour ce souvenir (sinon les caisses pleines de doublons rapporteraient de
  l'argent). Garantie anti-doublons après N doublons d'affilée.
- Mise mixte : on peut ajouter des souvenirs à une mise. Ils sont convertis en
  neurones (valeur) et le gain se calcule sur la mise totale. À la fin du jeu,
  pour chaque souvenir misé : si le solde couvre sa valeur, elle est déduite et
  le souvenir revient au musée ; sinon le souvenir est perdu.
- Sous la mise minimale, miser des souvenirs (ou les casser au casse-mémoire) est le seul moyen de continuer.
- Casse-mémoire (« Mon musée » et borne d'arcade) : les briques sont les souvenirs
  du joueur ; une brique cassée est détruite côté serveur et rachetée à 50 % de sa valeur.
- Fins : victoire (musée complet), défaite (solde < mise min ET musée vide),
  abandon (bouton « Arrêter et partir », meilleure issue du diagnostic).
- Écran de vérité : vraies probabilités, espérances, coût moyen de la collection.
- Faillite probable mais ni forcée ni systématique. Partie cible : 10-15 min.

## IA (API Claude, consommation limitée)

- Clé uniquement côté serveur : variable `ANTHROPIC_API_KEY`.
- Croupier : petit modèle, 1-2 phrases, seulement sur événements clés ; sinon
  répliques écrites. Timeout court, repli écrit en cas d'échec.
- Le croupier connaît l'historique des coups (`domain/historique.ts`) : séries de
  gains/pertes et acharnement. L'IA reçoit un résumé d'une ligne (jamais la liste
  brute ni du JSON) et sa réplique précédente pour ne pas se répéter. Une série
  n'appelle l'IA qu'à ses paliers (`paliersSerieIA` dans config.ts).
- Vocabulaire du domaine (coup, série, victoire ≠ gain…) : `GLOSSARY.md`.
- Analyste : un seul appel en fin de partie, avec un résumé chiffré.
- Sans clé, le jeu fonctionne entièrement avec les répliques écrites.
- Plafond global `CLAUDE_APPELS_PAR_MINUTE` (30 par défaut) contre les abus.

## RGPD (défi Conforme by design)

- Aucune ressource tierce : pas de CDN, pas de Google Fonts. Three.js et les images
  sont servis par notre serveur.
- Mesure d'audience : instance Umami existante (sans cookie).
- Télémétrie : liée à une partie anonyme, en mémoire, effacée à la fin.
- Tout ajout de service externe doit être signalé dans HANDOFF.md (registre).

## Format des souvenirs (`apps/server/data/souvenirs.json`, schéma `Souvenir` de `@musee/shared`)

Liste d'objets : `id`, `titre` (≤ 60 car.), `annee` (2026-2046 ; 2026 = faits réels,
au-delà = fiction), `reel` (booléen), `recit` (≤ 1000 car. : « Ce qui s'est passé »,
affiché sur la fiche et par `/souvenirs/:id`), `anecdote` (≤ 280 car. : le fait vrai qui
inspire la fiction, ou un « saviez-vous » pour un fait réel), `categorie`
(exploit, decouverte, invention, culture, meme, ecologie, societe), `rarete` (commun, rare, epique,
legendaire), `valeur` (commun 50-99, rare 100-249, epique 250-499, legendaire 500-1000), `description` (≤ 280 car.),
`replique_croupier`, `image` (chemin local, dessin dans `scripts/illustrations.ts`, `pnpm illustrer`), `ascii` (≤ 10 lignes × 40 col.).
40 souvenirs au total, au moins un par rareté
(actuellement 16 / 12 / 8 / 4). Vérifier avec `pnpm valider-souvenirs`.

## Commandes (pnpm, à la racine)

- `pnpm install`
- `pnpm dev` : serveur (tsx watch, port 3000) + client Vite
- `pnpm start` : serveur ; il sert `apps/client/dist` (faire `pnpm build` avant)
- `pnpm test` / `pnpm typecheck`
- `pnpm valider-souvenirs` / `pnpm simuler`
- `apps/server/scripts/partie-curl.sh [URL]` : partie complète au terminal
