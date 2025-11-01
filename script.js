// ===== Settings & Constants =====
const GROUND_Y = 200;
const GRAVITY = 1800;
const JUMP_V = 640;
const DUCK_SCALE = 0.65;       // crouch height %
const SPEED0 = 360;
const SPEED_MAX = 880;
const SPEED_RAMP = 38;
const GAP_MIN = 420;
const GAP_RAND = 300;

const DAY_NIGHT_PERIOD = 30;   // seconds per phase
const CLOUD_SPEED = 40;        // px/s (parallax)
const DUST_SPEED  = 120;       // px/s

// ===== DOM =====
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const highEl  = document.getElementById('high');
const spdEl   = document.getElementById('speed');
const phasePill = document.getElementById('phasePill');

const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
function fitCanvas(){
  const r = canvas.getBoundingClientRect();
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ===== State =====
const state = {
  running: false, paused: false, over: false,
  last: 0, speed: SPEED0, score: 0, spawnX: 0,
  high: Number(localStorage.getItem('rabbit_highscore') || 0),
  tPhase: 0, isNight: false, // day/night
  showBadge: '', badgeTimer: 0
};
highEl.textContent = state.high;

// Player
const playerBase = { x: 40, y: GROUND_Y - 38, w: 42, h: 38 };
const player = { ...playerBase, vy: 0, onGround: true, duck: false, blink: 0 };

// Entities
const bushes = [];  // ground obstacles
const birds  = [];  // aerial obstacles at varying heights
const clouds = [];
const dust   = [];

// ===== Audio (WebAudio beeps) =====
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let actx;
function beep(freq=440, dur=0.08, type='sine', vol=0.2){
  try {
    if(!actx) actx = new AudioCtx();
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.value = vol;
    o.connect(g); g.connect(actx.destination);
    o.start();
    o.stop(actx.currentTime + dur);
  } catch {}
}
const sfx = {
  jump(){ beep(740, 0.06, 'square', .15); },
  over(){ beep(160, 0.25, 'sawtooth', .18); },
  tick(){ beep(520, 0.04, 'triangle', .12); }
};

// ===== Helpers =====
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
function rnd(a,b){ return a + Math.random()*(b-a); }
function rectsOverlap(a,b){ return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

// ===== Obstacles & Scenery =====
function makeBush(x){
  const w = 26 + Math.floor(Math.random()*18);
  const h = 22 + Math.floor(Math.random()*22);
  return { type:'bush', x, y: GROUND_Y - h, w, h };
}
function makeBird(x){
  const heights = [GROUND_Y-70, GROUND_Y-110, GROUND_Y-150];
  const y = heights[Math.floor(Math.random()*heights.length)];
  const w = 34, h = 24;
  const flap = Math.random()*Math.PI*2;
  return { type:'bird', x, y, w, h, flap };
}
function makeCloud(x){
  const y = rnd(30, 100);
  const s = rnd(0.6, 1.3);
  return { x, y, s };
}
function makeDust(x){
  const y = rnd(GROUND_Y-4, GROUND_Y-1);
  const r = rnd(1, 2.5);
  return { x, y, r };
}

// Seed scenery
for(let i=0;i<6;i++) clouds.push(makeCloud(rnd(0, canvas.width/dpr) ));
for(let i=0;i<14;i++) dust.push(makeDust(rnd(0, canvas.width/dpr) ));

// ===== Controls =====
function startGame(){
  if (state.running && !state.over) return;
  Object.assign(state, { running:true, paused:false, over:false,
    last: performance.now(), speed: SPEED0, score:0, spawnX:0, badgeTimer:0, showBadge:'' });
  bushes.length = 0; birds.length = 0;
  Object.assign(player, { ...playerBase, vy:0, onGround:true, duck:false });
  loop(state.last); render();
}
function pauseGame(){
  if (!state.running || state.over) return;
  state.paused = !state.paused;
  if (!state.paused){ state.last = performance.now(); loop(state.last); }
  else render();
}
function resetGame(){ state.over = true; startGame(); }
function toggleTheme(){
  state.isNight = !state.isNight;
  document.body.classList.toggle('night', state.isNight);
  phasePill.textContent = state.isNight ? 'Night' : 'Day';
}
function jump(){
  if (!state.running) startGame();
  if (state.over) return;
  if (player.onGround && !player.duck){
    player.vy = -JUMP_V; player.onGround = false;
    sfx.jump();
  }
}
function setDuck(down){
  if (state.over) return;
  if (down && player.onGround){
    if (!player.duck){
      player.duck = true;
      player.y = GROUND_Y - Math.floor(playerBase.h * DUCK_SCALE);
    }
  } else {
    if (player.duck){
      player.duck = false;
      player.y = GROUND_Y - playerBase.h;
    }
  }
}

// Keyboard & touch
window.addEventListener('keydown', e=>{
  if (e.code==='Space' || e.code==='ArrowUp'){ e.preventDefault(); jump(); }
  if (e.code==='ArrowDown'){ e.preventDefault(); setDuck(true); }
  if (e.code==='KeyP'){ e.preventDefault(); pauseGame(); }
  if (e.code==='KeyR'){ e.preventDefault(); resetGame(); }
});
window.addEventListener('keyup', e=>{
  if (e.code==='ArrowDown'){ e.preventDefault(); setDuck(false); }
});
canvas.addEventListener('pointerdown', jump);
document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('pauseBtn').addEventListener('click', pauseGame);
document.getElementById('resetBtn').addEventListener('click', resetGame);
document.getElementById('themeBtn').addEventListener('click', toggleTheme);

// ===== Loop =====
function loop(now){
  if (!state.running || state.paused || state.over) return;
  const dt = (now - state.last) / 1000;
  state.last = now;

  update(dt);
  render();

  requestAnimationFrame(loop);
}

function update(dt){
  // day/night phase
  state.tPhase += dt;
  if (state.tPhase >= DAY_NIGHT_PERIOD){
    state.tPhase -= DAY_NIGHT_PERIOD;
    toggleTheme();
  }

  // speed ramp
  state.speed = clamp(state.speed + SPEED_RAMP*dt, SPEED0, SPEED_MAX);
  spdEl.textContent = (state.speed / SPEED0).toFixed(1) + 'x';

  // physics
  player.vy += GRAVITY * dt;
  player.y  += player.vy * dt;

  const pH = player.duck ? Math.floor(playerBase.h * DUCK_SCALE) : playerBase.h;
  if (player.y >= GROUND_Y - pH){
    player.y = GROUND_Y - pH;
    player.vy = 0;
    player.onGround = true;
  }

  // spawn obstacles
  state.spawnX -= state.speed * dt;
  if (state.spawnX <= 0){
    const gap = GAP_MIN + Math.random()*GAP_RAND;
    const lastX = Math.max(
      bushes.length ? bushes[bushes.length-1].x : 0,
      birds.length  ? birds[birds.length-1].x  : 0,
      canvas.width/dpr + 60
    );
    if (Math.random() < 0.65) bushes.push(makeBush(lastX + gap));
    else birds.push(makeBird(lastX + gap));
    state.spawnX = gap;
  }

  // move obstacles & cleanup
  for (const o of bushes) o.x -= state.speed * dt;
  for (const b of birds)  b.x -= state.speed * dt;
  while (bushes.length && bushes[0].x + bushes[0].w < -20) bushes.shift();
  while (birds.length  && birds[0].x  + birds[0].w  < -20) birds.shift();

  // clouds & dust (parallax)
  const w = canvas.width / dpr;
  for (const c of clouds){ c.x -= (CLOUD_SPEED * c.s) * dt; if (c.x < -80) Object.assign(c, makeCloud(w + 40)); }
  for (const d of dust){   d.x -= (DUST_SPEED) * dt;       if (d.x < -5)  Object.assign(d, makeDust(w + 10)); }

  // collisions
  const pRect = {
    x: player.x,
    y: player.y,
    w: playerBase.w,
    h: pH
  };
  for (const o of bushes){ if (rectsOverlap(pRect, o)) return gameOver(); }
  for (const b of birds){  // shrink bird hitbox a bit
    const hb = { x: b.x+4, y: b.y+4, w: b.w-8, h: b.h-8 };
    if (rectsOverlap(pRect, hb)) return gameOver();
  }

  // score + milestones
  state.score += state.speed * dt * 0.1;
  const is = Math.floor(state.score);
  scoreEl.textContent = is;
  if ([100,250,500].includes(is)){
    showBadge(is >= 500 ? 'Platinum 🏆' : is >= 250 ? 'Gold 🥇' : 'Silver 🥈');
    sfx.tick();
  }

  // badge timer
  if (state.badgeTimer > 0){
    state.badgeTimer -= dt;
    if (state.badgeTimer <= 0){ state.badgeTimer = 0; state.showBadge = ''; }
  }

  // subtle blink counter (for eye)
  player.blink += 1;
}

function gameOver(){
  state.over = true; state.running = false;
  const s = Math.floor(state.score);
  if (s > state.high){
    state.high = s; localStorage.setItem('rabbit_highscore', String(s));
    highEl.textContent = s;
  }
  sfx.over();
  render();
}

// ===== Drawing =====
function drawBackground(){
  const w = canvas.width / dpr, h = canvas.height / dpr;
  ctx.clearRect(0,0,w,h);

  // sky is the page background; draw clouds
  for (const c of clouds) drawCloud(c);

  // ground
  ctx.strokeStyle = getCSS('--ground-line');
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, GROUND_Y + .5); ctx.lineTo(w, GROUND_Y + .5); ctx.stroke();

  // dashed accent
  ctx.setLineDash([8,8]);
  ctx.strokeStyle = getCSS('--ground-dash');
  ctx.beginPath(); ctx.moveTo(0, GROUND_Y - 6); ctx.lineTo(w, GROUND_Y - 6); ctx.stroke();
  ctx.setLineDash([]);

  // dust
  ctx.fillStyle = state.isNight ? 'rgba(200,210,255,.25)' : 'rgba(0,0,0,.1)';
  for (const d of dust){ ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI*2); ctx.fill(); }
}
function drawCloud(c){
  ctx.fillStyle = getCSS('--cloud');
  const x=c.x, y=c.y, s=c.s;
  ctx.beginPath(); ctx.arc(x, y, 10*s, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(x+12*s, y+2*s, 12*s, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(x-12*s, y+3*s, 8*s, 0, Math.PI*2); ctx.fill();
}

function drawRabbit(){
  const x=player.x, y=player.y;
  const w=playerBase.w, h=player.duck ? Math.floor(playerBase.h * DUCK_SCALE) : playerBase.h;

  // body
  ctx.fillStyle = '#e9e9ee';
  roundRect(ctx, x, y+6, w, h-6, 8); ctx.fill();

  // head position (forward a bit when ducking)
  const hx = x + w - (player.duck ? 6 : 10);
  const hy = y + (player.duck ? 10 : 14);
  const hr = player.duck ? 10 : 12;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI*2); ctx.fill();

  // ears (folded when ducking)
  if (!player.duck) {
    roundRect(ctx, x+w-20, y-12, 10, 22, 5); ctx.fill();
    roundRect(ctx, x+w-6,  y-14,  8, 24, 5); ctx.fill();
    ctx.fillStyle='#f3c6cf';
    roundRect(ctx, x+w-18, y-9,  6, 16, 3); ctx.fill();
    roundRect(ctx, x+w-4,  y-11, 4, 18, 3); ctx.fill();
  } else {
    // folded ears
    ctx.fillStyle = '#e9e9ee';
    roundRect(ctx, x+w-18, y+2, 16, 8, 4); ctx.fill();
  }

  // eye (blink)
  const blinkOn = (Math.floor(player.blink / 120) % 12) === 0;
  if (!blinkOn){
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(hx-6, hy-2, 2, 0, Math.PI*2); ctx.fill();
  }

  // nose & tail & feet
  ctx.fillStyle='#e88'; ctx.beginPath(); ctx.arc(hx+2, hy+4, 2, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(x+6, y+h-10, 5, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle='#cfd1d7'; ctx.fillRect(x+8, y+h-4, 12, 3); ctx.fillRect(x+24, y+h-4, 10, 3);
}

function drawBush(o){
  ctx.fillStyle = state.isNight ? '#2a6a2a' : '#2b8a3e';
  roundRect(ctx, o.x, o.y, o.w, o.h, 6); ctx.fill();
  ctx.beginPath(); ctx.arc(o.x + o.w*0.3, o.y + 6, 6, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(o.x + o.w*0.7, o.y + 8, 7, 0, Math.PI*2); ctx.fill();
}
function drawBird(b){
  // simple flapping wings
  const t = performance.now()/200 + b.flap;
  const wing = Math.sin(t) * 4;
  ctx.fillStyle = state.isNight ? '#e9ecff' : '#222';
  const x=b.x, y=b.y, w=b.w, h=b.h;
  // body
  roundRect(ctx, x, y+6, w, h-12, 6); ctx.fill();
  // head
  ctx.beginPath(); ctx.arc(x+w-8, y+10, 6, 0, Math.PI*2); ctx.fill();
  // wings
  ctx.save(); ctx.translate(x + w*0.3, y + h*0.4);
  ctx.rotate(wing*0.05);
  roundRect(ctx, -12, -4, 24, 8, 4); ctx.fill();
  ctx.restore();
}

function roundRect(c,x,y,w,h,r){
  const rr = Math.min(r, w/2, h/2);
  c.beginPath(); c.moveTo(x+rr,y);
  c.arcTo(x+w,y, x+w,y+h, rr);
  c.arcTo(x+w,y+h, x,y+h, rr);
  c.arcTo(x,y+h, x,y, rr);
  c.arcTo(x,y, x+w,y, rr);
  c.closePath();
}

function renderOverlay(msg){
  const w = canvas.width / dpr;
  ctx.fillStyle = state.isNight ? '#e9ecff' : '#444';
  ctx.font = 'bold 18px system-ui, sans-serif';
  const m = ctx.measureText(msg);
  ctx.fillText(msg, (w - m.width)/2, 80);
}

function showBadge(text){
  state.showBadge = text;
  state.badgeTimer = 1.6; // seconds
}

function drawBadge(){
  if (!state.showBadge) return;
  // subtle animated scale
  const t = Math.max(0, Math.min(1, state.badgeTimer / 1.6));
  const scale = 1 + (1-t)*0.1;
  ctx.save();
  const w = canvas.width/dpr;
  ctx.translate(w/2, 60);
  ctx.scale(scale, scale);
  ctx.fillStyle = state.isNight ? 'rgba(200,210,255,.18)' : 'rgba(0,0,0,.6)';
  const text = state.showBadge;
  ctx.font = 'bold 16px system-ui, sans-serif';
  const m = ctx.measureText(text);
  const padX = 14, padY = 8, bw = m.width + padX*2, bh = 30;
  // rounded rect bg
  roundRect(ctx, -bw/2, -bh/2, bw, bh, 999); ctx.fill();
  // text
  ctx.fillStyle = state.isNight ? '#e9ecff' : '#fff';
  ctx.fillText(text, -m.width/2, 5);
  ctx.restore();
}

function render(){
  drawBackground();
  bushes.forEach(drawBush);
  birds.forEach(drawBird);
  drawRabbit();

  if (!state.running && !state.over) renderOverlay('Press Space / Tap to Start');
  if (state.paused) renderOverlay('Paused – Press P to Resume');
  if (state.over)   renderOverlay('Game Over – Press R to Restart');

  drawBadge();
}

function getCSS(varName){
  return getComputedStyle(document.body).getPropertyValue(varName).trim();
}

// Initial render and ensure theme state matches body class
document.body.classList.toggle('night', state.isNight);
phasePill.textContent = state.isNight ? 'Night' : 'Day';
render();
