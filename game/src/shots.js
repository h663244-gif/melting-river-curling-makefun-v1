// Deterministic screenshot poses (?shot=cover|aim|sweep|ladder&seed=N).
// Every pose shows the competition's hard requirements on one frame: top-down
// sheet, house, both teams' stones, a visible brush trail, and end / hammer /
// score in the HUD. Poses freeze the clock so captures are reproducible.

import { G, startMatch } from './game.js';
import { SHEET, makeStone } from './physics.js';
import { rng } from './data.js';

function placed(team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  return s;
}

function trailFor(s, fromX, fromY, swept = true) {
  s.trail = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    s.trail.push({
      x: fromX + (s.x - fromX) * t + Math.sin(t * 5) * 7,
      y: fromY + (s.y - fromY) * t,
      swept: swept && t > 0.35,
      channel: t > 0.45 && t < 0.8 ? 0.8 : 0,
    });
  }
}

function houseStones() {
  // A contested house: your teal stones on the button, rival orange guards.
  const stones = [
    placed('you', SHEET.houseX - 26, SHEET.houseY + 12, 0.7),
    placed('you', SHEET.houseX + 58, SHEET.houseY - 44, -0.4),
    placed('rival', SHEET.houseX + 18, SHEET.houseY + 66, 1.1),
    placed('rival', SHEET.houseX - 92, SHEET.houseY - 58, 0.2),
    placed('rival', SHEET.houseX + 104, SHEET.houseY + 38, -0.9),
  ];
  trailFor(stones[0], SHEET.houseX - 130, 640);
  trailFor(stones[2], SHEET.houseX + 90, 648, false);
  return stones;
}

function sprayAround(x, y, n, seed) {
  const rand = rng(seed);
  G.particles = [];
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x: x + (rand() - 0.5) * 150, y: y + rand() * 70,
      vx: 0, vy: 0, life: 9, r: 1.6 + rand() * 3.6, swept: rand() > 0.4,
    });
  }
}

export function applyShot(name, seed) {
  G.shotMode = name;
  G.seed = seed;
  startMatch(2, 41);               // a mid-ladder sheet and rival for flavour
  G.end = 7;
  G.score = { you: 6, rival: 5 };
  G.hammer = 'you';
  G.time = 3.25;                   // frozen clock: arrows sit mid-march

  if (name === 'cover') {
    // Mechanism mid-action: house contested, a stone mid-channel with brush trail,
    // plus the oversized foreground anchor the renderer adds for this pose.
    G.stones = houseStones();
    const rider = placed('you', SHEET.houseX - 74, 452, 0.9);
    rider.moving = true; rider.vx = 64; rider.vy = -150; rider.inChannel = 0.9;
    trailFor(rider, SHEET.houseX - 6, SHEET.hackY);
    G.stones.push(rider);
    G.activeId = rider.id;
    G.sweeping = true;
    G.thrown = { you: 3, rival: 3 };
    G.phase = 'sliding'; G.turn = 'you';
    G.message = 'The channel is carrying it sideways — SWEEP!';
    sprayAround(rider.x, rider.y, 46, seed);
  } else if (name === 'aim') {
    G.stones = houseStones();
    G.thrown = { you: 2, rival: 3 };
    G.phase = 'aim'; G.turn = 'you';
    G.aim = { angle: -0.085, power: 0.52, curl: 0.45 };
    G.message = 'Aim dots turn orange where the river grabs your stone.';
    sprayAround(SHEET.houseX, SHEET.hackY - 30, 18, seed + 1);
  } else if (name === 'sweep') {
    G.stones = houseStones();
    const rider = placed('you', SHEET.houseX + 88, 486, -0.6);
    rider.moving = true; rider.vx = -58; rider.vy = -168; rider.inChannel = 0.85;
    trailFor(rider, SHEET.houseX + 2, SHEET.hackY);
    G.stones.push(rider);
    G.activeId = rider.id;
    G.sweeping = true;
    G.thrown = { you: 4, rival: 3 };
    G.phase = 'sliding'; G.turn = 'you';
    G.message = 'SWEEPING! Brush fights the current and stretches the draw.';
    sprayAround(rider.x, rider.y, 60, seed + 2);
  } else if (name === 'ladder') {
    G.stones = houseStones();
    G.thrown = { you: 4, rival: 4 };
    G.phase = 'ladder'; G.turn = 'you';
    G.message = 'End 7 scored — you lead 6-5 with the hammer.';
    sprayAround(SHEET.houseX, SHEET.houseY + 90, 22, seed + 3);
  }
  return G;
}
