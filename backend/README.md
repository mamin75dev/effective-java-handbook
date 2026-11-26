# Effective Java API

Use Node.js 22.12 or later. Run `npm ci`, `npm run build`, and `npm start` from this directory. `npm test` compiles NestJS and exercises the REST API with offline fixtures. During development, `npm run watch` recompiles TypeScript after edits.

| Setting | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | HTTP bind address |
| `PORT` | `4179` | HTTP port |
| `DATA_DIR` | `.data/` in this app | Snapshot directory |
| `REFRESH_MINUTES` | `60` | Periodic sync interval. Use `0` for startup and manual sync only |
| `CORS_ORIGINS` | Empty | Comma-separated exact frontend origins for cross-origin hosting |

Copy `.env.example` to `.env` to set local overrides. On Linux and macOS, send `SIGHUP` to the backend process to trigger a sync. GitHub requests run at startup and on the configured interval. Each source keeps its last successful snapshot independently.

| GET path | Response |
| --- | --- |
| `/healthz` | Process liveness |
| `/readyz` | Readiness to serve study data |
| `/api/sheets` | Chapter index, source metadata, and bookmark anchors |
| `/api/sheets/:id` | Chapter and item details with companion guides |
| `/api/overview` | Source introduction and table of contents |
| `/api/skills` | Codex Skills documents |
| `/api/search?q=...` | Matching study items |

Content responses use Markdown blocks with a `markdown` string and a `headings` array of `{ id, text }` objects. Parser tokens stay inside the backend.
