import asyncio, json, math, threading, time, sys
import pygame
import websockets

URL = "wss://snaker.mdaliff071.workers.dev/ws?name=Termux&skin=%23ffb52e"
W, H = 33600, 33600
screen = None
latest = {"type": "connecting"}
my_id = None
ws_loop = None
ws_conn = None
send_lock = threading.Lock()
angle = 0.0
boost = False
running = True
histories = {}

def network_thread():
    async def run():
        global latest, my_id, ws_loop, ws_conn, running
        ws_loop = asyncio.get_running_loop()
        try:
            async with websockets.connect(URL, additional_headers={"X-Snaker-Client": "termux"}, ping_interval=20) as ws:
                ws_conn = ws
                latest = {"type": "connected"}
                async def sender():
                    while running:
                        try:
                            await ws.send(json.dumps({"angle": angle, "boost": boost, "skin": "#ffb52e"}))
                        except Exception:
                            return
                        await asyncio.sleep(1/30)
                task = asyncio.create_task(sender())
                try:
                    async for raw in ws:
                        try:
                            data = json.loads(raw)
                        except Exception:
                            continue
                        if data.get("type") == "welcome":
                            my_id = data.get("id")
                        latest = data
                finally:
                    task.cancel()
        except Exception as e:
            latest = {"type": "error", "message": str(e)}
        finally:
            ws_conn = None
    asyncio.run(run())

def main():
    global screen, angle, boost, running
    pygame.init()
    info = pygame.display.Info()
    sw = max(360, info.current_w or 540)
    sh = max(520, info.current_h or 800)
    screen = pygame.display.set_mode((sw, sh), pygame.RESIZABLE)
    pygame.display.set_caption("Snaker Termux Player")
    clock = pygame.time.Clock()
    font = pygame.font.Font(None, 23)
    big = pygame.font.Font(None, 32)
    threading.Thread(target=network_thread, daemon=True).start()
    joy = (int(sw*.19), int(sh*.82))
    joy_r = max(48, int(min(sw, sh)*.105))
    boost_center = (int(sw*.82), int(sh*.84))
    boost_r = max(35, int(min(sw, sh)*.075))
    touch_active = False
    target = (joy[0]+joy_r*.5, joy[1])
    local_trails = {}
    last_time = time.time()
    while running:
        sw, sh = screen.get_size()
        joy = (int(sw*.19), int(sh*.82))
        joy_r = max(48, int(min(sw, sh)*.105))
        boost_center = (int(sw*.82), int(sh*.84))
        boost_r = max(35, int(min(sw, sh)*.075))
        for e in pygame.event.get():
            if e.type == pygame.QUIT:
                running = False
            elif e.type == pygame.KEYDOWN:
                if e.key == pygame.K_ESCAPE:
                    running = False
                if e.key in (pygame.K_SPACE, pygame.K_LSHIFT):
                    boost = True
            elif e.type == pygame.KEYUP:
                if e.key in (pygame.K_SPACE, pygame.K_LSHIFT):
                    boost = False
            elif e.type == pygame.MOUSEBUTTONDOWN:
                mx,my=e.pos
                if math.hypot(mx-boost_center[0],my-boost_center[1]) < boost_r*1.5:
                    boost=True
                elif mx < sw*.58:
                    touch_active=True
                    target=(mx,my)
            elif e.type == pygame.MOUSEBUTTONUP:
                boost=False
                touch_active=False
            elif e.type == pygame.MOUSEMOTION and touch_active:
                target=e.pos
            elif e.type == pygame.FINGERDOWN:
                mx,my=int(e.x*sw),int(e.y*sh)
                if math.hypot(mx-boost_center[0],my-boost_center[1]) < boost_r*1.7:
                    boost=True
                elif mx < sw*.58:
                    touch_active=True
                    target=(mx,my)
            elif e.type == pygame.FINGERUP:
                boost=False
                touch_active=False
            elif e.type == pygame.FINGERMOTION and touch_active:
                target=(int(e.x*sw),int(e.y*sh))
        if touch_active:
            dx,dy=target[0]-joy[0],target[1]-joy[1]
            if math.hypot(dx,dy)>8:
                angle=math.atan2(dy,dx)
        screen.fill((7,9,23))
        state=latest
        if state.get("type")=="state":
            world=state.get("world",{})
            players=state.get("visiblePlayers",state.get("players",[]))
            me=next((p for p in players if p.get("id")==my_id),None)
            if me:
                cx,cy=me.get("x",W/2),me.get("y",H/2)
                scale=min(sw,sh)/1450
                # soft starfield
                for i in range(45):
                    x=(i*97+int(cx*.013))%sw
                    y=(i*151+int(cy*.011))%sh
                    screen.fill((25,31,55),(x,y,2,2))
                # world boundary
                arena=pygame.Rect(int(sw/2-(W/2-cx)*scale),int(sh/2-(H/2-cy)*scale),int(W*scale),int(H*scale))
                pygame.draw.ellipse(screen,(28,45,75),arena,2)
                foods=state.get("foods",[])
                for f in foods:
                    x=int(sw/2+(f["x"]-cx)*scale); y=int(sh/2+(f["y"]-cy)*scale)
                    if -8<x<sw+8 and -8<y<sh+8:
                        col=f.get("color","#55e7ff")
                        try: color=pygame.Color(col)
                        except: color=(80,220,255)
                        r=max(2,min(6,int(f.get("r",4)*scale*1.5)))
                        pygame.draw.circle(screen,tuple(max(0,int(c*.3)) for c in color), (x,y),r+3)
                        pygame.draw.circle(screen,color,(x,y),r)
                now=time.time()
                for p in players:
                    pid=p.get("id","")
                    pos=(p.get("x",cx),p.get("y",cy))
                    trail=local_trails.setdefault(pid,[])
                    trail.append(pos)
                    if len(trail)>95: del trail[:-95]
                    points=[(int(sw/2+(x-cx)*scale),int(sh/2+(y-cy)*scale)) for x,y in trail]
                    try: col=pygame.Color(p.get("skin","#9be34d"))
                    except: col=pygame.Color("#9be34d")
                    if len(points)>1:
                        pygame.draw.lines(screen,tuple(max(0,int(c*.24)) for c in col),False,points,12)
                        pygame.draw.lines(screen,col,False,points,7)
                    x=int(sw/2+(pos[0]-cx)*scale); y=int(sh/2+(pos[1]-cy)*scale)
                    pygame.draw.circle(screen,tuple(max(0,int(c*.35)) for c in col),(x,y),13)
                    pygame.draw.circle(screen,col,(x,y),9)
                    if pid==my_id:
                        pygame.draw.circle(screen,(255,255,255),(x,y),3)
                    label=font.render(str(p.get("name","Player"))[:14],True,(230,235,250))
                    screen.blit(label,(x-label.get_width()//2,y-27))
                score=me.get("score",0)
                screen.blit(big.render("Score: "+str(score),True,(245,245,255)),(12,12))
                screen.blit(font.render("Players: "+str(len(state.get("players",[]))),True,(160,190,220)),(12,43))
            else:
                screen.blit(big.render("Joining game...",True,(240,240,250)),(18,20))
        elif state.get("type")=="error":
            msg=state.get("message","connection failed")
            screen.blit(big.render("Connection error",True,(255,110,110)),(18,22))
            screen.blit(font.render(msg[:70],True,(230,230,240)),(18,58))
            screen.blit(font.render("Worker must allow X-Snaker-Client: termux",True,(255,190,100)),(18,88))
        else:
            screen.blit(big.render("Connecting to Snaker...",True,(240,240,250)),(18,22))
            screen.blit(font.render(str(state.get("type","starting")),True,(170,190,220)),(18,58))
        # joystick and boost controls
        pygame.draw.circle(screen,(55,70,100),joy,joy_r,3)
        jx,jy=target if touch_active else (joy[0],joy[1])
        dd=math.hypot(jx-joy[0],jy-joy[1])
        if dd>joy_r: jx=joy[0]+(jx-joy[0])*joy_r/dd; jy=joy[1]+(jy-joy[1])*joy_r/dd
        pygame.draw.circle(screen,(100,145,205),(int(jx),int(jy)),int(joy_r*.35))
        pygame.draw.circle(screen,(120,75,45) if boost else (65,75,105),boost_center,boost_r)
        pygame.draw.circle(screen,(255,180,65) if boost else (150,165,195),boost_center,boost_r,3)
        txt=font.render("BOOST",True,(255,255,255)); screen.blit(txt,(boost_center[0]-txt.get_width()//2,boost_center[1]-txt.get_height()//2))
        pygame.display.flip()
        clock.tick(30)
    running=False
    pygame.quit()

if __name__=="__main__":
    main()
