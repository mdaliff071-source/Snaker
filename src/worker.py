import json
import math
import random
import time
import uuid
from urllib.parse import parse_qs, urlparse

from workers import DurableObject, Response, WorkerEntrypoint
from js import WebSocketPair
from pyodide.ffi import create_proxy


WORLD_W = 2400
WORLD_H = 1600
FOOD_TOTAL = 100
SKINS = {"lime", "cyan", "violet", "orange", "pink", "gold"}
COLORS = ["#ffcf4a", "#ff7a59", "#73e0a0", "#72c8ff"]


def make_food():
    return {
        "x": random.randint(30, WORLD_W - 30),
        "y": random.randint(30, WORLD_H - 30),
        "r": random.randint(5, 9),
        "color": random.choice(COLORS),
    }


def make_player(name, skin):
    return {
        "id": uuid.uuid4().hex[:8],
        "name": (name or "Player")[:16],
        "skin": skin if skin in SKINS else "lime",
        "x": random.randint(250, WORLD_W - 250),
        "y": random.randint(250, WORLD_H - 250),
        "angle": random.random() * math.tau,
        "speed": 155.0,
        "length": 12,
        "score": 0,
        "trail": [],
    }


class Default(WorkerEntrypoint):
    async def fetch(self, request):
        url = urlparse(request.url)
        if url.path == "/ws":
            if request.method != "GET":
                return Response("GET required", status=405)
            if (request.headers.get("Upgrade") or "").lower() != "websocket":
                return Response("WebSocket upgrade required", status=426)

            room_id = self.env.GAME_ROOM.idFromName("snaker-public-room")
            room = self.env.GAME_ROOM.get(room_id)
            return await room.fetch(request)

        return Response("Snaker Online. Open / for the game.", status=404)


class GameRoom(DurableObject):
    def __init__(self, ctx, env):
        super().__init__(ctx, env)
        self.sessions = {}
        self.foods = [make_food() for _ in range(FOOD_TOTAL)]
        self.last_update = time.monotonic()

    async def fetch(self, request):
        client, server = WebSocketPair.new().object_values()
        server.accept()

        query = parse_qs(urlparse(request.url).query)
        name = query.get("name", ["Player"])[0]
        skin = query.get("skin", ["lime"])[0]
        player = make_player(name, skin)
        session_id = player["id"]

        async def on_message(event):
            await self.handle_message(session_id, event.data)

        async def on_close(event):
            self.sessions.pop(session_id, None)
            self.broadcast()
            message_proxy.destroy()
            close_proxy.destroy()

        message_proxy = create_proxy(on_message)
        close_proxy = create_proxy(on_close)
        self.sessions[session_id] = {
            "ws": server,
            "player": player,
            "message_proxy": message_proxy,
            "close_proxy": close_proxy,
        }

        server.addEventListener("message", message_proxy)
        server.addEventListener("close", close_proxy)
        server.addEventListener("error", close_proxy)

        server.send(json.dumps({
            "type": "welcome",
            "id": session_id,
            "world": {"w": WORLD_W, "h": WORLD_H},
        }))
        self.broadcast()
        return Response(None, status=101, web_socket=client)

    async def handle_message(self, session_id, raw_message):
        session = self.sessions.get(session_id)
        if not session:
            return

        try:
            data = json.loads(str(raw_message))
            angle = float(data.get("angle", session["player"]["angle"]))
            if math.isfinite(angle):
                session["player"]["angle"] = angle % math.tau
        except (ValueError, TypeError, json.JSONDecodeError):
            return

        now = time.monotonic()
        dt = min(max(now - self.last_update, 0.0), 0.12)
        self.last_update = now
        self.advance_world(dt)
        self.broadcast()

    def advance_world(self, dt):
        players = [item["player"] for item in self.sessions.values()]

        for player in players:
            player["x"] = max(
                12, min(WORLD_W - 12,
                player["x"] + math.cos(player["angle"]) * player["speed"] * dt)
            )
            player["y"] = max(
                12, min(WORLD_H - 12,
                player["y"] + math.sin(player["angle"]) * player["speed"] * dt)
            )
            player["trail"].insert(0, [round(player["x"], 1), round(player["y"], 1)])
            del player["trail"][max(20, player["length"] * 5):]

            for index, food in enumerate(self.foods):
                if (player["x"] - food["x"]) ** 2 + (player["y"] - food["y"]) ** 2 < 24 ** 2:
                    player["score"] += 1
                    player["length"] += 1
                    self.foods[index] = make_food()

        for player in players:
            hit = False
            for other in players:
                if other["id"] == player["id"] or len(other["trail"]) < 8:
                    continue
                for x, y in other["trail"][8::4]:
                    if (player["x"] - x) ** 2 + (player["y"] - y) ** 2 < 16 ** 2:
                        hit = True
                        break
                if hit:
                    break
            if hit:
                player["x"] = random.randint(250, WORLD_W - 250)
                player["y"] = random.randint(250, WORLD_H - 250)
                player["angle"] = random.random() * math.tau
                player["score"] = 0
                player["length"] = 12
                player["trail"] = []

    def broadcast(self):
        snapshot = {
            "type": "state",
            "players": [
                {
                    key: player[key]
                    for key in ("id", "name", "skin", "x", "y", "angle", "length", "score", "trail")
                }
                for player in (item["player"] for item in self.sessions.values())
            ],
            "foods": self.foods,
        }
        message = json.dumps(snapshot, separators=(",", ":"))
        stale = []
        for session_id, item in list(self.sessions.items()):
            try:
                item["ws"].send(message)
            except Exception:
                stale.append(session_id)

        for session_id in stale:
            item = self.sessions.pop(session_id, None)
            if item:
                item["message_proxy"].destroy()
                item["close_proxy"].destroy()
