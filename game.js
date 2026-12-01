const $ = id => document.getElementById(id);
const playPanel = $("playPanel"), gameSection = $("gameSection"), roomBox = $("roomBox"), howSection = $("howSection");
$("playBtn").onclick = () => playPanel.scrollIntoView({behavior:"smooth"});
$("howBtn").onclick = () => { howSection.classList.toggle("hidden"); howSection.scrollIntoView({behavior:"smooth"}); };
$("privateBtn").onclick = () => { roomBox.classList.toggle("hidden"); if (!roomBox.classList.contains("hidden")) roomBox.scrollIntoView({behavior:"smooth",block:"center"}); };
$("quickBtn").onclick = () => {
  playPanel.classList.add("hidden"); gameSection.classList.remove("hidden");
  $("gameModeLabel").textContent = "RECOIL PHYSICS PRACTICE";
  $("gameNote").textContent = "Two-gun physics practice. Fire to launch, spin and flip your gun. No humans or characters.";
  startGame(0); gameSection.scrollIntoView({behavior:"smooth"});
};
$("backBtn").onclick = () => { stopGame(); window.beastRoomLeave?.(); gameSection.classList.add("hidden"); playPanel.classList.remove("hidden"); playPanel.scrollIntoView({behavior:"smooth"}); };

let soundOn = true;
$("soundToggle").onclick = () => { soundOn = !soundOn; $("soundToggle").innerHTML = soundOn ? '♫ <span>SOUND ON</span>' : '♫ <span>SOUND OFF</span>'; };
const canvas = $("gameCanvas"), ctx = canvas.getContext("2d");
const W = 1000, H = 440, FLOOR = 400, TAU = Math.PI * 2;
let guns = [], bullets = [], particles = [], sparks = [], running = false, raf = 0, scores = [0,0], round = 1, last = 0, audio = null, onlineSlot = 0, roundOver = false, shake = 0, arenaTime = 0;
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const rand = (a,b) => a + Math.random() * (b-a);
const angleDiff = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));

function makeGun(x, dir, color, accent) {
  return {x,y:245,vx:0,vy:0,angle:dir===1?-.08:Math.PI+.08,av:0,dir,color,accent,hp:100,flash:0,cooldown:0,hit:0,trail:[],id:dir===1?0:1,grounded:false};
}
function resetRound() {
  $("roundNumber").textContent = String(round).padStart(2,"0");
  guns = [makeGun(205,1,"#ff713d","#ffc078"),makeGun(795,-1,"#53dce5","#b7fbff")];
  bullets = []; particles = []; sparks = []; shake = 0; roundOver = false;
  $("canvasHint").textContent = onlineSlot ? "YOUR GUN: AIM + FIRE  •  PLAYER " + onlineSlot : "A / L FIRE  •  Q/E AND J/K AIM";
}
function startGame(slot=0) {
  onlineSlot = slot; scores = [0,0]; round = 1;
  $("p1Score").textContent = "0"; $("p2Score").textContent = "0";
  resetRound(); running = true; last = performance.now();
  cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
}
window.startBeastGame = startGame;
function stopGame(){running=false;cancelAnimationFrame(raf);}
function beep(freq=180,duration=.07,type="square",volume=.04){
  if(!soundOn)return;
  try{
    audio=audio||(window.AudioContext||window.webkitAudioContext)&&new(window.AudioContext||window.webkitAudioContext)();
    if(!audio)return;
    if(audio.state==="suspended")audio.resume();
    const o=audio.createOscillator(),g=audio.createGain();
    o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);
    g.gain.setValueAtTime(volume,audio.currentTime);
    g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);
    o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration);
  }catch{}
}
function muzzle(g){return{x:g.x+Math.cos(g.angle)*58,y:g.y+Math.sin(g.angle)*58};}
function burst(x,y,color,count=12,power=4){
  for(let n=0;n<count;n++){
    const a=rand(0,TAU),s=rand(.6,power);
    particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rand(12,28),max:28,size:rand(2,5),color});
  }
}
function fire(i,remote=false){
  if(!running||roundOver)return;
  const g=guns[i];if(!g||g.hp<=0||g.cooldown>0)return;
  const m=muzzle(g),dir={x:Math.cos(g.angle),y:Math.sin(g.angle)};
  const speed=12.8;
  bullets.push({x:m.x,y:m.y,vx:dir.x*speed+g.vx*.12,vy:dir.y*speed+g.vy*.12,owner:i,life:105,bounces:1,r:4});
  // Recoil is applied at the muzzle, so an off-centre force also spins the gun.
  const impulse=8.4;
  g.vx-=dir.x*impulse;g.vy-=dir.y*impulse;
  const rx=dir.x*47, ry=dir.y*47, ix=-dir.x*impulse, iy=-dir.y*impulse;
  g.av+=(rx*iy-ry*ix)*.00072;
  g.av+=rand(-.035,.035);
  g.cooldown=11;g.flash=7;g.hit=0;shake=Math.max(shake,3.5);
  burst(m.x,m.y,g.accent,11,5.4);
  beep(105+i*28,.095,"sawtooth",.055);
  if(!remote)window.dispatchEvent(new CustomEvent("beast:fire",{detail:{playerSlot:i+1}}));
}
window.beastRemoteFire = slot => fire(slot-1,true);

function aim(g,delta){g.angle+=delta;g.av+=delta*.012;}
function key(e){
  const k=e.key.toLowerCase();
  if(["a","l"," ","q","e","j","k"].includes(k))e.preventDefault();
  if(!running)return;
  if(k===" "&&!onlineSlot){if(roundOver)round++;resetRound();return;}
  if(onlineSlot){
    const i=onlineSlot-1;
    if((i===0&&k==="a")||(i===1&&k==="l"))fire(i);
    if(i===0&&k==="q")aim(guns[i],-.075);
    if(i===0&&k==="e")aim(guns[i],.075);
    if(i===1&&k==="j")aim(guns[i],-.075);
    if(i===1&&k==="k")aim(guns[i],.075);
  }else{
    if(k==="a")fire(0);if(k==="l")fire(1);
    if(k==="q")aim(guns[0],-.075);if(k==="e")aim(guns[0],.075);
    if(k==="j")aim(guns[1],-.075);if(k==="k")aim(guns[1],.075);
  }
}
window.addEventListener("keydown",key);
$("fireLeft").addEventListener("pointerdown",e=>{e.preventDefault();if(!onlineSlot||onlineSlot===1)fire(0);});
$("fireRight").addEventListener("pointerdown",e=>{e.preventDefault();if(!onlineSlot||onlineSlot===2)fire(1);});

// Drag/tap in the arena to point the local gun toward the pointer.
let pointerDown=false;
function pointerAim(e){
  if(!running||roundOver)return;
  const rect=canvas.getBoundingClientRect(),sx=W/rect.width,sy=H/rect.height;
  const px=(e.clientX-rect.left)*sx,py=(e.clientY-rect.top)*sy;
  let i=onlineSlot?onlineSlot-1:(px<W/2?0:1),g=guns[i];
  if(!g)return;
  const target=Math.atan2(py-g.y,px-g.x);
  const delta=angleDiff(g.angle,target);
  g.angle+=clamp(delta,-.16,.16);
}
canvas.addEventListener("pointerdown",e=>{pointerDown=true;canvas.setPointerCapture?.(e.pointerId);pointerAim(e);});
canvas.addEventListener("pointermove",e=>{if(pointerDown)pointerAim(e);});
canvas.addEventListener("pointerup",()=>pointerDown=false);
canvas.addEventListener("pointercancel",()=>pointerDown=false);

function line(x1,y1,x2,y2,color,width=1){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
}
function roundedRect(x,y,w,h,r){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
}
function drawGun(g){
  ctx.save();ctx.translate(g.x,g.y);ctx.rotate(g.angle);
  ctx.shadowColor=g.color;ctx.shadowBlur=18;
  // Slide and barrel
  ctx.fillStyle="#111827";roundedRect(-38,-15,88,30,6);
  const grad=ctx.createLinearGradient(0,-16,0,14);grad.addColorStop(0,g.accent);grad.addColorStop(.48,g.color);grad.addColorStop(1,"#263347");
  ctx.fillStyle=grad;roundedRect(-34,-13,66,25,5);
  ctx.fillStyle="#d9e3ed";roundedRect(25,-9,42,18,3);
  ctx.fillStyle="#64748b";roundedRect(31,-6,33,12,2);
  ctx.fillStyle="#0b1220";roundedRect(42,-4,23,8,2);
  // Ejection port, slide grooves and sight
  ctx.shadowBlur=0;ctx.fillStyle="#202a3b";roundedRect(-8,-7,20,12,2);
  ctx.fillStyle="#f8fafc";ctx.globalAlpha=.72;ctx.fillRect(-27,-10,3,19);ctx.fillRect(-21,-10,2,19);ctx.globalAlpha=1;
  ctx.fillStyle=g.accent;roundedRect(5,-18,13,5,2);
  ctx.fillStyle="#0b1220";roundedRect(-29,-18,10,5,2);
  // Trigger guard and grip
  ctx.strokeStyle="#aab6c8";ctx.lineWidth=3;ctx.beginPath();ctx.arc(-4,14,12,0,Math.PI);ctx.stroke();
  ctx.fillStyle="#202b3b";ctx.beginPath();ctx.moveTo(-23,10);ctx.lineTo(5,10);ctx.lineTo(0,42);ctx.quadraticCurveTo(-4,49,-14,44);ctx.lineTo(-28,16);ctx.closePath();ctx.fill();
  ctx.fillStyle=g.color;ctx.globalAlpha=.8;ctx.beginPath();ctx.moveTo(-19,18);ctx.lineTo(-4,18);ctx.lineTo(-8,39);ctx.lineTo(-15,35);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
  // Muzzle flash
  if(g.flash>0){
    ctx.globalAlpha=Math.min(1,g.flash/5);ctx.fillStyle="#fff5b5";ctx.shadowColor="#ffb347";ctx.shadowBlur=25;
    ctx.beginPath();ctx.moveTo(65,-10);ctx.lineTo(91,0);ctx.lineTo(65,10);ctx.lineTo(72,0);ctx.closePath();ctx.fill();
    ctx.fillStyle="#ff8a35";ctx.beginPath();ctx.arc(67,0,7,0,TAU);ctx.fill();ctx.globalAlpha=1;
  }
  ctx.restore();
}
function draw(){
  ctx.save();
  if(shake>0)ctx.translate(rand(-shake,shake),rand(-shake,shake));
  ctx.clearRect(-20,-20,W+40,H+40);
  const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,"#101a2d");bg.addColorStop(.72,"#121c2b");bg.addColorStop(1,"#202c3b");
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  // Neon arena grid and distant lights
  ctx.strokeStyle="#dbeafe0a";ctx.lineWidth=1;
  for(let x=0;x<W;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,FLOOR);ctx.stroke();}
  for(let y=20;y<FLOOR;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
  const glow=ctx.createRadialGradient(W/2,270,20,W/2,270,430);glow.addColorStop(0,"#263c5540");glow.addColorStop(1,"#10182700");ctx.fillStyle=glow;ctx.fillRect(0,0,W,FLOOR);
  // Arena floor
  ctx.fillStyle="#1c293a";ctx.fillRect(0,FLOOR,W,H-FLOOR);
  ctx.fillStyle="#ff8755";ctx.fillRect(0,FLOOR,W,3);
  ctx.fillStyle="#ffffff12";for(let x=10;x<W;x+=54)ctx.fillRect(x,FLOOR+16,28,2);
  // Health bars
  ctx.fillStyle="#070d18";roundedRect(24,20,260,12,6);roundedRect(W-284,20,260,12,6);
  ctx.fillStyle="#ff713d";roundedRect(24,20,260*guns[0].hp/100,12,6);
  ctx.fillStyle="#53dce5";roundedRect(W-24-260*guns[1].hp/100,20,260*guns[1].hp/100,12,6);
  ctx.font="700 10px DM Sans";ctx.fillStyle="#ffad83";ctx.fillText("PLAYER 01",24,48);
  ctx.fillStyle="#a9f8fb";ctx.textAlign="right";ctx.fillText("PLAYER 02",W-24,48);ctx.textAlign="left";
  // subtle movement trails
  guns.forEach(g=>{g.trail.forEach((p,i)=>{ctx.globalAlpha=(i/g.trail.length)*.18;ctx.fillStyle=g.color;ctx.beginPath();ctx.arc(p.x,p.y,3+i*.3,0,TAU);ctx.fill();});ctx.globalAlpha=1;});
  bullets.forEach(b=>{
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx));
    ctx.shadowColor=b.owner?"#7cf5ff":"#ffd166";ctx.shadowBlur=16;ctx.fillStyle="#fff8d8";roundedRect(-8,-2,16,4,2);ctx.restore();
  });
  particles.forEach(p=>{ctx.globalAlpha=clamp(p.life/p.max,0,1);ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=8;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,TAU);ctx.fill();});
  ctx.globalAlpha=1;ctx.shadowBlur=0;
  guns.forEach(drawGun);
  if(roundOver){
    ctx.fillStyle="#07101dcc";ctx.fillRect(0,0,W,H);
    ctx.textAlign="center";ctx.fillStyle="#fff";ctx.font="900 48px Barlow Condensed";
    ctx.fillText(guns[0].hp<=0?"PLAYER 02 WINS":"PLAYER 01 WINS",W/2,H/2-8);
    ctx.fillStyle="#aebbd0";ctx.font="600 13px DM Sans";ctx.fillText("PRESS SPACE FOR NEXT ROUND",W/2,H/2+28);ctx.textAlign="left";
  }
  ctx.restore();
}
function damage(target,amount,bullet){
  target.hp=clamp(target.hp-amount,0,100);
  target.vx+=bullet.vx*.32;target.vy+=bullet.vy*.25-1.4;
  target.av+=rand(-.2,.2);target.hit=8;shake=8;
  burst(bullet.x,bullet.y,"#ffe08a",20,6);
  beep(68,.13,"triangle",.06);
  if(target.hp<=0&&!roundOver){
    roundOver=true;const winner=target.id===0?1:0;scores[winner]++;
    $("p1Score").textContent=scores[0];$("p2Score").textContent=scores[1];
    $("canvasHint").textContent=(winner===0?"PLAYER 1":"PLAYER 2")+" WINS — SPACE FOR NEXT ROUND";
  }
}
function update(dt){
  const step=Math.min(dt/16.667,2.2);arenaTime+=step;
  guns.forEach((g,i)=>{
    g.cooldown=Math.max(0,g.cooldown-step);g.flash=Math.max(0,g.flash-step);g.hit=Math.max(0,g.hit-step);
    if(g.hp<=0)return;
    // Air drag, gravity and angular damping
    g.vy+=.19*step;g.vx*=Math.pow(.997,step);g.vy*=Math.pow(.999,step);
    g.x+=g.vx*step;g.y+=g.vy*step;g.angle+=g.av*step;g.av*=Math.pow(.992,step);
    g.trail.push({x:g.x,y:g.y});if(g.trail.length>10)g.trail.shift();
    // Floor bounce gives the gun a lively, physical landing.
    if(g.y>FLOOR-22){g.y=FLOOR-22;if(g.vy>0){g.vy=-g.vy*.43;g.vx*=.91;g.av+=g.vx*.0015;}if(Math.abs(g.vy)<.55)g.vy=0;g.grounded=true;}else g.grounded=false;
    if(g.x<55){g.x=55;g.vx=Math.abs(g.vx)*.72;g.av+=.035;}
    if(g.x>W-55){g.x=W-55;g.vx=-Math.abs(g.vx)*.72;g.av-=.035;}
    if(g.y<62){g.y=62;g.vy=Math.abs(g.vy)*.65;}
  });
  bullets.forEach(b=>{
    b.x+=b.vx*step;b.y+=b.vy*step;b.vy+=.018*step;b.life-=step;
    if(b.y<60||b.y>FLOOR-4){b.vy*=-.86;b.bounces--;burst(b.x,b.y,"#b6c5d8",4,2);if(b.bounces<0)b.life=0;}
    if(b.x<8||b.x>W-8){b.vx*=-.9;b.bounces--;if(b.bounces<0)b.life=0;}
    const target=guns[1-b.owner];
    if(!roundOver&&target.hp>0&&Math.hypot(b.x-target.x,b.y-target.y)<34){damage(target,22,b);b.life=0;}
  });
  bullets=bullets.filter(b=>b.life>0);
  particles.forEach(p=>{p.x+=p.vx*step;p.y+=p.vy*step;p.vx*=.99;p.vy=p.vy*.99+.045*step;p.life-=step;});
  particles=particles.filter(p=>p.life>0);
  shake*=Math.pow(.82,step);
}
function loop(t){
  if(!running)return;
  const dt=t-last;last=t;
  if(!roundOver)update(dt);
  draw();raf=requestAnimationFrame(loop);
}
draw();