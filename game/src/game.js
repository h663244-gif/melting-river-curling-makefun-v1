// Match flow for Melting River Curling.
//
// A championship run climbs the 288-end ladder: 24 frozen-river sheets, each a
// 12-end match against a rival skip, 4 stones per team per end. The hammer (last
// stone) starts with the rival and passes to the team that did NOT score, exactly
// as in real curling; a blank end keeps the hammer where it is. Between ends the
// sheet refreezes — the melt channels re-cut themselves in new places, so the
// river you read last end is not the river you get this end.

import { buildContent, rng } from './data.js';
import { SHEET, makeStone, stepStones, anyMoving, scoreEnd } from './physics.js';

export const STONES_PER_END = 4;
export const ENDS_PER_MATCH = 12;

export const G = {
  content: buildContent(),
  sheetIndex: 0,
  rivalIndex: 0,
  end: 1,
  hammer: 'rival',
  score: { you: 0, rival: 0 },
  matchWins: 0,
  endsPlayedTotal: 0,
  stones: [],
  thrown: { you: 0, rival: 0 },
  turn: 'you',            // whose stone is next
  phase: 'aim',           // aim | sliding | aiWait | endScore | matchEnd | ladder
  aim: { angle: 0, power: 0.48, curl: 0.35 },
  activeId: -1,
  sweeping: false,
  aiTimer: 0,
  message: '',
  lastEnd: null,          // { team, points }
  particles: [],
  time: 0,
  shotMode: null,
  seed: 20261229,
  stats: { delivered: 0, sweptSeconds: 0, channelRides: 0, takeouts: 0 },
};

export function sheet() { return G.content.sheets[G.sheetIndex]; }
export function rival() { return G.content.rivals[G.rivalIndex]; }

// The sheet refreezes between ends: channels re-cut from a per-end seed so the
// layout is deterministic for screenshots but different every end of a match.
export function refreeze() {
  const rand = rng(G.seed + G.sheetIndex * 1000 + G.end * 77);
  const s = sheet();
  s.channels = s.channels.map((ch, i) => ({
    ...ch,
    baseY: 250 + i * 135 + Math.floor(rand() * 44) - 22,
    amp: 16 + rand() * 28,
    phase: rand() * Math.PI * 2,
    width: 34 + rand() * 24,
    flow: Math.sign(ch.flow) * (165 + rand() * 145),
  }));
}

export function startMatch(sheetIndex, rivalIndex) {
  G.sheetIndex = sheetIndex % 24;
  G.rivalIndex = rivalIndex % 96;
  G.end = 1;
  G.score = { you: 0, rival: 0 };
  G.hammer = 'rival';
  startEnd();
}

export function startEnd() {
  G.stones = [];
  G.thrown = { you: 0, rival: 0 };
  G.activeId = -1;
  G.sweeping = false;
  G.lastEnd = null;
  refreeze();
  // Non-hammer throws first, teams alternate.
  G.turn = G.hammer === 'you' ? 'rival' : 'you';
  G.phase = G.turn === 'you' ? 'aim' : 'aiWait';
  G.aiTimer = 0.9;
  G.message = `End ${G.end} of ${ENDS_PER_MATCH} on ${sheet().name} — ${G.hammer === 'you' ? 'you hold' : rival().name + ' holds'} the hammer.`;
}

// Delivery velocity from the aim controls. Angle is radians off straight up-sheet,
// power 0..1 maps to a speed that can just reach the house or blast through it.
export function deliveryVelocity(angle, power) {
  const speed = 215 + power * 285;
  return { vx: Math.sin(angle) * speed, vy: -Math.cos(angle) * speed };
}

export function deliver(team, angle, power, curl) {
  const stone = makeStone(team, SHEET.houseX, SHEET.hackY);
  const v = deliveryVelocity(angle, power);
  stone.vx = v.vx; stone.vy = v.vy; stone.spin = curl; stone.moving = true;
  G.stones.push(stone);
  G.thrown[team]++;
  G.activeId = stone.id;
  G.phase = 'sliding';
  if (team === 'you') G.stats.delivered++;
  return stone;
}

export function deliverPlayer() {
  if (G.phase !== 'aim' || G.turn !== 'you') return null;
  return deliver('you', G.aim.angle, G.aim.power, G.aim.curl);
}

// Rival AI: aims at the button (or at your best stone when aggressive), pre-
// compensates for the channels it can read, then adds error scaled by skill.
// A high channelSense skip reads the river; a low one gets carried away by it.
export function aiDeliver() {
  const r = rival();
  const rand = rng(G.seed + G.end * 131 + G.thrown.rival * 17 + G.sheetIndex * 7);
  const yours = G.stones.filter((s) => s.team === 'you' && !s.out)
    .sort((a, b) => Math.hypot(a.x - SHEET.houseX, a.y - SHEET.houseY) - Math.hypot(b.x - SHEET.houseX, b.y - SHEET.houseY));
  const takeout = yours.length && rand() < r.aggression * 0.55;
  const target = takeout ? yours[0] : { x: SHEET.houseX + (rand() - 0.5) * 70, y: SHEET.houseY + (rand() - 0.5) * 70 };

  // Total sideways push the river will apply on the way up, roughly integrated.
  let push = 0;
  for (const ch of sheet().channels) push += ch.flow * sheet().melt * 0.16;
  const compensatedX = target.x - push * r.channelSense;

  const dx = compensatedX - SHEET.houseX;
  const dy = SHEET.hackY - target.y;
  const skillErr = (100 - r.skill) / 100;
  const angle = Math.atan2(dx, dy) + (rand() - 0.5) * 0.05 * (0.4 + skillErr);
  const distFrac = Math.min(1, dy / (SHEET.hackY - SHEET.houseY + 120));
  let power = 0.16 + distFrac * 0.34 + (takeout ? 0.2 : 0);
  power += (rand() - 0.5) * 0.09 * (0.4 + skillErr);
  power = Math.max(0.15, Math.min(1, power));
  const curl = (rand() - 0.5) * 1.1;
  G.message = `${r.name} (${r.style}) delivers${takeout ? ' — takeout weight!' : ' a draw.'}`;
  return deliver('rival', angle, power, curl);
}

function nextTurn() {
  const total = G.thrown.you + G.thrown.rival;
  if (total >= STONES_PER_END * 2) return finishEnd();
  G.turn = G.turn === 'you' ? 'rival' : 'you';
  if (G.thrown[G.turn] >= STONES_PER_END) G.turn = G.turn === 'you' ? 'rival' : 'you';
  G.phase = G.turn === 'you' ? 'aim' : 'aiWait';
  G.aiTimer = 1.0;
  G.message = G.turn === 'you'
    ? `Your stone ${G.thrown.you + 1} of ${STONES_PER_END}. Read the river, then deliver.`
    : `${rival().name} to throw.`;
}

export function finishEnd() {
  const result = scoreEnd(G.stones);
  G.lastEnd = result;
  G.endsPlayedTotal++;
  if (result.team) {
    G.score[result.team] += result.points;
    G.hammer = result.team === 'you' ? 'rival' : 'you';
    G.message = result.team === 'you'
      ? `You score ${result.points}! The river carried you home.`
      : `${rival().name} scores ${result.points}. Hammer comes to you.`;
  } else {
    G.message = 'Blank end — nobody in the house. Hammer stays put.';
  }
  G.phase = G.end >= ENDS_PER_MATCH ? 'matchEnd' : 'endScore';
  if (G.phase === 'matchEnd' && G.score.you > G.score.rival) G.matchWins++;
}

export function advanceAfterEnd() {
  if (G.phase === 'endScore') {
    G.end++;
    startEnd();
  } else if (G.phase === 'matchEnd') {
    // Climb the ladder: next sheet, a stronger rival four rungs up.
    startMatch(G.sheetIndex + 1, Math.min(95, G.rivalIndex + 4));
  }
}

// Fixed-step update driven by the render loop (and directly by the playtest).
export function update(dt) {
  G.time += dt;
  if (G.sweeping && G.phase === 'sliding') G.stats.sweptSeconds += dt;

  if (G.phase === 'aiWait') {
    G.aiTimer -= dt;
    if (G.aiTimer <= 0) aiDeliver();
  }

  if (G.phase === 'sliding') {
    const events = stepStones(G.stones, sheet(), dt, G.sweeping, G.activeId);
    for (const ev of events) {
      if (ev.type === 'hit' && ev.power > 130) G.stats.takeouts++;
    }
    const active = G.stones.find((s) => s.id === G.activeId);
    if (active && active.inChannel > 0.4 && Math.abs(active.vx) > 26) G.stats.channelRides++;
    spawnSpray(dt);
    if (!anyMoving(G.stones)) {
      G.stones = G.stones.filter((s) => !s.out);
      G.sweeping = false;
      nextTurn();
    }
  }

  for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  G.particles = G.particles.filter((p) => p.life > 0);
}

function spawnSpray(dt) {
  const active = G.stones.find((s) => s.id === G.activeId && s.moving);
  if (!active) return;
  const n = G.sweeping ? 5 : 2;
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x: active.x + (Math.random() - 0.5) * 34,
      y: active.y + 16 + Math.random() * 12,
      vx: (Math.random() - 0.5) * 60 - active.vx * 0.15,
      vy: 40 + Math.random() * 80,
      life: 0.35 + Math.random() * 0.4,
      r: 1.5 + Math.random() * 3,
      swept: G.sweeping,
    });
  }
  if (G.particles.length > 420) G.particles.splice(0, G.particles.length - 420);
}
