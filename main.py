import asyncio
import json
import math
import random
import uuid
from pathlib import Path
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

BASE = Path(__file__).parent
app = FastAPI(title="Snaker Online")
app.mount("/static", StaticFiles(directory=BASE / "static"), name="static")
WIDTH, HEIGHT, FOOD_COUNT, TICK = 2400, 1600, 90, 1 / 20
players, foods, connections = {}, [], {}
lock = asyncio.Lock()

def new_food():
    return {"x": random.randint(30, WIDTH-30), "y": random.randint(30, HEIGHT-30),
            "r": random.randint(5, 9), "color": random.choice(["#ffcf4a","#ff7a59","#73e0a0","#72c8ff"])}

def spawn_player(name, skin):
    return {"id": uuid.uuid4().hex[:8], "name": name[:16] or "Player", "skin": skin,
            "x": random.randint(250, WIDTH-250), "y": random.randint(250, HEIGHT-250),
            "angle": random.random()*math.tau, "speed": 155.0, "length": 12, "score": 0, "trail": []}

@app.on_event("startup")
async def startup():
    foods.extend(new_food() for _ in range(FOOD_COUNT))
    asyncio.create_task(game_loop())

@app.get("/")
async def index():
    return FileResponse(BASE / "static" / "index.html")

@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    async with lock:
        p = spawn_player(ws.query_params.get("name","Player"), ws.query_params.get("skin","lime"))
        players[p["id"]] = p
        connections[p["id"]] = ws
    try:
        await ws.send_json({"type":"welcome","id":p["id"],"world":{"w":WIDTH,"h":HEIGHT}})
        while True:
            try:
                data = json.loads(await ws.receive_text())
                angle = float(data.get("angle", p["angle"]))
                if math.isfinite(angle):
                    p["angle"] = angle % math.tau
            except (ValueError, TypeError, json.JSONDecodeError):
                continue
    except WebSocketDisconnect:
        pass
    finally:
        async with lock:
            players.pop(p["id"], None)
            connections.pop(p["id"], None)

async def game_loop():
    while True:
        await asyncio.sleep(TICK)
        async with lock:
            for p in list(players.values()):
                p["x"] = max(12,min(WIDTH-12,p["x"]+math.cos(p["angle"])*p["speed"]*TICK))
                p["y"] = max(12,min(HEIGHT-12,p["y"]+math.sin(p["angle"])*p["speed"]*TICK))
                p["trail"].insert(0,[round(p["x"],1),round(p["y"],1)])
                del p["trail"][max(20,p["length"]*5):]
                for i,f in enumerate(foods):
                    if (p["x"]-f["x"])**2+(p["y"]-f["y"])**2 < 24**2:
                        p["score"] += 1
                        p["length"] += 1
                        foods[i] = new_food()
                for other in players.values():
                    if other["id"] == p["id"] or len(other["trail"]) < 5:
                        continue
                    hit = any((p["x"]-x)**2+(p["y"]-y)**2 < 13**2 for x,y in other["trail"][::4])
                    if hit:
                        p["x"],p["y"] = random.randint(250,WIDTH-250),random.randint(250,HEIGHT-250)
                        p["score"],p["length"],p["trail"] = 0,12,[]
                        break
            snapshot = {"type":"state","players":[{k:p[k] for k in ("id","name","skin","x","y","angle","length","score","trail")} for p in players.values()],"foods":foods}
            dead=[]
            for pid,ws in list(connections.items()):
                try:
                    await ws.send_json(snapshot)
                except Exception:
                    dead.append(pid)
            for pid in dead:
                players.pop(pid,None)
                connections.pop(pid,None)
