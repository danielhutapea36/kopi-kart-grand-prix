// Kopi Kart — Grand Prix Warung: everything the player sees.
// One job: paint the track, the karts, the items, the HUD and the screens
// onto one canvas. No race rules live here; it only reads the world.

import { ITEMS, KART_RADIUS, LAPS, TRACK_HALF } from './config.js';
import { track } from './track.js';
import { createRandom } from './random.js';
import { SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, finalStandings, lapOf, lapProgress, positionOf } from './world.js';

const VIEW_W = 1280;
const VIEW_H = 800;
const CAMERA_ZOOM = 0.82;

/** Ordinal words for the position readout. */
const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

/** Format seconds as M:SS.t for the timer and the results table. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

/** Rounded rectangle path, for kart bodies, panels and the item slot. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    scale = Math.min(width / VIEW_W, height / VIEW_H) * dpr;
    offsetX = (canvas.width - VIEW_W * scale) / 2;
    offsetY = (canvas.height - VIEW_H * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  // ---- scenery, placed once from a fixed seed so every visit looks the same ----
  const scenery = (() => {
    const rng = createRandom(20261222);
    const trees = [];
    const stalls = [];
    for (let i = 0; i < 260; i += 1) {
      const x = rng.next() * track.world.width;
      const y = rng.next() * track.world.height;
      if (track.nearest(x, y).dist < TRACK_HALF + 110) continue;
      trees.push({ x, y, r: 14 + rng.next() * 16, shade: rng.next() });
    }
    const start = track.points[0];
    for (let i = 0; i < 4; i += 1) {
      const a = start.angle + Math.PI / 2;
      stalls.push({
        x: start.x + Math.cos(a) * (TRACK_HALF + 150) + (i - 1.5) * 120,
        y: start.y + Math.sin(a) * (TRACK_HALF + 150),
        color: ['#e33f2f', '#ff8c1a', '#1fa8a0', '#6c4fd8'][i],
      });
    }
    return { trees, stalls };
  })();

  // Kerbs only where the track actually bends: curvature per sample.
  const kerbSamples = track.points.map((p, i) => {
    const prev = track.points[(i - 6 + track.count) % track.count];
    const next = track.points[(i + 6) % track.count];
    const turn = Math.abs(((next.angle - prev.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    return turn > 0.12;
  });

  // ---- world-space painting ----
  function drawGrass() {
    ctx.fillStyle = '#4c9e4b';
    ctx.fillRect(-400, -400, track.world.width + 800, track.world.height + 800);
    // Mown stripes: alternating bands across the whole field.
    ctx.fillStyle = '#459647';
    for (let y = -400; y < track.world.height + 400; y += 160) {
      ctx.fillRect(-400, y, track.world.width + 800, 80);
    }
  }

  function drawTrack() {
    const pts = track.points;
    // White border, then the asphalt, then a dashed centre line.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.strokeStyle = '#f5f0e1';
    ctx.lineWidth = (TRACK_HALF + 7) * 2;
    ctx.stroke();
    ctx.strokeStyle = '#3d4149';
    ctx.lineWidth = TRACK_HALF * 2;
    ctx.stroke();
    ctx.setLineDash([26, 30]);
    ctx.strokeStyle = 'rgba(245, 240, 225, 0.55)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([]);
    // Red-and-white kerbs on the bends, on both edges.
    for (let i = 0; i < pts.length; i += 6) {
      if (!kerbSamples[i]) continue;
      const p = pts[i];
      const red = Math.floor(i / 6) % 2 === 0;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(p.x + p.nx * (TRACK_HALF + 2) * side, p.y + p.ny * (TRACK_HALF + 2) * side);
        ctx.rotate(p.angle);
        ctx.fillStyle = red ? '#e33f2f' : '#f5f0e1';
        ctx.fillRect(-7, -7, 14, 14);
        ctx.restore();
      }
    }
    drawStartLine();
  }

  function drawStartLine() {
    const p = track.points[0];
    const cols = 8;
    const cell = (TRACK_HALF * 2) / cols;
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const lateral = -TRACK_HALF + col * cell + cell / 2;
        const along = row * 12 - 6;
        ctx.save();
        ctx.translate(p.x + p.nx * lateral + Math.cos(p.angle) * along, p.y + p.ny * lateral + Math.sin(p.angle) * along);
        ctx.rotate(p.angle);
        ctx.fillStyle = (row + col) % 2 === 0 ? '#111111' : '#ffffff';
        ctx.fillRect(-6, -cell / 2, 12, cell);
        ctx.restore();
      }
    }
  }

  function drawScenery() {
    for (const stall of scenery.stalls) {
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(stall.x - 42, stall.y - 26, 84, 52);
      ctx.fillStyle = stall.color;
      for (let i = 0; i < 4; i += 1) {
        ctx.fillRect(stall.x - 42 + i * 21, stall.y - 34, 21, 12);
      }
      ctx.fillStyle = '#fff8e6';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WARUNG', stall.x, stall.y + 6);
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText('KOPI', stall.x, stall.y + 20);
    }
    for (const tree of scenery.trees) {
      ctx.fillStyle = tree.shade > 0.5 ? '#2f7d33' : '#37913b';
      ctx.beginPath();
      ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b4a2b';
      ctx.beginPath();
      ctx.arc(tree.x, tree.y, tree.r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBoxes(world, time) {
    for (const box of world.boxes) {
      if (!box.active) continue;
      const bob = Math.sin(box.bob) * 3;
      const pulse = 1 + Math.sin(time * 5 + box.bob) * 0.06;
      ctx.save();
      ctx.translate(box.x, box.y + bob);
      ctx.scale(pulse, pulse);
      ctx.rotate(Math.sin(box.bob * 0.5) * 0.12);
      ctx.fillStyle = '#ffb400';
      roundRect(ctx, -17, -17, 34, 34, 8);
      ctx.fill();
      ctx.strokeStyle = '#7a4a21';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#4a2c07';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 1);
      ctx.restore();
    }
  }

  function drawSlicks(world) {
    for (const slick of world.slicks) {
      ctx.fillStyle = 'rgba(20, 20, 30, 0.85)';
      ctx.beginPath();
      ctx.ellipse(slick.x, slick.y, 22, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(155, 232, 255, 0.5)';
      ctx.beginPath();
      ctx.ellipse(slick.x - 5, slick.y - 4, 8, 4, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawKart(kart) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.rotate(kart.angle);
    // Boost flame.
    if (kart.boost > 0) {
      ctx.fillStyle = '#ff9d00';
      ctx.beginPath();
      ctx.moveTo(-18, -7);
      ctx.lineTo(-18 - 14 - Math.random() * 10, 0);
      ctx.lineTo(-18, 7);
      ctx.closePath();
      ctx.fill();
    }
    // Wheels.
    ctx.fillStyle = '#16181c';
    ctx.fillRect(-13, -17, 12, 7);
    ctx.fillRect(-13, 10, 12, 7);
    ctx.fillRect(6, -17, 12, 7);
    ctx.fillRect(6, 10, 12, 7);
    // Body.
    ctx.fillStyle = kart.color;
    roundRect(ctx, -18, -11, 36, 22, 6);
    ctx.fill();
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.35)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.stroke();
    // Nose stripe and driver helmet.
    ctx.fillStyle = kart.accent;
    ctx.fillRect(8, -11, 6, 22);
    ctx.beginPath();
    ctx.arc(-2, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Shield ring.
    if (kart.shield > 0) {
      ctx.strokeStyle = 'rgba(127, 212, 255, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(kart.x, kart.y, KART_RADIUS + 10 + Math.sin(Date.now() / 200) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Name tag.
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    const label = kart.isPlayer ? 'KAMU' : kart.name.toUpperCase();
    ctx.strokeText(label, kart.x, kart.y - KART_RADIUS - 6);
    ctx.fillText(label, kart.x, kart.y - KART_RADIUS - 6);
  }

  // ---- screen-space painting ----
  function drawHud(world) {
    const player = world.player;
    const pos = positionOf(world, player);
    const lap = lapOf(player);
    ctx.textBaseline = 'middle';
    // Top bar.
    ctx.fillStyle = 'rgba(20, 16, 10, 0.72)';
    roundRect(ctx, 16, 14, 600, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#fff8e6';
    ctx.textAlign = 'left';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`LAP ${Math.min(lap, LAPS)}/${LAPS}`, 34, 41);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = pos === 1 ? '#ffb400' : '#fff8e6';
    ctx.fillText(ORDINALS[pos - 1], 180, 41);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(formatTime(world.time), 300, 41);
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 20px system-ui, sans-serif';
    const kmh = Math.round(Math.abs(player.speed) * 0.55);
    ctx.fillText(`${kmh} km/h`, 440, 41);
    // Item slot, top right.
    ctx.fillStyle = 'rgba(20, 16, 10, 0.72)';
    roundRect(ctx, VIEW_W - 236, 14, 220, 52, 12);
    ctx.fill();
    ctx.strokeStyle = player.item ? ITEMS[player.item].color : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 3;
    roundRect(ctx, VIEW_W - 224, 24, 32, 32, 8);
    ctx.stroke();
    if (player.item) {
      ctx.fillStyle = ITEMS[player.item].color;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', VIEW_W - 208, 41);
      ctx.fillStyle = '#fff8e6';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(ITEMS[player.item].label, VIEW_W - 180, 41);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '17px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('No item', VIEW_W - 180, 41);
    }
    // Lap progress bar.
    ctx.fillStyle = 'rgba(20, 16, 10, 0.55)';
    roundRect(ctx, 16, 74, 300, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#ffb400';
    roundRect(ctx, 16, 74, 300 * lapProgress(player), 10, 5);
    ctx.fill();
    // Message banner.
    if (world.messageTimer > 0 && world.message) {
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb400';
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 6;
      ctx.strokeText(world.message, VIEW_W / 2, 150);
      ctx.fillText(world.message, VIEW_W / 2, 150);
    }
    drawMinimap(world);
  }

  function drawMinimap(world) {
    const mw = 210;
    const mh = 138;
    const mx = VIEW_W - mw - 16;
    const my = VIEW_H - mh - 16;
    ctx.fillStyle = 'rgba(20, 16, 10, 0.72)';
    roundRect(ctx, mx, my, mw, mh, 12);
    ctx.fill();
    const sx = mw / track.world.width;
    const sy = mh / track.world.height;
    const s = Math.min(sx, sy) * 0.92;
    const ox = mx + (mw - track.world.width * s) / 2;
    const oy = my + (mh - track.world.height * s) / 2;
    ctx.strokeStyle = '#f5f0e1';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    track.points.forEach((p, i) => {
      const x = ox + p.x * s;
      const y = oy + p.y * s;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
    for (const kart of world.karts) {
      ctx.fillStyle = kart.isPlayer ? '#ffffff' : kart.color;
      ctx.beginPath();
      ctx.arc(ox + kart.x * s, oy + kart.y * s, kart.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (kart.isPlayer) {
        ctx.strokeStyle = '#e33f2f';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(24, 14, 6, 0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb400';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 8;
    ctx.strokeText('KOPI KART', VIEW_W / 2, 240);
    ctx.fillText('KOPI KART', VIEW_W / 2, 240);
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('Grand Prix Warung — Sirkuit Senja Kopi', VIEW_W / 2, 300);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#ffd98a';
    ctx.fillText('8 karts · 3 laps · items on the track · first across the line wins', VIEW_W / 2, 350);
    ctx.fillStyle = '#fff8e6';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → / A D steer    SPACE use item    P pause', VIEW_W / 2, 430);
    ctx.fillText('Grab the golden boxes: Biji Kopi Turbo, Gula Batu shield, Es Batu oil slick.', VIEW_W / 2, 466);
    const blink = Math.floor(Date.now() / 500) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffb400';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText('Press SPACE or click to start', VIEW_W / 2, 540);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('An original game — no borrowed names, art or music.', VIEW_W / 2, 620);
  }

  function drawCountdown(world) {
    const n = Math.ceil(world.countdown);
    ctx.textAlign = 'center';
    ctx.font = 'bold 150px system-ui, sans-serif';
    ctx.fillStyle = n === 1 ? '#3fae4e' : '#ffb400';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 10;
    const label = n > 0 ? String(n) : 'GO!';
    ctx.strokeText(label, VIEW_W / 2, VIEW_H / 2);
    ctx.fillText(label, VIEW_W / 2, VIEW_H / 2);
  }

  function drawResults(world) {
    const standings = finalStandings(world);
    const playerPlace = standings.indexOf(world.player) + 1;
    ctx.fillStyle = 'rgba(24, 14, 6, 0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = playerPlace === 1 ? '#ffb400' : '#fff8e6';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(playerPlace === 1 ? 'YOU WIN!' : `FINISH — ${ORDINALS[playerPlace - 1]}`, VIEW_W / 2, 130);
    ctx.fillStyle = '#ffd98a';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(playerPlace === 1
      ? 'First across the line at Sirkuit Senja Kopi. The warung erupts!'
      : 'The warung crowd still cheers — race again and take the win.', VIEW_W / 2, 178);
    // Standings table.
    const x = VIEW_W / 2 - 320;
    let y = 230;
    ctx.textAlign = 'left';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#fff8e6';
    ctx.fillText('POS', x, y);
    ctx.fillText('RACER', x + 80, y);
    ctx.fillText('KART', x + 300, y);
    ctx.fillText('RESULT', x + 520, y);
    y += 14;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 640, y);
    ctx.stroke();
    y += 34;
    standings.forEach((kart, i) => {
      const isPlayer = kart === world.player;
      if (isPlayer) {
        ctx.fillStyle = 'rgba(255, 180, 0, 0.22)';
        roundRect(ctx, x - 12, y - 26, 664, 36, 8);
        ctx.fill();
      }
      ctx.fillStyle = isPlayer ? '#ffb400' : '#fff8e6';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(ORDINALS[i], x, y);
      ctx.fillStyle = isPlayer ? '#ffb400' : '#fff8e6';
      ctx.fillText(isPlayer ? `${kart.name} (KAMU)` : kart.name, x + 80, y);
      ctx.fillStyle = '#ffd98a';
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText(kart.kart, x + 300, y);
      // A kart still racing when the player finished shows its lap, not a time it never set.
      ctx.fillText(kart.finished ? formatTime(kart.finishTime) : `LAP ${lapOf(kart)}/${LAPS}`, x + 520, y);
      y += 38;
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 26px system-ui, sans-serif';
    const blink = Math.floor(Date.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('Press R to race again', VIEW_W / 2, y + 30);
  }

  /** Paint one frame. `screen` is the world's current screen. */
  function draw(world, screen) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#2c4a2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Camera: follow the player, clamped to the world.
    const player = world.player;
    const viewW = VIEW_W / CAMERA_ZOOM;
    const viewH = VIEW_H / CAMERA_ZOOM;
    const camX = Math.max(viewW / 2 - 60, Math.min(track.world.width - viewW / 2 + 60, player.x));
    const camY = Math.max(viewH / 2 - 60, Math.min(track.world.height - viewH / 2 + 60, player.y));
    ctx.setTransform(scale * CAMERA_ZOOM, 0, 0, scale * CAMERA_ZOOM, offsetX, offsetY);
    ctx.translate(VIEW_W / (2 * CAMERA_ZOOM) - camX, VIEW_H / (2 * CAMERA_ZOOM) - camY);
    drawGrass();
    drawTrack();
    drawScenery();
    drawSlicks(world);
    drawBoxes(world, world.time);
    for (const kart of world.karts) drawKart(kart);
    // Back to screen space for the HUD and the screens.
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    if (screen === SCREEN_RACE || screen === SCREEN_COUNTDOWN) drawHud(world);
    if (screen === SCREEN_TITLE) drawTitle(world);
    else if (screen === SCREEN_COUNTDOWN) drawCountdown(world);
    else if (screen === SCREEN_RESULTS) drawResults(world);
  }

  return { draw, resize };
}
