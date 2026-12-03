# CLAUDE.md — Une nuit au musée (2046)

Jeu sérieux pour la Nuit de l'Info 2026 (sujet national « Musée 2026 »).
Le joueur, en 2046, reconstitue le musée des souvenirs de l'humanité (2026-2046 :
exploits, découvertes, inventions, mèmes). Le casino (caisses + mini-jeux) n'est
qu'un support pour remplir le musée, et sert à montrer les mécanismes d'addiction.
Un croupier IA manipule le joueur ; un analyste IA fait le bilan en fin de partie.

Le cahier des charges complet est dans le doc partagé de l'équipe (V4). Ce fichier
en garde l'essentiel technique.

## Travail en relais

- Un seul Claude travaille à la fois. Avant de partir : mettre à jour `HANDOFF.md`,
  lancer `npm test`, commit, push.
- En arrivant : lire ce fichier puis `HANDOFF.md`, `git pull`, `npm test`.
- Petits commits fréquents sur la branche `dev`. Ne pas réécrire l'historique.
- **Fusionner `dev` dans `main` de temps en temps**, uniquement quand `npm test`
  et `scripts/partie-curl.sh` passent : la CI/CD déploie `main` pour que l'équipe
  teste en ligne. Fusion sans réécriture (`git checkout main && git merge --no-ff dev`).
- **Commits : ne JAMAIS ajouter Claude en co-auteur.** Pas de ligne
  `Co-Authored-By`, pas de lien de session, pas de mention « Generated with
  Claude » dans les messages de commit ni dans les PR. Auteur = l'identité Git
  configurée sur la machine.
- **Ne jamais toucher à la CI/CD** (workflows, pipelines, déploiement) : c'est un
  humain de l'équipe qui s'en occupe.
- Avant de passer la main, tester soi-même : `npm test`, puis une partie complète
  avec curl (`npm start` puis `scripts/partie-curl.sh`).

## Architecture

Toute la logique est sur le serveur. Trois clients utilisent les mêmes URL :

1. Client 3D (Three.js, point and click) dans `client/` — reçoit du JSON.
2. Terminal : `curl` reçoit du `text/plain` sur 80 colonnes.
3. Serveur MCP (`server/mcp.js`, `POST /mcp`) : expose les actions en tools.

```
server/
  index.js          serveur HTTP (node:http, sans framework), routes, négociation
  game/config.js    TOUS les réglages d'économie (prix, probas, mises)
  game/rng.js       aléatoire (seedable pour les tests)
  game/engine.js    logique pure : caisses, mini-jeux, mise mixte, fins, télémétrie
  game/store.js     parties en mémoire (Map), expiration
  render/text.js    rendu texte 80 colonnes pour curl
  ai/croupier.js    répliques du croupier (API Claude + repli écrit)
  data/souvenirs.json  les 40 souvenirs (fournis par l'équipe, format ci-dessous)
client/             front 3D (servi en statique, Three.js servi localement)
scripts/            outils (validation des souvenirs, simulation, partie curl)
test/               tests node:test
```

### Négociation de format

- `?format=json` ou `Accept: application/json` → JSON.
- User-Agent `curl` ou `Accept: text/plain` → texte 80 colonnes.
- Sinon (navigateur) → `/` sert le client 3D.

### Routes (GET ou POST, paramètres en query ou corps JSON)

| Route | Effet |
| --- | --- |
| `/` | accueil (client 3D ou aide texte) |
| `/nouvelle` | crée une partie, renvoie son id |
| `/p/:id` | état : solde, musée, fin éventuelle |
| `/p/:id/caisses` | catalogue des caisses |
| `/p/:id/caisse/:type` | ouvre une caisse |
| `/p/:id/jouer/:jeu?mise=&souvenirs=a,b&...` | mini-jeu (roulette, machine, roue, grattage) |
| `/p/:id/arreter` | abandon volontaire |
| `/p/:id/fin` | bilan + écran de vérité |
| `/verite` | probabilités et espérances réelles |
| `/p/:id/croupier` | réplique IA du dernier événement (le client 3D l'appelle en différé avec `ia=async`) |
| `/souvenirs` | catalogue des souvenirs |
| `/casse-briques?angle=&force=` | casse-briques (page canvas au navigateur, tir en un coup au terminal) |
| `/mcp` | serveur MCP (POST, Streamable HTTP sans état) |

## Règles de jeu (résumé)

- Monnaie : neurones. Capital initial dans `config.js`.
- Caisses : bronze 1 souvenir, argent 3, or 6 (`quantite` dans config.js).
- Doublon : détruit, remboursé à 50 % de sa valeur, plafonné à 50 % du prix payé
  pour ce souvenir (sinon les caisses pleines de doublons rapporteraient de
  l'argent). Garantie anti-doublons après N doublons d'affilée.
- Mise mixte : on peut ajouter des souvenirs à une mise. Ils sont convertis en
  neurones (valeur) et le gain se calcule sur la mise totale. À la fin du jeu,
  pour chaque souvenir misé : si le solde couvre sa valeur, elle est déduite et
  le souvenir revient au musée ; sinon le souvenir est perdu.
- Sous la mise minimale, miser des souvenirs est le seul moyen de continuer.
- Fins : victoire (musée complet), défaite (solde < mise min ET musée vide),
  abandon (bouton « Arrêter et partir », meilleure issue du diagnostic).
- Écran de vérité : vraies probabilités, espérances, coût moyen de la collection.
- Faillite probable mais ni forcée ni systématique. Partie cible : 10-15 min.

## IA (API Claude, consommation limitée)

- Clé uniquement côté serveur : variable `ANTHROPIC_API_KEY`.
- Croupier : petit modèle, 1-2 phrases, seulement sur événements clés ; sinon
  répliques écrites. Timeout court, repli écrit en cas d'échec.
- Analyste : un seul appel en fin de partie, avec un résumé chiffré.
- Sans clé, le jeu fonctionne entièrement avec les répliques écrites.
- Plafond global `CLAUDE_APPELS_PAR_MINUTE` (30 par défaut) contre les abus.

## RGPD (défi Conforme by design)

- Aucune ressource tierce : pas de CDN, pas de Google Fonts. Three.js et les images
  sont servis par notre serveur.
- Mesure d'audience : instance Umami existante (sans cookie).
- Télémétrie : liée à une partie anonyme, en mémoire, effacée à la fin.
- Tout ajout de service externe doit être signalé dans HANDOFF.md (registre).

## Format des souvenirs (`server/data/souvenirs.json`)

Liste d'objets : `id`, `titre` (≤ 60 car.), `annee` (2026-2046), `categorie`
(exploit, decouverte, invention, culture, meme), `rarete` (commun, rare, epique,
legendaire), `valeur` (50 / 150 / 400 / 1000), `description` (≤ 280 car.),
`replique_croupier`, `image` (chemin local), `ascii` (≤ 10 lignes × 40 col.).
Répartition : 20 / 12 / 6 / 2. Vérifier avec `npm run valider-souvenirs`.

## Commandes

- `npm start` — serveur sur le port 3000 (`PORT` pour changer)
- `npm test` — tests
- `npm run valider-souvenirs` — vérifie le JSON des souvenirs
- `npm run simuler` — simule des parties pour régler l'économie
