// Stone physics on a melting river sheet.
//
// The sheet is drawn vertically: hack at the bottom, house near the top. A delivered
// stone slides up-sheet, curls sideways from its spin, loses speed to ice friction,
// and — the whole point of this game — gets carried sideways whenever it crosses a
// meltwater channel. Sweeping in front of the stone melts a film of water under it:
// friction drops, the stone runs farther and straighter, and the channel grip
// weakens, so a good sweep can rescue a stone the river is stealing.

export const SHEET = {
  left: 448, right: 832, top: 128, bottom: 706,
  houseX: 640, houseY: 292, houseR: 148,
  hackY: 668, stoneR: 23,
};

// Y of a channel's centre line at a given x (the band waves across the sheet).
export function channelY(channel, x) {
  return channel.baseY + Math.sin(x * channel.wave + channel.phase) * channel.amp;
}

// Which channel (if any) currently holds a point, and how deep inside it is (0..1).
export function channelAt(channels, x, y) {
  let best = null;
  for (const ch of channels) {
    const d = Math.abs(y - channelY(ch, x));
    const depth = 1 - d / (ch.width / 2);
    if (depth > 0 && (!best || depth > best.depth)) best = { channel: ch, depth };
  }
  return best;
}

let nextStoneId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y,
    vx: 0, vy: 0, spin: 0, angle: 0,
    moving: false, swept: 0, inChannel: 0, trail: [],
  };
}

// Advance every moving stone by dt seconds. `sweeping` is true while the player
// holds the brush down on their own sliding stone.
export function stepStones(stones, sheet, dt, sweeping, activeId) {
  const events = [];
  for (const s of stones) {
    if (!s.moving) continue;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < 4) { s.moving = false; s.vx = 0; s.vy = 0; events.push({ type: 'stop', id: s.id }); continue; }

    const isSwept = sweeping && s.id === activeId;
    if (isSwept) s.swept += dt;

    // Ice friction: a constant deceleration along the velocity vector. Sweeping
    // cuts it hard; meltwater in a channel cuts it a little.
    const hit = channelAt(sheet.channels, s.x, s.y);
    s.inChannel = hit ? hit.depth : 0;
    let friction = 150 * sheet.friction;
    if (hit) friction *= 0.8;
    if (isSwept) friction *= 0.52;
    const decel = Math.min(speed, friction * dt);
    s.vx -= (s.vx / speed) * decel;
    s.vy -= (s.vy / speed) * decel;

    // Curl: spin bends the path sideways, more as the stone slows (real curling
    // stones curl late). Sweeping straightens the line.
    const curlAccel = s.spin * 26 * (1.25 - Math.min(1, speed / 420));
    s.vx += curlAccel * dt * (isSwept ? 0.35 : 1);

    // THE RIVER: meltwater carries the stone sideways while it is in a channel.
    // Deeper in the band = stronger current. Sweeping fights the current.
    if (hit) {
      const push = hit.channel.flow * sheet.melt * hit.depth;
      s.vx += push * dt * (isSwept ? 0.45 : 1);
    }

    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;

    // Brush trail: remember recent positions so the renderer can paint the swept
    // path and the spray behind a sliding stone.
    s.trail.push({ x: s.x, y: s.y, swept: isSwept, channel: s.inChannel });
    if (s.trail.length > 90) s.trail.shift();

    // Out of the sheet sideways or past the back line: stone is removed.
    if (s.x < SHEET.left - 26 || s.x > SHEET.right + 26 || s.y < SHEET.top - 30) {
      s.moving = false; s.out = true;
      events.push({ type: 'out', id: s.id });
    }
  }

  // Stone-on-stone collisions: equal-mass elastic exchange along the contact
  // normal, with a little energy loss so takeouts feel heavy, not billiard-light.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = SHEET.stoneR * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist;
      const overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * 0.92;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = Math.hypot(a.vx, a.vy) >= 4;
      b.moving = Math.hypot(b.vx, b.vy) >= 4;
      events.push({ type: 'hit', a: a.id, b: b.id, power: rel });
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.out);
}

// Curling scoring: only stones inside the house count. The team whose stone is
// closest to the button scores one point for each of its stones that beats the
// opponent's closest stone. Returns { team: 'you'|'rival'|null, points, ranked }.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((s) => !s.out && Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) <= SHEET.houseR + SHEET.stoneR * 0.4)
    .map((s) => ({ stone: s, dist: Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) }))
    .sort((p, q) => p.dist - q.dist);
  if (!inHouse.length) return { team: null, points: 0, ranked: inHouse };
  const winner = inHouse[0].stone.team;
  let points = 0;
  for (const entry of inHouse) {
    if (entry.stone.team !== winner) break;
    points++;
  }
  return { team: winner, points, ranked: inHouse };
}

// Predict a delivery path for the aim guide by simulating a ghost stone with the
// same rules (no collisions), so the dotted line honestly shows the river's push.
export function predictPath(sheet, x, y, vx, vy, spin) {
  const ghost = makeStone('you', x, y);
  ghost.vx = vx; ghost.vy = vy; ghost.spin = spin; ghost.moving = true;
  const points = [];
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 9 && ghost.moving; i++) {
    stepStones([ghost], sheet, dt, false, -1);
    if (i % 5 === 0) points.push({ x: ghost.x, y: ghost.y, channel: ghost.inChannel });
  }
  points.push({ x: ghost.x, y: ghost.y, channel: ghost.inChannel });
  return points;
}
