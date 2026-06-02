# Dev-oriented image for the Fastify API (Node 22 LTS).
# Debian-slim (glibc) rather than alpine (musl) so the native `argon2` module
# uses its prebuilt binary instead of needing a compiler toolchain.
FROM node:22-slim

WORKDIR /app

# Install workspace deps. The build context is the repo root (see docker-compose.yml),
# so the root manifest + workspace manifests are available for a hoisted install.
COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY api/package.json ./api/
COPY web/package.json ./web/
COPY e2e/package.json ./e2e/
RUN npm ci

# Source
COPY shared ./shared
COPY api ./api

WORKDIR /app/api
EXPOSE 3000
# Apply migrations (after the db healthcheck gate in compose), then start the API.
CMD ["sh", "-lc", "npm run db:migrate && npm run dev"]
