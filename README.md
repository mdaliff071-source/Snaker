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


## Firebase Google sign-in and saved player profile

Google sign-in uses Firebase Authentication. Signed-in players have their display name, chosen snake skin, and best score saved in the Cloudflare Durable Object profile store, keyed by the Firebase user ID. The game does not store the user's email address. Guest play remains available but is not saved.

### One-time Firebase setup

1. Create a Firebase project at https://console.firebase.google.com/ and add a **Web app** to it.
2. In **Authentication → Sign-in method**, enable **Google** and choose a support email.
3. In **Authentication → Settings → Authorized domains**, add your deployed Workers hostname (for example, `snaker.mdaliff071.workers.dev`).
4. Copy the Web app configuration values: `apiKey`, `authDomain`, `projectId`, and `appId`.
5. In Cloudflare, open the **snaker** Worker → **Settings** → **Variables and Secrets**. Add these variables:
   - `FIREBASE_API_KEY`
   - `FIREBASE_AUTH_DOMAIN`
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_APP_ID`
6. Save and deploy, then retry the Cloudflare build.

The Firebase web configuration and API key are public client configuration values, not passwords. Never put a service-account private key or other private credential in the website or GitHub repository. The Worker verifies the Firebase ID token with Firebase before issuing a short-lived game ticket.
