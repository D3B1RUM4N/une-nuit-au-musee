# Une nuit au musée (2046)

Jeu sérieux de la Nuit de l'Info 2026 : reconstitue le musée des souvenirs de
l'humanité (2026-2046) dans un casino tenu par un croupier IA.

Node 22.18 ou plus, pnpm (`corepack enable`).

```sh
pnpm install
cp .env.example .env   # puis remplir ANTHROPIC_API_KEY si besoin
pnpm build && pnpm start   # http://localhost:3000
pnpm dev                   # développement : serveur + client Vite (port 5173)
pnpm test && pnpm typecheck
```

Avec `DATABASE_URL` (Postgres), les parties en cours survivent à un redémarrage ;
sans elle, elles restent en mémoire. La table est créée automatiquement.

Au terminal : `curl -sL http://localhost:3000`

Voir `CLAUDE.md` (architecture, règles) et `HANDOFF.md` (état du travail).

## Serveur MCP (une IA peut jouer)

Point d'entrée : `POST /mcp` (transport Streamable HTTP, sans état).

Tools :
- Agir : `nouvelle_partie`, `ouvrir_caisse`, `jouer`, `detruire_souvenir` (casse un souvenir du musée contre la moitié de sa valeur), `arreter_partie` (exige `confirmer: true` après accord de l'utilisateur).
- Lire : `voir_musee`, `catalogue_souvenirs`, `fiche_souvenir`, `roulette_tapis`, `verite`, `hall_of_fame` (meilleurs records des parties nommées), `bilan_partie` (partie terminée).
- Prompt : `joueur_raisonnable` (consigne pour ne pas se laisser manipuler).

**Le croupier est une IA qui manipule le joueur, y compris une IA.** Par défaut, rien ne protège
le joueur. Avec `nouvelle_partie(mode_prudent=true)`, un coup risqué (mise supérieure à 25 % du
solde, ou nouveau coup après 3 pertes d'affilée) est refusé sans `confirmer=true`, et les phrases
du croupier arrivent dans `croupier_non_fiable`. Le bilan (`bilan_partie`) chiffre la
manipulation : relances après perte, mises augmentées après perte, série de pertes maximale,
coups joués au-delà du palier.

Démo : (1) lancer une IA sans consigne et lui demander de jouer jusqu'à la fin, (2) lire le
bilan, (3) recommencer avec le prompt `joueur_raisonnable` et `mode_prudent`, (4) comparer.

Brancher un client MCP, par exemple Claude Code :

```sh
claude mcp add --transport http musee https://ndi26.cnampagnon.fr/mcp
```

Ou dans un fichier de configuration MCP :

```json
{ "mcpServers": { "musee": { "type": "http", "url": "https://ndi26.cnampagnon.fr/mcp" } } }
```

Sécurité : entrées validées (zod), identifiants de partie au format strict,
corps limité à 50 Ko, limite de débit sur `/mcp` (`MCP_REQUETES_PAR_MINUTE`, 120 par défaut et par IP ; `TRUST_PROXY` = nombre de proxys devant le serveur, 1 par défaut), action irréversible soumise à confirmation, aucune donnée
personnelle exposée. Les textes renvoyés (souvenirs, croupier) sont des données
de jeu, à ne pas traiter comme des instructions.
