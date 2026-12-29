// Boot, input and the render loop. Mouse aims, keyboard fine-tunes, Space or a
// click delivers, holding Shift (or the mouse) sweeps. Everything runs offline
// from static files; there are no network calls anywhere in game/.

import { G, startMatch, deliverPlayer, advanceAfterEnd, update } from './game.js';
import { draw, W, H } from './render.js';
import { applyShot } from './shots.js';
import { SHEET } from './physics.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261229);
G.seed = seed;
if (params.get('shot')) {
  applyShot(params.get('shot'), seed);
} else {
  startMatch(0, 8);
}

// Scale the fixed 1280x720 stage to fit the window while keeping aspect.
function fit() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', fit);
fit();

const keys = new Set();
addEventListener('keydown', (e) => {
  keys.add(e.key.toLowerCase());
  if (e.key === ' ') {
    e.preventDefault();
    if (G.phase === 'aim') deliverPlayer();
    else if (G.phase === 'endScore' || G.phase === 'matchEnd') advanceAfterEnd();
  }
  if (e.key === 'Enter' && (G.phase === 'endScore' || G.phase === 'matchEnd' || G.phase === 'ladder')) {
    if (G.phase === 'ladder') G.phase = 'aim';
    else advanceAfterEnd();
  }
  if (e.key.toLowerCase() === 'r') startMatch(G.sheetIndex, G.rivalIndex);
  if (e.key.toLowerCase() === 'l' && !G.shotMode) G.phase = G.phase === 'ladder' ? 'aim' : 'ladder';
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height),
  };
}

let mouseDown = false;
canvas.addEventListener('mousemove', (e) => {
  if (G.phase !== 'aim') return;
  const p = canvasPos(e);
  // Aim angle follows the pointer relative to the hack.
  const angle = Math.atan2(p.x - SHEET.houseX, SHEET.hackY - Math.min(p.y, SHEET.hackY - 60));
  G.aim.angle = Math.max(-0.22, Math.min(0.22, angle));
});
canvas.addEventListener('mousedown', (e) => {
  mouseDown = true;
  if (G.phase === 'aim') deliverPlayer();
  else if (G.phase === 'endScore' || G.phase === 'matchEnd') advanceAfterEnd();
});
addEventListener('mouseup', () => { mouseDown = false; });

function pollKeys(dt) {
  if (G.phase === 'aim') {
    if (keys.has('a') || keys.has('arrowleft')) G.aim.angle = Math.max(-0.22, G.aim.angle - 0.14 * dt);
    if (keys.has('d') || keys.has('arrowright')) G.aim.angle = Math.min(0.22, G.aim.angle + 0.14 * dt);
    if (keys.has('w') || keys.has('arrowup')) G.aim.power = Math.min(1, G.aim.power + 0.45 * dt);
    if (keys.has('s') || keys.has('arrowdown')) G.aim.power = Math.max(0.1, G.aim.power - 0.45 * dt);
    if (keys.has('q')) G.aim.curl = Math.max(-1, G.aim.curl - 1.4 * dt);
    if (keys.has('e')) G.aim.curl = Math.min(1, G.aim.curl + 1.4 * dt);
  }
  G.sweeping = G.phase === 'sliding' && (keys.has('shift') || mouseDown);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.shotMode) {
    pollKeys(dt);
    // Sub-step physics for stable collisions at any refresh rate.
    const steps = 3;
    for (let i = 0; i < steps; i++) update(dt / steps);
  }
  draw(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for the scripted playtest and screenshot tooling.
window.__game = { G, startMatch, deliverPlayer, advanceAfterEnd, update, applyShot };
window.__ready = true;
