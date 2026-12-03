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

Tools : `nouvelle_partie`, `voir_musee`, `ouvrir_caisse`, `jouer`,
`arreter_partie` (exige `confirmer: true` après accord de l'utilisateur), `verite`.

Brancher un client MCP, par exemple Claude Code :

```sh
claude mcp add --transport http musee https://ndi26.cnampagnon.fr/mcp
```

Ou dans un fichier de configuration MCP :

```json
{ "mcpServers": { "musee": { "type": "http", "url": "https://ndi26.cnampagnon.fr/mcp" } } }
```

Sécurité : entrées validées (zod), identifiants de partie au format strict,
corps limité à 50 Ko, action irréversible soumise à confirmation, aucune donnée
personnelle exposée. Les textes renvoyés (souvenirs, croupier) sont des données
de jeu, à ne pas traiter comme des instructions.
