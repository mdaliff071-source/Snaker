# Snaker Android

Native Android snake game for ARMv7 (`armeabi-v7a`).

## Game modes
- **Online multiplayer:** Android connects over WebSocket to the shared Cloudflare Worker game room.
- **Offline:** Play locally with bots without an internet connection.

## Multiplayer server
- WebSocket endpoint: `wss://snaker.mdaliff071.workers.dev/ws`
- Cloudflare Durable Object room uses an Asia-Pacific (`apac`) placement hint for its new shared room.
- Cloudflare location hints are best-effort, not a guaranteed exact data-center location.

## Android build
- Module: `android-wrapper`
- ABI: `armeabi-v7a`
- Min SDK: Android 7.0 (API 24)
- Build output: `app-debug.apk`

The app includes the 44 selectable snake-head PNG assets in `android-wrapper/app/src/main/assets/heads/`.
