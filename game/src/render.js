// Rendering: bright ice, teal-vs-orange contrast, and a cover composition built
// from the winner-cover rules — mechanism mid-action, one oversized anchor stone,
// a slogan across the top, big numbers as visual elements, HUD in every corner,
// and almost no empty space. The same scene draws live play and screenshot poses.

import { G, sheet, rival, STONES_PER_END, ENDS_PER_MATCH } from './game.js';
import { SHEET, channelY, predictPath } from './physics.js';
import { deliveryVelocity } from './game.js';
import { rng } from './data.js';

export const W = 1280, H = 720;
const TEAL = '#0e7c86', TEAL_DARK = '#073b4c', ORANGE = '#ff7a1a', ORANGE_HOT = '#ff4d2e';
const INK = '#0a2e3a', PAPER = '#f4fbff';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.shadowColor = 'rgba(4,40,54,.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, 16); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 16); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawBackground(ctx) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#bfeef7'); g.addColorStop(0.45, '#e8fbff'); g.addColorStop(1, '#a8e3f2');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Deterministic ice cracks and sparkle across the whole frame.
  const rand = rng(4242);
  ctx.strokeStyle = 'rgba(14,124,134,.16)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 46; i++) {
    let x = rand() * W, y = rand() * H;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (rand() - 0.5) * 130; y += (rand() - 0.5) * 70; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  for (let i = 0; i < 130; i++) ctx.fillRect(rand() * W, rand() * H, 2.4, 2.4);
}

function drawSlogan(ctx) {
  const cover = G.shotMode === 'cover';
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, TEAL_DARK); grad.addColorStop(0.55, TEAL); grad.addColorStop(1, '#0a5e73');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, cover ? 118 : 96);
  ctx.fillStyle = ORANGE; ctx.fillRect(0, cover ? 118 : 96, W, 7);
  // Slogan: the mechanism in one line, sized to read at thumbnail scale.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 4;
  text(ctx, 'THE ICE CARRIES YOUR STONE SIDEWAYS', W / 2, cover ? 50 : 40, cover ? 57 : 44, '#ffffff', 'center', 900);
  ctx.restore();
  text(ctx, 'MELTING RIVER CURLING · THE SHEET REFREEZES EVERY END', W / 2, cover ? 96 : 76, cover ? 21 : 17, '#ffd9ae', 'center', 800);
}

function drawSheet(ctx) {
  const { left, right, top, bottom } = SHEET;
  // Side boards: orange left, teal right — the two team colours frame the ice.
  ctx.fillStyle = ORANGE; rr(ctx, left - 26, top - 6, 22, bottom - top + 12, 8); ctx.fill();
  ctx.fillStyle = TEAL; rr(ctx, right + 4, top - 6, 22, bottom - top + 12, 8); ctx.fill();
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#ffffff'); ice.addColorStop(0.5, '#eaf7fc'); ice.addColorStop(1, '#d9f0f8');
  rr(ctx, left, top, right - left, bottom - top, 10); ctx.fillStyle = ice; ctx.fill();
  ctx.strokeStyle = 'rgba(14,124,134,.5)'; ctx.lineWidth = 2; ctx.stroke();

  // Pebbled ice texture inside the sheet.
  const rand = rng(777 + G.sheetIndex);
  ctx.fillStyle = 'rgba(120,190,215,.35)';
  for (let i = 0; i < 340; i++) {
    ctx.beginPath();
    ctx.arc(left + 8 + rand() * (right - left - 16), top + 8 + rand() * (bottom - top - 16), 1.6, 0, 7);
    ctx.fill();
  }

  // Centre line and hog lines.
  ctx.strokeStyle = 'rgba(10,46,58,.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.houseX, top + 6); ctx.lineTo(SHEET.houseX, bottom - 6); ctx.stroke();
  ctx.strokeStyle = ORANGE_HOT; ctx.lineWidth = 5;
  for (const y of [SHEET.houseY + SHEET.houseR + 44, SHEET.hackY - 86]) {
    ctx.beginPath(); ctx.moveTo(left + 6, y); ctx.lineTo(right - 6, y); ctx.stroke();
  }

  drawChannels(ctx);
  drawHouse(ctx);

  // Hack (delivery foothold) at the bottom.
  ctx.fillStyle = TEAL_DARK;
  rr(ctx, SHEET.houseX - 34, SHEET.hackY + 14, 68, 14, 6); ctx.fill();
  text(ctx, 'HACK', SHEET.houseX, SHEET.hackY + 40, 13, TEAL_DARK, 'center');
}

function drawChannels(ctx) {
  const { left, right } = SHEET;
  for (const ch of sheet().channels) {
    // Glowing meltwater ribbon following the channel's wave.
    for (const [width, color] of [[ch.width + 16, 'rgba(25,194,194,.28)'], [ch.width, 'rgba(16,170,210,.55)'], [ch.width * 0.45, 'rgba(140,240,255,.75)']]) {
      ctx.beginPath();
      for (let x = left - 4; x <= right + 4; x += 14) {
        const y = channelY(ch, x);
        if (x === left - 4) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke();
    }
    // Flow arrows marching in the push direction — the river's intent, on screen.
    const dir = Math.sign(ch.flow);
    const speed = 46;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 5; i++) {
      const span = right - left;
      let x = left + ((i * span / 6 + G.time * speed * dir) % span + span) % span;
      const y = channelY(ch, x);
      ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-9, -10); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    const labelX = dir > 0 ? left + 92 : right - 92;
    text(ctx, dir > 0 ? 'MELT FLOW >>>' : '<<< MELT FLOW', labelX, channelY(ch, labelX), 14, '#ffffff', 'center', 900);
  }
}

function drawHouse(ctx) {
  const { houseX: x, houseY: y } = SHEET;
  const rings = [[148, ORANGE], [112, '#ffffff'], [76, TEAL], [42, '#ffffff'], [17, ORANGE_HOT]];
  for (const [r, color] of rings) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(10,46,58,.35)'; ctx.lineWidth = 2; ctx.stroke();
  }
  // Tee line through the button.
  ctx.strokeStyle = 'rgba(10,46,58,.4)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 158, y); ctx.lineTo(x + 158, y); ctx.stroke();
  text(ctx, 'HOUSE', x, y - 128, 16, '#ffffff', 'center', 900);
}

export function drawStone(ctx, s, scale = 1) {
  const r = SHEET.stoneR * scale;
  ctx.save();
  ctx.translate(s.x, s.y);
  // Contact shadow.
  ctx.beginPath(); ctx.ellipse(4 * scale, 7 * scale, r * 1.02, r * 0.9, 0, 0, 7);
  ctx.fillStyle = 'rgba(6,50,66,.30)'; ctx.fill();
  // Granite body.
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r);
  g.addColorStop(0, '#fdfefe'); g.addColorStop(0.55, '#c9d6dd'); g.addColorStop(1, '#7e97a4');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(10,46,58,.55)'; ctx.lineWidth = 2.4 * scale; ctx.stroke();
  // Speckled granite.
  const rand = rng(s.id * 31 + 7);
  ctx.fillStyle = 'rgba(70,100,115,.5)';
  for (let i = 0; i < 26; i++) {
    const a = rand() * 7, d = rand() * r * 0.86;
    ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d, 2.2 * scale, 2.2 * scale);
  }
  // Team handle: teal for you, orange for the rival — readable across the sheet.
  const color = s.team === 'you' ? TEAL : ORANGE;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, 7); ctx.fillStyle = color; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.4 * scale; ctx.stroke();
  ctx.rotate(s.angle || 0);
  ctx.fillStyle = '#ffffff';
  rr(ctx, -r * 0.46, -r * 0.13, r * 0.92, r * 0.26, r * 0.12); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.17, 0, 7); ctx.fillStyle = TEAL_DARK; ctx.fill();
  ctx.restore();
}

function drawTrailsAndBrush(ctx) {
  // Swept paths: bright brush streaks that stay on the ice after a delivery.
  for (const s of G.stones) {
    if (!s.trail || s.trail.length < 2) continue;
    for (let i = 1; i < s.trail.length; i++) {
      const p = s.trail[i];
      ctx.beginPath();
      ctx.moveTo(s.trail[i - 1].x, s.trail[i - 1].y);
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = p.swept ? 'rgba(255,196,64,.85)' : 'rgba(255,255,255,.55)';
      ctx.lineWidth = p.swept ? 15 : 8;
      ctx.lineCap = 'round'; ctx.stroke();
    }
  }
  // The brush itself, working in front of the active stone while sweeping.
  const active = G.stones.find((s) => s.id === G.activeId && s.moving);
  if (active && (G.sweeping || G.shotMode)) drawBrush(ctx, active.x + 30, active.y - 34, G.sweeping);
  // Ice spray particles.
  for (const p of G.particles) {
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7);
    ctx.fillStyle = p.swept ? 'rgba(255,214,110,.95)' : 'rgba(255,255,255,.9)';
    ctx.fill();
  }
}

export function drawBrush(ctx, x, y, hot, scale = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-0.5); ctx.scale(scale, scale);
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(58, -86); ctx.stroke();
  ctx.fillStyle = hot ? ORANGE_HOT : ORANGE;
  rr(ctx, -34, -4, 68, 20, 7); ctx.fill();
  ctx.fillStyle = '#ffe9c9';
  for (let i = -3; i <= 3; i++) ctx.fillRect(i * 9 - 2, 14, 4, 12);
  ctx.restore();
}

function drawAimGuide(ctx) {
  if (G.phase !== 'aim' || G.turn !== 'you') return;
  const v = deliveryVelocity(G.aim.angle, G.aim.power);
  const path = predictPath(sheet(), SHEET.houseX, SHEET.hackY, v.vx, v.vy, G.aim.curl);
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    ctx.beginPath(); ctx.arc(p.x, p.y, i === path.length - 1 ? 13 : 8, 0, 7);
    // Dots turn orange inside a channel: that is where the river takes over.
    ctx.fillStyle = p.channel > 0.15 ? ORANGE_HOT : 'rgba(7,59,76,.75)';
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
  }
  // Stone waiting in the hack.
  drawStone(ctx, { id: 999, team: 'you', x: SHEET.houseX, y: SHEET.hackY, angle: G.aim.curl * 0.6 });
}

function drawLeftPanel(ctx) {
  panel(ctx, 16, 138, 400, 258, TEAL_DARK);
  text(ctx, `END ${G.end}/${ENDS_PER_MATCH}`, 38, 172, 40, '#ffffff');
  text(ctx, G.hammer === 'you' ? 'HAMMER: YOU 🔨' : 'HAMMER: RIVAL 🔨', 38, 212, 22, '#ffd23f');
  text(ctx, `YOU  ${G.score.you}`, 38, 256, 34, '#5ee6e6');
  text(ctx, `${rival().name.split(' ')[0].toUpperCase()}  ${G.score.rival}`, 238, 256, 34, '#ffb020');
  text(ctx, `Stones thrown  you ${G.thrown.you}/${STONES_PER_END} · rival ${G.thrown.rival}/${STONES_PER_END}`, 38, 292, 17, PAPER, 'left', 700);
  text(ctx, `Sheet ${G.sheetIndex + 1}/24 · ${sheet().name}`, 38, 322, 19, '#ffffff');
  text(ctx, `${sheet().weather} · melt x${sheet().melt.toFixed(2)} · ice x${sheet().friction.toFixed(2)}`, 38, 350, 16, '#bfeef7', 'left', 700);

  panel(ctx, 16, 410, 400, 150, '#ffffff');
  text(ctx, 'RIVAL SKIP', 38, 436, 16, TEAL);
  text(ctx, rival().name, 38, 466, 27, INK);
  text(ctx, `${rival().style} · skill ${rival().skill}/100`, 38, 498, 18, '#33565f', 'left', 700);
  text(ctx, `Home sheet: ${G.content.sheets[rival().homeSheet].name}`, 38, 526, 16, '#33565f', 'left', 700);

  panel(ctx, 16, 574, 400, 132, ORANGE);
  text(ctx, 'READ THE RIVER', 38, 600, 20, '#ffffff');
  text(ctx, 'Channels carry stones sideways.', 38, 630, 18, '#fff4e6', 'left', 700);
  text(ctx, 'Sweep to fight the current!', 38, 656, 18, '#fff4e6', 'left', 700);
  text(ctx, 'Sheet refreezes every end.', 38, 682, 18, '#fff4e6', 'left', 700);
}

function meter(ctx, x, y, w, label, frac, color, value) {
  text(ctx, label, x, y, 16, TEAL_DARK);
  text(ctx, value, x + w, y, 16, TEAL_DARK, 'right');
  rr(ctx, x, y + 14, w, 18, 9); ctx.fillStyle = 'rgba(10,46,58,.18)'; ctx.fill();
  rr(ctx, x, y + 14, Math.max(18, w * Math.min(1, Math.max(0, frac))), 18, 9);
  ctx.fillStyle = color; ctx.fill();
}

function drawRightPanel(ctx) {
  panel(ctx, 864, 138, 400, 196, '#ffffff');
  text(ctx, 'CHAMPIONSHIP LADDER', 886, 164, 17, TEAL);
  // Big numbers as visual elements — each is a real generated array length.
  const nums = [[G.content.ends.length, 'ENDS'], [G.content.rivals.length, 'RIVALS'], [G.content.sheets.length, 'RIVERS']];
  nums.forEach(([n, label], i) => {
    const x = 932 + i * 132;
    text(ctx, String(n), x, 222, 58, i === 1 ? ORANGE_HOT : TEAL_DARK, 'center', 900);
    text(ctx, label, x, 262, 17, INK, 'center');
  });
  text(ctx, `${G.content.skins.length} stone skins · ${G.content.achievements.length} achievements · ${G.content.weather.length} weathers`, 1064, 302, 16, '#33565f', 'center', 700);

  panel(ctx, 864, 348, 400, 196, '#eaf7fc');
  text(ctx, G.phase === 'aim' ? 'YOUR DELIVERY' : 'DELIVERY', 886, 374, 18, TEAL_DARK);
  meter(ctx, 886, 404, 356, 'POWER  (W/S)', G.aim.power, ORANGE, `${Math.round(G.aim.power * 100)}%`);
  meter(ctx, 886, 452, 356, 'CURL  (Q/E)', (G.aim.curl + 1) / 2, TEAL, G.aim.curl.toFixed(2));
  meter(ctx, 886, 500, 356, 'AIM  (A/D or mouse)', (G.aim.angle + 0.22) / 0.44, ORANGE_HOT, `${(G.aim.angle * 57.3).toFixed(1)}°`);

  panel(ctx, 864, 558, 400, 148, TEAL_DARK);
  text(ctx, 'HOW TO PLAY', 886, 582, 17, '#ffd23f');
  const lines = ['SPACE / click: deliver the stone', 'Hold SHIFT or mouse: SWEEP!', 'Closest to the button scores.', 'Win the 12-end match, climb on.'];
  lines.forEach((line, i) => text(ctx, line, 886, 612 + i * 24, 17, PAPER, 'left', 700));
}

function drawMessage(ctx) {
  if (!G.message) return;
  ctx.save();
  rr(ctx, 330, 664, 620, 42, 21);
  ctx.fillStyle = 'rgba(7,59,76,.92)'; ctx.fill();
  ctx.strokeStyle = ORANGE; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, G.message, 640, 686, 18, '#ffffff', 'center', 800);
  ctx.restore();
}

function drawSettlement(ctx) {
  if (G.phase !== 'endScore' && G.phase !== 'matchEnd' && G.phase !== 'ladder') return;
  ctx.fillStyle = 'rgba(7,59,76,.22)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, G.phase === 'ladder' ? 392 : 196, 600, G.phase === 'ladder' ? 262 : 330, '#ffffff');
  if (G.phase === 'ladder') {
    text(ctx, 'THE 288-END LADDER', 640, 424, 32, TEAL_DARK, 'center', 900);
    for (let i = 0; i < 5; i++) {
      const idx = Math.min(23, G.sheetIndex + i);
      const s = G.content.sheets[idx];
      text(ctx, `${idx + 1}. ${s.name} — 12 ends`, 640, 462 + i * 27, 20, i === 0 ? ORANGE_HOT : INK, 'center');
    }
    text(ctx, 'ENTER: play this sheet', 640, 628, 19, TEAL, 'center');
    return;
  }
  const won = G.score.you > G.score.rival;
  text(ctx, G.phase === 'matchEnd' ? (won ? 'MATCH WON! 🏆' : 'MATCH LOST') : `END ${G.end} SCORED`, 640, 244, 40, TEAL_DARK, 'center', 900);
  text(ctx, G.message, 640, 296, 21, INK, 'center', 700);
  text(ctx, `YOU ${G.score.you}  —  ${G.score.rival} ${rival().name.split(' ')[0].toUpperCase()}`, 640, 352, 36, ORANGE_HOT, 'center', 900);
  text(ctx, `End ${G.end}/${ENDS_PER_MATCH} · Hammer next: ${G.hammer === 'you' ? 'YOU' : 'RIVAL'}`, 640, 402, 20, INK, 'center', 700);
  text(ctx, G.phase === 'matchEnd' ? 'ENTER: next river, stronger rival' : 'ENTER: next end — sheet refreezes!', 640, 462, 20, TEAL, 'center');
}

// Cover-only foreground: one oversized anchor stone surfing a melt channel toward
// the house, brush working beside it, spray flying. This is the thumbnail hook.
function drawCoverAnchor(ctx) {
  if (G.shotMode !== 'cover') return;
  // Glowing channel band sweeping diagonally under the anchor.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(300, 720); ctx.quadraticCurveTo(520, 520, 700, 392);
  ctx.lineTo(820, 470); ctx.quadraticCurveTo(640, 620, 520, 720);
  ctx.closePath();
  const g = ctx.createLinearGradient(300, 720, 820, 400);
  g.addColorStop(0, 'rgba(16,170,210,.85)'); g.addColorStop(1, 'rgba(140,240,255,.9)');
  ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  // Flow arrows along the band.
  ctx.fillStyle = '#ffffff';
  for (const [x, y, a] of [[470, 648, -0.9], [580, 548, -0.9], [680, 462, -0.9]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-18, -19); ctx.lineTo(-18, 19); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Brush trail streaks behind the anchor.
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(330 + i * 26, 712 - i * 8);
    ctx.quadraticCurveTo(440 + i * 22, 610 - i * 10, 540 + i * 14, 528 - i * 12);
    ctx.strokeStyle = i % 2 ? 'rgba(255,196,64,.9)' : 'rgba(255,255,255,.85)';
    ctx.lineWidth = 13 - i; ctx.lineCap = 'round'; ctx.stroke();
  }
  drawStone(ctx, { id: 555, team: 'you', x: 565, y: 578, angle: 0.7 }, 5.7);
  drawBrush(ctx, 712, 486, true, 1.7);
  // Spray burst around the anchor.
  const rand = rng(99);
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  for (let i = 0; i < 70; i++) {
    const a = rand() * 7, d = 120 + rand() * 130;
    ctx.beginPath();
    ctx.arc(565 + Math.cos(a) * d, 578 + Math.sin(a) * d * 0.72, 2 + rand() * 4.5, 0, 7);
    ctx.fill();
  }
}

export function draw(ctx) {
  drawBackground(ctx);
  drawSlogan(ctx);
  drawSheet(ctx);
  drawAimGuide(ctx);
  drawTrailsAndBrush(ctx);
  for (const s of G.stones) if (!s.out) drawStone(ctx, s);
  drawLeftPanel(ctx);
  drawRightPanel(ctx);
  drawCoverAnchor(ctx);
  drawSettlement(ctx);
  if (!G.shotMode) drawMessage(ctx);
  else if (G.shotMode === 'ladder') drawMessage(ctx);
}
