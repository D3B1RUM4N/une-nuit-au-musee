# Déploiement : passage à pnpm (à faire par un humain avant fusion dans `main`)

## Pourquoi

À chaque push sur `main`, `.github/workflows/deploy.yml` : installe avec `npm ci`,
lance `npm test`, construit l'image avec le `Dockerfile`, la publie sur ghcr.io,
puis appelle le webhook de déploiement.

La version TypeScript utilise pnpm : plus de `package-lock.json`, plus de
`server/index.js`, et le client doit être compilé. Fusionnée telle quelle, le
workflow échoue dès l'installation : rien n'est publié ni déployé, le site en
ligne reste sur l'ancienne version.

## Proposition pour `.github/workflows/deploy.yml`

Remplacer les trois étapes `setup-node`, `npm ci`, `npm test` par :

```yaml
      - uses: pnpm/action-setup@v4   # lit la version dans package.json
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm typecheck
      - run: pnpm test
```

Le reste (image, webhook) ne change pas.

## Proposition pour `Dockerfile`

```dockerfile
FROM node:24-alpine
WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

# Dépendances d'abord, pour profiter du cache Docker.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/
COPY apps/client/package.json apps/client/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

ENV PORT=3000
EXPOSE 3000
USER node
WORKDIR /app/apps/server
CMD ["node_modules/.bin/tsx", "src/main.ts"]
```

## État des vérifications

- Vérifié sur un clone propre (macOS, Node 22) : `pnpm install --frozen-lockfile`,
  `pnpm typecheck`, `pnpm test`, `pnpm build`.
- **Non vérifié** : ce `Dockerfile` (aucune image construite) et ce workflow.
  Tester avec `docker build -t musee . && docker run --rm -p 3000:3000 musee`.
