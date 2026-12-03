const $ = id => document.getElementById(id);
const playPanel = $("playPanel"), gameSection = $("gameSection"), roomBox = $("roomBox"), howSection = $("howSection");
$("playBtn").onclick = () => playPanel.scrollIntoView({behavior:"smooth"});
$("howBtn").onclick = () => { howSection.classList.toggle("hidden"); howSection.scrollIntoView({behavior:"smooth"}); };
$("privateBtn").onclick = () => { roomBox.classList.toggle("hidden"); if (!roomBox.classList.contains("hidden")) roomBox.scrollIntoView({behavior:"smooth",block:"center"}); };
const botButton = $("botBtn");
if (botButton) {
  botButton.addEventListener("click", () => {
    const difficulty = $("botDifficulty")?.value || "medium";
    playPanel.classList.add("hidden");
    gameSection.classList.remove("hidden");
    $("gameModeLabel").textContent = "SOLO AI CHALLENGE — " + difficulty.toUpperCase();
    $("gameNote").textContent = "Difficulty: " + difficulty.toUpperCase() + ". Press START FIGHT when you are ready.";
    $("preFight").classList.remove("hidden");
    $("botReadyText").textContent = "Difficulty set to " + difficulty.toUpperCase() + ". Your match has not started yet.";
    $("restartMatchBtn").classList.add("hidden");
    startBotGame(difficulty, true);
    gameSection.scrollIntoView({behavior:"smooth", block:"start"});
  });
}
$("quickBtn").onclick = () => {
  playPanel.classList.add("hidden"); gameSection.classList.remove("hidden");
  $("gameModeLabel").textContent = "RECOIL PHYSICS PRACTICE";
  $("gameNote").textContent = "One-button duel: press SPACE to fire. Guns automatically aim at each other; recoil launches them through a much larger arena.";
  $("preFight").classList.add("hidden"); $("restartMatchBtn").classList.add("hidden"); startGame(0); gameSection.scrollIntoView({behavior:"smooth"});
};
$("backBtn").onclick = () => { stopGame(); $("preFight").classList.add("hidden"); $("restartMatchBtn").classList.add("hidden"); window.beastRoomLeave?.(); gameSection.classList.add("hidden"); playPanel.classList.remove("hidden"); playPanel.scrollIntoView({behavior:"smooth"}); };

let soundOn = true;
$("soundToggle").onclick = () => { soundOn = !soundOn; $("soundToggle").innerHTML = soundOn ? '♫ <span>SOUND ON</span>' : '♫ <span>SOUND OFF</span>'; };
const fullscreenBtn = $("fullscreenBtn");
if(fullscreenBtn){
  const syncFullscreenButton = () => {
    const active = document.fullscreenElement === gameSection;
    fullscreenBtn.textContent = active ? "⛶ EXIT FULLSCREEN" : "⛶ ENTER FULLSCREEN";
    fullscreenBtn.setAttribute("aria-pressed", String(active));
  };
  fullscreenBtn.addEventListener("click", async () => {
    try {
      if(document.fullscreenElement){
        await document.exitFullscreen();
      } else if(gameSection.requestFullscreen){
        await gameSection.requestFullscreen();
      } else {
        $("canvasHint").textContent = "FULLSCREEN IS NOT SUPPORTED BY THIS BROWSER";
      }
    } catch(error) {
      console.error("BEAST ARENA fullscreen error:", error);
      $("canvasHint").textContent = "FULLSCREEN BLOCKED — TRY YOUR BROWSER MENU";
    }
    syncFullscreenButton();
  });
  document.addEventListener("fullscreenchange", syncFullscreenButton);
  syncFullscreenButton();
}

const canvas = $("gameCanvas"), ctx = canvas.getContext("2d");
const W = 1800, H = 1000, FLOOR = 900, TAU = Math.PI * 2;
let guns = [], bullets = [], particles = [], sparks = [], running = false, raf = 0, scores = [0,0], round = 1, last = 0, audio = null, onlineSlot = 0, roundOver = false, shake = 0, arenaTime = 0, roundWinnerSlot = 0, botMode = false, botDifficulty = "medium", botShotTimer = 0;
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const rand = (a,b) => a + Math.random() * (b-a);
const angleDiff = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
const GUN_SKINS = {
  classic:{name:"CLASSIC FLAME",body:"#ff713d",accent:"#ffc078",metal:"#d9e3ed"},
  ice:{name:"ARCTIC ICE",body:"#49c8ee",accent:"#c6f7ff",metal:"#e4fbff"},
  toxic:{name:"TOXIC GREEN",body:"#65d64b",accent:"#d6ff72",metal:"#c5f5b8"},
  royal:{name:"ROYAL PURPLE",body:"#9b72f2",accent:"#e0c5ff",metal:"#ded2ff"},
  gold:{name:"24K GOLD",body:"#d69b22",accent:"#fff0a6",metal:"#fff0c2"},
  stealth:{name:"STEALTH BLACK",body:"#414b5d",accent:"#aeb9c9",metal:"#c5d0dc"}
};
let selectedSkin = "classic";
try { selectedSkin = localStorage.getItem("beast-gun-skin") || "classic"; } catch {}
if (!GUN_SKINS[selectedSkin]) selectedSkin = "classic";
function applySkinToGun(playerSlot, skinId) {
  const skin = GUN_SKINS[skinId]; const gun = guns[playerSlot-1];
  if (!skin || !gun) return;
  gun.color = skin.body; gun.accent = skin.accent; gun.metal = skin.metal; gun.skinId = skinId;
}
window.beastApplySkin = applySkinToGun;
function setupSkinPicker() {
  const select = $("skinSelect"), preview = $("skinPreview"), equip = $("equipSkinBtn");
  if (!select || !preview || !equip) return;
  select.value = selectedSkin;
  const paintPreview = () => { const skin=GUN_SKINS[select.value]||GUN_SKINS.classic; preview.style.background="linear-gradient(135deg,"+skin.accent+","+skin.body+")"; preview.style.boxShadow="0 0 15px "+skin.body+"88"; };
  select.addEventListener("change",paintPreview); paintPreview();
  equip.addEventListener("click",()=>{
    selectedSkin=select.value;
    try { localStorage.setItem("beast-gun-skin",selectedSkin); } catch {}
    if (guns.length) applySkinToGun(onlineSlot || 1,selectedSkin);
    if (botMode && guns.length) applySkinToGun(onlineSlot || 1,selectedSkin);
    window.dispatchEvent(new CustomEvent("beast:skin",{detail:{skinId:selectedSkin,playerSlot:onlineSlot || 1}}));
    equip.textContent="EQUIPPED ✓"; setTimeout(()=>equip.textContent="EQUIP SKIN",1100);
  });
}
setupSkinPicker();

function makeGun(x, dir, color, accent) {
  return {x,y:560,vx:0,vy:0,slide:0,angle:dir===1?-.08:Math.PI+.08,av:0,dir,color,accent,hp:1,flash:0,cooldown:0,hit:0,trail:[],id:dir===1?0:1,grounded:false};
}
function resetRound() {
  $("roundNumber").textContent = String(round).padStart(2,"0");
  guns = [makeGun(360,1,"#ff713d","#ffc078"),makeGun(1440,-1,"#53dce5","#b7fbff")];
  applySkinToGun(1,selectedSkin);
  bullets = []; particles = []; sparks = []; shake = 0; roundOver = false; roundWinnerSlot = 0;
  $("canvasHint").textContent = onlineSlot ? "PRESS SPACE TO FIRE • PLAYER " + onlineSlot : "ONE BUTTON DUEL • PRESS SPACE TO FIRE";
}
function startGame(slot=0) {
  botMode = false; botShotTimer = 0;
  const p2Label=document.querySelector(".game-hud .right small"); if(p2Label)p2Label.textContent="PLAYER 02";
  onlineSlot = slot; scores = [0,0]; round = 1;
  $("p1Score").textContent = "0"; $("p2Score").textContent = "0";
  resetRound(); running = true; last = performance.now();
  cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
}
window.startBeastGame = startGame;
const botConfig={easy:{interval:118,spread:.32,tracking:.025},medium:{interval:78,spread:.16,tracking:.05},hard:{interval:27,spread:.012,tracking:.12}};
function startBotGame(difficulty="medium", waitingForStart=false) {
  botMode=true;botDifficulty=difficulty;botShotTimer=55;onlineSlot=0;
  const p2Label=document.querySelector(".game-hud .right small");if(p2Label)p2Label.textContent="AI BOT";
  scores=[0,0];round=1;$("p1Score").textContent="0";$("p2Score").textContent="0";
  resetRound();$("canvasHint").textContent=waitingForStart?"READY WHEN YOU ARE":"YOU: SPACE / FIRE BUTTON • BOT IS THINKING";
  running=!waitingForStart;last=performance.now();cancelAnimationFrame(raf);if(running)raf=requestAnimationFrame(loop);
}
window.startBotGame=startBotGame;

function stopGame(){running=false;cancelAnimationFrame(raf);}
function restartMatch(){
  if(botMode){startBotGame(botDifficulty,false);return;}
  if(onlineSlot){window.dispatchEvent(new CustomEvent("beast:restart"));return;}
  startGame(0);
}
window.beastRemoteRestart=()=>{if(onlineSlot)startGame(onlineSlot);};
const beginFightBtn=$("beginFightBtn");
if(beginFightBtn)beginFightBtn.addEventListener("click",()=>{
  $("preFight").classList.add("hidden");
  startBotGame(botDifficulty,false);
});
const restartMatchBtn=$("restartMatchBtn");
if(restartMatchBtn)restartMatchBtn.addEventListener("click",restartMatch);
function beep(freq=180,duration=.07,type="square",volume=.04){
  if(!soundOn)return;
  try{
    audio=audio||((window.AudioContext||window.webkitAudioContext)&&new(window.AudioContext||window.webkitAudioContext)());
    if(!audio)return;
    if(audio.state==="suspended")audio.resume();
    const now=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();
    o.type=type;o.frequency.setValueAtTime(freq,now);
    o.frequency.exponentialRampToValueAtTime(Math.max(35,freq*.38),now+duration);
    g.gain.setValueAtTime(volume,now);g.gain.exponentialRampToValueAtTime(.001,now+duration);
    o.connect(g);g.connect(audio.destination);o.start(now);o.stop(now+duration);
    // Short synthesized noise transient gives the shot a punchy mechanical crack.
    if(freq<150){
      const length=Math.floor(audio.sampleRate*.075),buffer=audio.createBuffer(1,length,audio.sampleRate),data=buffer.getChannelData(0);
      for(let n=0;n<length;n++)data[n]=(Math.random()*2-1)*Math.pow(1-n/length,2);
      const noise=audio.createBufferSource(),filter=audio.createBiquadFilter(),ng=audio.createGain();
      noise.buffer=buffer;filter.type="lowpass";filter.frequency.value=2400;
      ng.gain.setValueAtTime(volume*.72,now);ng.gain.exponentialRampToValueAtTime(.001,now+.075);
      noise.connect(filter);filter.connect(ng);ng.connect(audio.destination);noise.start(now);
    }
  }catch{}
}
function muzzle(g){return{x:g.x+Math.cos(g.angle)*40,y:g.y+Math.sin(g.angle)*40};}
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
  bullets.push({x:m.x,y:m.y,vx:dir.x*speed+g.vx*.12,vy:dir.y*speed+g.vy*.12,owner:i,life:105,bounces:1,r:9});
  // Recoil is applied at the muzzle, so an off-centre force also spins the gun.
  const impulse=8.4;
  g.vx-=dir.x*impulse;g.vy-=dir.y*impulse;
  g.vy-=6.8; // deliberate upward lift: recoil sends the pistol airborne
  g.av+=dir.x*.17+rand(-.055,.055);
  g.cooldown=11;g.flash=9;g.slide=8;g.hit=0;shake=Math.max(shake,4.5);
  burst(m.x,m.y,g.accent,11,5.4);
  beep(105+i*28,.095,"sawtooth",.055);
  if(!remote)window.dispatchEvent(new CustomEvent("beast:fire",{detail:{playerSlot:i+1}}));
}
window.beastRemoteFire = slot => fire(slot-1,true);

let practiceNextGun = 0;
function performFire(){
  if(!running)return;
  if(roundOver)return;
  if(onlineSlot){fire(onlineSlot-1);return;}
  if(botMode){fire(0);return;}
  // One-button local duel: each press fires the next pistol.
  fire(practiceNextGun);
  practiceNextGun=1-practiceNextGun;
}
function key(e){
  if(e.code!=="Space"||!running||e.repeat)return;
  e.preventDefault();
  performFire();
}
const mobileFireButton=$("mobileFireBtn");
if(mobileFireButton){
  mobileFireButton.addEventListener("pointerdown",e=>{
    e.preventDefault();
    if(mobileFireButton.setPointerCapture) mobileFireButton.setPointerCapture(e.pointerId);
    performFire();
  });
  mobileFireButton.addEventListener("contextmenu",e=>e.preventDefault());
}
window.addEventListener("keydown",key);
function line(x1,y1,x2,y2,color,width=1){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
}
function roundedRect(x,y,w,h,r){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
}
function drawGun(g){
  ctx.save();ctx.translate(g.x,g.y);ctx.rotate(g.angle);ctx.scale(1.02,1.02);
  ctx.shadowColor=g.color;ctx.shadowBlur=18;
  // Slide and barrel
  ctx.fillStyle="#111827";roundedRect(-38,-15,88,30,6);
  const grad=ctx.createLinearGradient(0,-16,0,14);grad.addColorStop(0,g.accent);grad.addColorStop(.48,g.color);grad.addColorStop(1,"#263347");
  ctx.fillStyle=grad;roundedRect(-34-g.slide*1.15,-13,66,25,5);
  ctx.fillStyle=g.metal||"#d9e3ed";roundedRect(25-g.slide*1.15,-9,42,18,3);
  ctx.fillStyle="#64748b";roundedRect(31-g.slide*1.15,-6,33,12,2);
  ctx.fillStyle="#0b1220";roundedRect(42-g.slide*1.15,-4,23,8,2);
  // Ejection port, slide grooves and sight
  ctx.shadowBlur=0;ctx.fillStyle="#202a3b";roundedRect(-8-g.slide*1.15,-7,20,12,2);
  ctx.fillStyle="#f8fafc";ctx.globalAlpha=.72;ctx.fillRect(-27-g.slide*1.15,-10,3,19);ctx.fillRect(-21-g.slide*1.15,-10,2,19);ctx.globalAlpha=1;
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
  ctx.font="700 10px DM Sans";ctx.fillStyle="#ffad83";ctx.fillText("PLAYER 01",24,48);
  ctx.fillStyle="#a9f8fb";ctx.textAlign="right";ctx.fillText("PLAYER 02",W-24,48);ctx.textAlign="left";
  // subtle movement trails
  guns.forEach(g=>{g.trail.forEach((p,i)=>{ctx.globalAlpha=(i/g.trail.length)*.18;ctx.fillStyle=g.color;ctx.beginPath();ctx.arc(p.x,p.y,3+i*.3,0,TAU);ctx.fill();});ctx.globalAlpha=1;});
  bullets.forEach(b=>{
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx));
    ctx.shadowColor=b.owner?"#7cf5ff":"#ffd166";ctx.shadowBlur=16;ctx.fillStyle="#fff8d8";roundedRect(-20,-7,40,14,6);ctx.restore();
  });
  particles.forEach(p=>{ctx.globalAlpha=clamp(p.life/p.max,0,1);ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=8;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,TAU);ctx.fill();});
  ctx.globalAlpha=1;ctx.shadowBlur=0;
  guns.forEach(drawGun);
  if(roundOver){
    ctx.fillStyle="#07101dcc";ctx.fillRect(0,0,W,H);
    ctx.textAlign="center";ctx.fillStyle="#fff";ctx.font="900 48px Barlow Condensed";
    ctx.fillText(botMode?(guns[0].hp<=0?"BOT WINS":"YOU WIN"):(guns[0].hp<=0?"PLAYER 02 WINS":"PLAYER 01 WINS"),W/2,H/2-8);
    ctx.fillStyle="#aebbd0";ctx.font="600 13px DM Sans";ctx.fillText("PRESS SPACE FOR NEXT ROUND",W/2,H/2+28);ctx.textAlign="left";
  }
  ctx.restore();
}
function finishRound(winnerSlot, broadcast=false){
  if(roundOver)return;
  const loserSlot=winnerSlot===1?2:1;
  if(guns[loserSlot-1])guns[loserSlot-1].hp=0;
  roundOver=true;
  roundWinnerSlot=winnerSlot;
  $("restartMatchBtn").classList.remove("hidden");
  scores[winnerSlot-1]++;
  $("p1Score").textContent=scores[0];
  $("p2Score").textContent=scores[1];
  $("canvasHint").textContent=(botMode?(winnerSlot===1?"YOU WIN":"BOT WINS"):"PLAYER "+winnerSlot+" WINS")+" — PRESS SPACE";
  if(broadcast && onlineSlot){
    window.dispatchEvent(new CustomEvent("beast:win",{detail:{winnerSlot}}));
  }
}
// The room broadcast is authoritative because each browser simulates physics separately.
window.beastRemoteWin = winnerSlot => {
  if (winnerSlot !== 1 && winnerSlot !== 2) return;
  if (!roundOver) {
    finishRound(winnerSlot, false);
    return;
  }
  if (roundWinnerSlot === winnerSlot) return;
  if (roundWinnerSlot === 1 || roundWinnerSlot === 2) {
    scores[roundWinnerSlot - 1] = Math.max(0, scores[roundWinnerSlot - 1] - 1);
  }
  scores[winnerSlot - 1]++;
  roundWinnerSlot = winnerSlot;
  roundOver = true;
  $("restartMatchBtn").classList.remove("hidden");
  guns[0].hp = winnerSlot === 2 ? 0 : 1;
  guns[1].hp = winnerSlot === 1 ? 0 : 1;
  $("p1Score").textContent = scores[0];
  $("p2Score").textContent = scores[1];
  $("canvasHint").textContent = "PLAYER " + winnerSlot + " WINS";
  draw();
};
function damage(target,amount,bullet){
  target.hp=0; // One clean bullet hit eliminates the gun.
  target.vx+=bullet.vx*.32;target.vy+=bullet.vy*.25-1.4;
  target.av+=rand(-.2,.2);target.hit=8;shake=8;
  burst(bullet.x,bullet.y,"#ffe08a",20,6);
  beep(68,.13,"triangle",.06);
  if(target.hp<=0&&!roundOver){
    const winnerSlot=target.id===0?2:1;
    finishRound(winnerSlot,true);
  }
}
function update(dt){
  const step=Math.min(dt/16.667,2.2);arenaTime+=step;
  guns.forEach((g,i)=>{
    g.cooldown=Math.max(0,g.cooldown-step);g.flash=Math.max(0,g.flash-step);g.slide=Math.max(0,g.slide-step*1.5);g.hit=Math.max(0,g.hit-step);
    if(g.hp<=0)return;
    // Both pistols automatically track one another: Space is the only gameplay key.
    const rival=guns[1-i];
    if(rival&&rival.hp>0){const desired=Math.atan2(rival.y-g.y,rival.x-g.x);const tracking=botMode&&i===1?botConfig[botDifficulty].tracking:.045;g.angle+=angleDiff(g.angle,desired)*Math.min(.12,tracking*step);}
    // Air drag, gravity and angular damping
    g.vy+=.19*step;g.vx*=Math.pow(.997,step);g.vy*=Math.pow(.999,step);
    g.x+=g.vx*step;g.y+=g.vy*step;g.angle+=g.av*step;g.av*=Math.pow(.992,step);
    g.trail.push({x:g.x,y:g.y});if(g.trail.length>10)g.trail.shift();
    // Floor bounce gives the gun a lively, physical landing.
    if(g.y>FLOOR-34){g.y=FLOOR-34;if(g.vy>0){g.vy=-g.vy*.43;g.vx*=.91;g.av+=g.vx*.0015;}if(Math.abs(g.vy)<.55)g.vy=0;g.grounded=true;}else g.grounded=false;
    if(g.x<100){g.x=100;g.vx=Math.abs(g.vx)*.72;g.av+=.035;}
    if(g.x>W-100){g.x=W-100;g.vx=-Math.abs(g.vx)*.72;g.av-=.035;}
    if(g.y<100){g.y=100;g.vy=Math.abs(g.vy)*.65;}
  });
  if(botMode&&!roundOver&&guns[1]?.hp>0){
    botShotTimer-=step;
    if(botShotTimer<=0){
      const cfg=botConfig[botDifficulty],bot=guns[1],target=guns[0];
      if(bot&&target&&bot.hp>0){
        const aim=Math.atan2(target.y-bot.y,target.x-bot.x);
        bot.angle=aim+rand(-cfg.spread,cfg.spread);
        fire(1,true);
      }
      botShotTimer=cfg.interval+rand(-cfg.interval*.12,cfg.interval*.12);
    }
  }
  bullets.forEach(b=>{
    b.x+=b.vx*step;b.y+=b.vy*step;b.vy+=.018*step;b.life-=step;
    if(b.y<60||b.y>FLOOR-4){b.vy*=-.86;b.bounces--;burst(b.x,b.y,"#b6c5d8",4,2);if(b.bounces<0)b.life=0;}
    if(b.x<8||b.x>W-8){b.vx*=-.9;b.bounces--;if(b.bounces<0)b.life=0;}
    const target=guns[1-b.owner];
    if(!roundOver&&target.hp>0&&Math.hypot(b.x-target.x,b.y-target.y)<38){damage(target,22,b);b.life=0;}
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