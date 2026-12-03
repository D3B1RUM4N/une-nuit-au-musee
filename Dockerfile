FROM node:24-alpine
RUN corepack enable
WORKDIR /app
# fetch only needs the lockfile: the dependency layer stays cached while code changes
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile && pnpm build
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
CMD ["pnpm", "start"]
