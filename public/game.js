(()=>{
const $=id=>document.getElementById(id),menu=$("menu"),game=$("game"),canvas=$("arena"),ctx=canvas.getContext("2d");
let socket=null,myId=null,state={players:[],foods:[],world:{w:3000,h:2000}},angle=0,playing=false,raf=0,lastSend=0;
const nameInput=$("name"),skinInput=$("skin"),joystick=$("joystick"),knob=joystick.querySelector("i");
nameInput.value=localStorage.getItem("snaker-name")||"";
function resize(){const d=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.floor(innerWidth*d);canvas.height=Math.floor(innerHeight*d);ctx.setTransform(d,0,0,d,0,0)}
addEventListener("resize",resize);resize();
function setStatus(t){$("status").textContent=t}
$("play").onclick=()=>{
 if(playing)return;
 const name=(nameInput.value.trim()||"Player").slice(0,16);localStorage.setItem("snaker-name",name);
 const scheme=location.protocol==="https:"?"wss":"ws";
 socket=new WebSocket(scheme+"://"+location.host+"/ws?name="+encodeURIComponent(name)+"&skin="+encodeURIComponent(skinInput.value));
 setStatus("Connecting…");
 socket.onopen=()=>{playing=true;menu.hidden=true;game.hidden=false;$("connection").textContent="Online";loop()};
 socket.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.type==="welcome")myId=m.id;if(m.type==="state"){state=m;$("score").textContent=(state.players.find(p=>p.id===myId)||{}).score||0;drawBoard()}};
 socket.onerror=()=>setStatus("Connection failed. Try again.");
 socket.onclose=()=>{playing=false;game.hidden=true;menu.hidden=false;setStatus("Disconnected. Tap Play Online.")};
};
$("back").onclick=()=>{if(socket)socket.close(1000,"Menu");};
function drawBoard(){const list=$("players");list.replaceChildren();[...state.players].sort((a,b)=>b.score-a.score).slice(0,8).forEach(p=>{const li=document.createElement("li");li.textContent=p.name+" — "+p.score;list.append(li)})}
function pointerAngle(x,y){const me=state.players.find(p=>p.id===myId);if(!me)return;angle=Math.atan2(y-innerHeight/2,x-innerWidth/2)}
canvas.addEventListener("pointermove",e=>{if(e.pointerType==="mouse"||e.buttons)pointerAngle(e.clientX,e.clientY)});
let joyId=null;
joystick.addEventListener("pointerdown",e=>{joyId=e.pointerId;joystick.setPointerCapture(joyId);moveJoy(e)});
joystick.addEventListener("pointermove",e=>{if(e.pointerId===joyId)moveJoy(e)});
function moveJoy(e){const r=joystick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy),max=r.width*.34,k=len>max?max/len:1;knob.style.transform="translate("+dx*k+"px,"+dy*k+"px)";angle=Math.atan2(dy,dx)}
function endJoy(){joyId=null;knob.style.transform="translate(0,0)"}joystick.addEventListener("pointerup",endJoy);joystick.addEventListener("pointercancel",endJoy);
addEventListener("keydown",e=>{const map={ArrowUp:-Math.PI/2,w:-Math.PI/2,ArrowDown:Math.PI/2,s:Math.PI/2,ArrowLeft:Math.PI,a:Math.PI,ArrowRight:0,d:0};if(map[e.key]!==undefined)angle=map[e.key]});
function loop(t=0){if(!playing)return;raf=requestAnimationFrame(loop);if(socket?.readyState===1&&t-lastSend>50){socket.send(JSON.stringify({angle}));lastSend=t}render()}
function render(){const w=innerWidth,h=innerHeight,me=state.players.find(p=>p.id===myId);ctx.clearRect(0,0,w,h);ctx.fillStyle="#101b2d";ctx.fillRect(0,0,w,h);const scale=Math.min(w/950,h/650),camX=me?.x||state.world.w/2,camY=me?.y||state.world.h/2;ctx.save();ctx.translate(w/2-camX*scale,h/2-camY*scale);ctx.scale(scale,scale);
ctx.fillStyle="#16253a";ctx.beginPath();ctx.arc(state.world.w/2,state.world.h/2,Math.min(state.world.w,state.world.h)/2-10,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#7890b2";ctx.lineWidth=8;ctx.stroke();
for(const f of state.foods||[]){ctx.fillStyle=f.color;ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill()}
for(const p of state.players||[]){ctx.lineCap="round";ctx.lineJoin="round";ctx.strokeStyle=p.skin;ctx.lineWidth=20;ctx.beginPath();(p.trail||[]).forEach((pt,i)=>i?ctx.lineTo(pt[0],pt[1]):ctx.moveTo(pt[0],pt[1]));ctx.stroke();ctx.fillStyle=p.skin;ctx.beginPath();ctx.arc(p.x,p.y,13,0,Math.PI*2);ctx.fill();ctx.fillStyle="white";ctx.font="bold 16px system-ui";ctx.textAlign="center";ctx.fillText(p.name,p.x,p.y-25)}
ctx.restore()}
function stop(){playing=false;if(raf)cancelAnimationFrame(raf);if(socket)socket.close()}
addEventListener("pagehide",stop);
})();