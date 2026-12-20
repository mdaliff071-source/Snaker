# Snaker — Android Offline

Snaker is a native Android snake game for ARMv7 (`armeabi-v7a`). Gameplay runs locally on the phone and does not need a website, Cloudflare Worker, or internet connection.

## Android build

- Project: `android-wrapper/`
- Build task: `:app:assembleDebug`
- ABI: `armeabi-v7a`
- Native game renderer: C++ with OpenGL ES 2.0
- Player name, best score, selected skin, head, and game mode are saved locally on the device.

## Controls

- Move: on-screen joystick
- Boost: on-screen boost button

The repository contains the Android game client only. There is no web client or multiplayer server.
