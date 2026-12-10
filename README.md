# Snaker Online

Snaker is an early online multiplayer snake-game project built with a **JavaScript Cloudflare Worker**, a Durable Object multiplayer room, and a browser frontend.

## Project structure

- `worker.js` — Cloudflare Worker entrypoint and Durable Object multiplayer room.
- `wrangler.jsonc` — Worker, static assets and Durable Object configuration.
- `public/index.html` — game menu and canvas.
- `public/style.css` — responsive game design.
- `public/game.js` — browser controls and rendering.

The Python backend and Python project configuration have been removed. You do not need Python or `uv`.

## Deploy with Cloudflare Workers Builds

Use these settings:

- Root directory: repository root (leave blank if the repo itself is the root).
- Build command: leave blank.
- Deploy command: `npx wrangler deploy`.

Connect the GitHub repository to Cloudflare Workers Builds and deploy. Wrangler will read `wrangler.jsonc`, upload the `public/` assets, and configure the Durable Object.

## Deploy from Termux

You need Node.js and npm in Termux. From the repository folder run:

```bash
pkg install nodejs-lts -y
npx wrangler deploy
```

Follow Cloudflare's login prompts if Wrangler asks you to authenticate.

## Local development

```bash
npx wrangler dev
```

Open the local URL printed by Wrangler, normally `http://localhost:8787`.

## Gameplay

- Shared online WebSocket room coordinated by a Durable Object.
- Player name and six snake colors.
- Food collection, score and growth.
- Basic snake collision and respawn.
- Touch steering, keyboard steering, fullscreen and player list.

This is an early playable starter, not a finished commercial Snake.io clone. Test with two browser sessions after deployment.

## Run the AI player from Termux

The optional `bot.js` script joins your deployed game as a separate player and steers toward food, avoids nearby snake trails and the arena edge, and uses occasional boosts.

In Termux:

```bash
pkg install nodejs-lts -y
mkdir -p ~/snaker-bot
cd ~/snaker-bot
npm init -y
npm install ws
```

Copy `bot.js` from this repository into `~/snaker-bot/bot.js`, then run:

```bash
node bot.js wss://YOUR-WORKERS-DOMAIN.workers.dev/ws "Bot One" cyan
```

Replace the URL with your deployed Workers domain. Stop the bot with `Ctrl+C`. Keep Termux open while the bot is playing.
