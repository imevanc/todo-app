# Dev-oriented image for the Vite dev server (Node 22 LTS).
FROM node:22-alpine

WORKDIR /app

# Hoisted workspace install from the repo-root build context.
COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY api/package.json ./api/
COPY web/package.json ./web/
COPY e2e/package.json ./e2e/
RUN npm ci

COPY shared ./shared
COPY web ./web

WORKDIR /app/web
EXPOSE 5173
CMD ["npm", "run", "dev"]
