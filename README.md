# Effective Java Study Sheets

A React reader for [Hugo Matilla’s Effective Java summary](https://github.com/HugoMatilla/Effective-JAVA-Summary) and [Sherman’s Codex Skills](https://github.com/sherman/codex-skills/tree/master). Browse 10 chapters and 78 items, search the text and skill guidance, and open chapter and item permalinks.

## Run locally

Use Node.js 22.12 or later. From the project directory, run:

```sh
npm ci
npm run build
npm start
```

Open http://127.0.0.1:4179. NestJS serves the bundled React app and the REST API on the same origin. Set `PORT` to use another port.

For React development, run `npm run dev:client` in a second terminal while NestJS is running. Vite prints the frontend URL and proxies API requests to NestJS. Use the same `PORT` value for both commands if you changed the default. After editing backend code, run `npm run build:server` and restart NestJS.

## REST API

| Endpoint | Response |
| --- | --- |
| `GET /api/sheets` | Chapter titles, item counts, bookmark anchors, and source metadata |
| `GET /api/sheets/:id` | A chapter with its study items and related Codex Skills material |
| `GET /api/overview` | The source README introduction and contents |
| `GET /api/skills` | The two Effective Java skill documents |
| `GET /api/search?q=...` | Study item links matching the query across source text and skill guidance |

`server/` contains the NestJS application, GitHub fetchers, and Markdown parsers. `client/` contains the React interface, including Markdown rendering and Java highlighting. `npm run build` writes both outputs under `.build/`.

## Backend data refresh

NestJS updates both sources at startup and every hour. It saves their last successful snapshots independently so the reader can keep serving cached data during an upstream outage. On Linux or macOS, send `kill -HUP <pid>` to the Node process for an immediate sync.

| Setting | Default | Controls |
| --- | --- | --- |
| `PORT` | `4179` | NestJS port |
| `HOST` | `127.0.0.1` | Bind address |
| `REFRESH_MINUTES` | `60` | Refresh interval. Use `0` for startup and manual sync only |
| `DATA_DIR` | `.data/` | Directory for the two backend snapshots |
