# Snaker Online

A small online multiplayer snake-game starter built with **Python 3**, FastAPI, WebSockets, HTML, CSS and JavaScript.

## Run locally
1. Install Python 3.10 or newer.
2. In this folder run: `pip install -r requirements.txt`
3. Start the server: `uvicorn main:app --host 0.0.0.0 --port 8000`
4. Open `http://127.0.0.1:8000`.

## Deploy
Deploy the Python app on a host that supports persistent WebSocket connections. GitHub Pages alone cannot run the Python server.

## Current starter features
- Online WebSocket player sessions
- Player name and six snake color choices
- Food collection, score and growth
- Basic player trail collision and respawn
- Touch steering, keyboard steering, fullscreen and leaderboard

This is an early playable starter, not a finished commercial Snake.io clone.
