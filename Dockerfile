# syntax=docker/dockerfile:1

# --- Build: install everything and build the app ---
# Always runs on the machine's own architecture, even when the image targets another one: bundling
# under emulation is extremely slow and can hang. The output is the same for every architecture,
# because the SQLite module ships its prebuilt binaries for linux x64 and arm64.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
WORKDIR /app
# Compiler tools for the install script of the SQLite module.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# --- Runtime: only the built server, as an unprivileged user ---
FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    DATABASE_PATH=/data/toise.db \
    MIGRATIONS_PATH=/app/migrations
WORKDIR /app
COPY --from=build --chown=node:node /app/.output ./.output
COPY --from=build --chown=node:node /app/server/db/migrations ./migrations
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", ".output/server/index.mjs"]
