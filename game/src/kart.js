// Kopi Kart — Grand Prix Warung: kart physics and the AI driver.
// One job: how a kart moves, steers, spins and boosts — and how a computer
// rival steers itself around the track. No race rules live here.

import {
  ACCEL, BRAKE, KART_RADIUS, OFFTRACK_FACTOR, PLAYER_TOP_SPEED,
  REVERSE_TOP, SPIN_SECONDS, STEER_RATE, TRACK_HALF, TURBO_MULTIPLIER, WORLD,
} from './config.js';
import { track } from './track.js';

/** Create a kart for a racer, placed on the grid behind the start line. */
export function createKart(racer, gridSlot) {
  // Grid: two columns, rows behind the start line (sample 0), so every kart
  // starts on the tarmac facing along the track.
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2;
  const back = 52 + row * 68;
  const count = track.count;
  const sample = track.points[((Math.round(-back / (track.length / count)) % count) + count) % count];
  const lateral = (col === 0 ? -1 : 1) * 30;
  return {
    name: racer.name,
    kart: racer.kart,
    color: racer.color,
    accent: racer.accent,
    skill: racer.skill,
    x: sample.x + sample.nx * lateral,
    y: sample.y + sample.ny * lateral,
    angle: sample.angle,
    speed: 0,
    steer: 0,
    sampleIndex: ((Math.round(-back / (track.length / count)) % count) + count) % count,
    distance: -back, // samples behind the line count as negative distance
    lap: 1,
    finished: false,
    finishTime: null,
    bestLap: null,
    lapStart: 0,
    item: null,
    boost: 0,
    shield: 0,
    spin: 0,
    offTrack: false,
    isPlayer: false,
  };
}

/** Top speed for this kart right now (turbo and off-tarmac included). */
function topSpeed(kart) {
  let top = PLAYER_TOP_SPEED * (0.88 + 0.12 * kart.skill);
  if (kart.boost > 0) top *= TURBO_MULTIPLIER;
  if (kart.offTrack) top *= OFFTRACK_FACTOR;
  return top;
}

/**
 * Advance one kart a fixed step.
 * `drive` is {throttle: -1..1, steer: -1..1}: the player gives it from input,
 * an AI kart from driveAI below. Returns nothing; mutates the kart.
 */
export function stepKart(kart, drive, dt) {
  if (kart.spin > 0) {
    // Spinning out: no control, the kart whirls and scrubs speed off.
    kart.spin -= dt;
    kart.angle += 9 * dt;
    kart.speed = Math.max(0, kart.speed - 500 * dt);
  } else {
    const top = topSpeed(kart);
    if (drive.throttle > 0) kart.speed = Math.min(top, kart.speed + ACCEL * drive.throttle * dt);
    else if (drive.throttle < 0) {
      kart.speed = kart.speed > 5
        ? Math.max(0, kart.speed - BRAKE * dt)
        : Math.max(-REVERSE_TOP, kart.speed + ACCEL * 0.6 * dt);
    } else {
      kart.speed -= Math.sign(kart.speed) * Math.min(Math.abs(kart.speed), 260 * dt);
    }
    const steerAmount = STEER_RATE * (1 - 0.45 * Math.min(1, Math.abs(kart.speed) / PLAYER_TOP_SPEED));
    kart.angle += drive.steer * steerAmount * dt * (kart.speed >= 0 ? 1 : -1);
  }
  kart.x += Math.cos(kart.angle) * kart.speed * dt;
  kart.y += Math.sin(kart.angle) * kart.speed * dt;
  // The field has an edge: a kart that drives off the grass runs into the
  // fence and stops there instead of leaving the world behind.
  kart.x = Math.max(KART_RADIUS, Math.min(WORLD.width - KART_RADIUS, kart.x));
  kart.y = Math.max(KART_RADIUS, Math.min(WORLD.height - KART_RADIUS, kart.y));
  if (kart.boost > 0) kart.boost -= dt;
  if (kart.shield > 0) kart.shield -= dt;

  // Where am I on the track, and am I still on the tarmac?
  const near = track.nearest(kart.x, kart.y, kart.sampleIndex);
  kart.distance += track.wrapDelta(kart.sampleIndex, near.index) * (track.length / track.count);
  kart.sampleIndex = near.index;
  kart.offTrack = near.dist > TRACK_HALF + KART_RADIUS * 0.4;
}

/** Smallest signed angle from `from` to `to`, in (-PI, PI]. */
function angleDiff(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * The AI driver: aim at a point ahead on the centreline, slow for sharp
 * corners, and steer back to the middle when pushed off the tarmac.
 * Returns a {throttle, steer} drive like the player's input.
 */
export function driveAI(kart) {
  const pts = track.points;
  const n = track.count;
  const ahead = pts[(kart.sampleIndex + 14) % n];
  const far = pts[(kart.sampleIndex + 34) % n];
  // Corner ahead? Compare the direction now with the direction a little further on.
  const corner = Math.abs(angleDiff(ahead.angle, far.angle));
  const targetSpeed = PLAYER_TOP_SPEED * (0.88 + 0.12 * kart.skill) * (corner > 0.45 ? 0.55 : corner > 0.22 ? 0.78 : 1);
  let tx = ahead.x;
  let ty = ahead.y;
  let steerTarget = Math.atan2(ty - kart.y, tx - kart.x);
  if (kart.offTrack) {
    // Lost the tarmac: head for the centreline point right beside the kart.
    const here = pts[kart.sampleIndex];
    steerTarget = Math.atan2(here.y - kart.y, here.x - kart.x);
  }
  const turn = angleDiff(kart.angle, steerTarget);
  const steer = Math.max(-1, Math.min(1, turn * 2.4));
  const throttle = kart.speed < targetSpeed ? 1 : 0.25;
  return { throttle, steer };
}

/**
 * Push two overlapping karts apart so they cannot drive through each other.
 * Both lose a little speed in the bump; the faster one keeps more of it.
 */
export function collideKarts(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = KART_RADIUS * 2;
  if (dist === 0 || dist >= min) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const push = (min - dist) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg * 0.94;
  b.speed = avg * 0.94;
}

/** Spin a kart out (oil slick), unless its Gula Batu shield is up. */
export function spinOut(kart) {
  if (kart.shield > 0 || kart.spin > 0) return false;
  kart.spin = SPIN_SECONDS;
  return true;
}
