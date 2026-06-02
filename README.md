# todo-app

A single-user personal todo app. Web SPA (React + Vite) + Fastify API + PostgreSQL, orchestrated with Docker Compose.

## Quickstart

```bash
cp .env.example .env      # then edit secrets as needed
docker compose up         # starts web, api, db
```

- **web** — React + Vite SPA (browse at `http://localhost:${WEB_PORT}`, default 5173)
- **api** — Fastify service (`http://localhost:${API_PORT}`, default 3000); health check at `GET /health`
- **db** — PostgreSQL 17 (data persisted to the `todo-db-data` named volume)

Verify the stack is up:

```bash
curl http://localhost:3000/health   # → {"status":"ok"} when the DB is reachable
```

## Where things run

- **Web (SPA):** http://localhost:5173
- **API:** http://localhost:3000 (health: http://localhost:3000/health)
- **Postgres:** 127.0.0.1:5432

Ports are configurable via `WEB_PORT` / `API_PORT` in `.env`.

## Workspaces (npm)

| Path | Purpose |
|------|---------|
| `shared/` | Shared Zod schemas + types (consumed by `web` and `api`) |
| `api/` | Fastify REST API |
| `web/` | React + Vite SPA |
| `e2e/` | Playwright end-to-end tests |

## Project status

Scaffold (Story 1.1). Database schema/migrations, auth, task CRUD, theming, and the test harness arrive in subsequent stories — see `_bmad-output/planning-artifacts/epics.md`.
