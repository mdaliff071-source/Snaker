# Snaker Online

Snaker is an early online multiplayer snake-game project. The server is written in **Python 3** for Cloudflare Workers. The browser interface uses HTML, CSS and JavaScript because web browsers need those files to draw the menu and game controls.

## Project structure

- `src/worker.py` — Python 3 Worker entrypoint and Durable Object multiplayer room.
- `wrangler.jsonc` — Cloudflare Worker, static assets and Durable Object configuration.
- `pyproject.toml` — Python project and Workers SDK dependencies.
- `public/index.html` — game menu and canvas.
- `public/style.css` — responsive design.
- `public/game.js` — browser controls and rendering.

There is no `worker.js`: the Worker entrypoint is Python at `src/worker.py`.

## Run locally

You need Python 3.13+, Node.js, and uv installed.

1. From this repository folder, run `uv sync`.
2. Start the local Worker with `uv run pywrangler dev`.
3. Open the local URL printed by Wrangler (normally `http://localhost:8787`).

## Deploy

Run `uv run pywrangler deploy` and follow the Cloudflare login prompts. The first deployment creates the SQLite-backed Durable Object namespace using the migration in `wrangler.jsonc`.

If this repository is connected to Cloudflare Workers Builds, pushing to the configured branch can trigger deployment automatically. Otherwise, deploy from a local terminal using the command above.

## Gameplay

- Online WebSocket room coordinated by a Durable Object.
- Player name and six snake colors.
- Food collection, score and growth.
- Basic snake collision and respawn.
- Touch steering, keyboard steering, fullscreen and player list.

This is an early playable starter, not a finished commercial Snake.io clone. Test with two browser sessions after deployment.
