# Snaker

Online multiplayer snake game using a Cloudflare Worker and Durable Object.

## Cloudflare Workers Builds
- Root directory: repository root.
- Build command: leave blank.
- Deploy command: `npx wrangler deploy`.

## Custom domain
The intended public address is **https://snaker.fun**. In Cloudflare, open the Snaker Worker → Settings → Domains & Routes → Add → Custom Domain, then enter `snaker.fun`. The domain must be registered and connected to Cloudflare; configure nameservers/DNS as Cloudflare instructs.

## Features
- Online multiplayer arena.
- Player name and six snake colors.
- Food, score, growth, collisions and respawn.
- Touch steering, keyboard steering, fullscreen, mini-map and player list.

No Google sign-in, Firebase, user accounts, or cloud-saved profiles are used.