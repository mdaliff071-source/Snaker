# Snaker Online

Snaker is an early online multiplayer snake-game project. The server is written in **Python 3** for Cloudflare Workers. The browser interface uses HTML, CSS and JavaScript because browsers need those files to display the menu and game.

## Project structure

- `src/worker.py` — Python 3 Worker entrypoint and Durable Object multiplayer room.
- `wrangler.jsonc` — Cloudflare Worker, static assets and Durable Object configuration.
- `pyproject.toml` — Python project and Workers SDK dependencies.
- `public/index.html` — game menu and canvas.
- `public/style.css` — responsive design.
- `public/game.js` — browser controls and rendering.

There is no `worker.js`: the Worker entrypoint is Python at `src/worker.py`.

## Cloudflare Workers Builds settings

The previous failed build used `npx wrangler deploy`. Do not use that command for this Python Worker.

In the Cloudflare build configuration set:

- Build command: `uv sync`
- Deploy command: `uv run pywrangler deploy`
- Root directory: repository root (leave blank if the repo itself is the root).

The `workers-py>=1.9` development dependency is required by the Python Workers runtime SDK.

## Local development

You need Python 3.13+, Node.js, and uv.

1. Run `uv sync`.
2. Run `uv run pywrangler dev`.
3. Open the local URL printed by Wrangler, normally `http://localhost:8787`.

## Deploy manually

Run `uv run pywrangler deploy` and follow Cloudflare's login prompts. The migration in `wrangler.jsonc` creates the SQLite-backed Durable Object class on first deployment.

## Gameplay

- Online WebSocket room coordinated by a Durable Object.
- Player name and six snake colors.
- Food collection, score and growth.
- Basic snake collision and respawn.
- Touch steering, keyboard steering, fullscreen and player list.

This is an early playable starter, not a finished commercial Snake.io clone. Test with two browser sessions after deployment.
