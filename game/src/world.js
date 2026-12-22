// Kopi Kart — Grand Prix Warung: the race itself.
// One job: race state (title, countdown, racing, results), laps, positions,
// the finish line and the standings. Kart movement and items live elsewhere.

import { COUNTDOWN_SECONDS, LAPS, RACERS, STEP } from './config.js';
import { track } from './track.js';
import { collideKarts, createKart, driveAI, stepKart } from './kart.js';
import { createBoxes, createSlicks, stepItems, useItem } from './items.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_RESULTS = 'results';

/** A fresh race: eight karts on the grid, boxes full, clock at zero. */
export function createWorld(random) {
  const karts = RACERS.map((racer, i) => createKart(racer, i));
  karts[0].isPlayer = true;
  return {
    random,
    karts,
    player: karts[0],
    boxes: createBoxes(),
    slicks: createSlicks(),
    screen: SCREEN_TITLE,
    countdown: COUNTDOWN_SECONDS,
    time: 0,
    raceOver: false,
    standings: [],
    events: [],
    message: '',
    messageTimer: 0,
    /** Best lap per kart, for the results table. */
    lapTimes: new Map(),
  };
}

/** Back to the grid: same karts, same boxes, clock reset. */
export function resetWorld(world) {
  const fresh = createWorld(world.random);
  Object.assign(world, fresh);
  world.screen = SCREEN_COUNTDOWN;
  world.countdown = COUNTDOWN_SECONDS;
}

/** Current position (1..8) of a kart, by distance travelled. */
export function positionOf(world, kart) {
  let place = 1;
  for (const other of world.karts) {
    if (other !== kart && other.distance > kart.distance) place += 1;
  }
  return place;
}

/** Lap a kart is on, 1..LAPS, from its distance along the track. */
export function lapOf(kart) {
  return Math.max(1, Math.min(LAPS, Math.floor(kart.distance / track.length) + 1));
}

/** How far through the current lap a kart is, 0..1. */
export function lapProgress(kart) {
  const d = kart.distance - (lapOf(kart) - 1) * track.length;
  return Math.max(0, Math.min(1, d / track.length));
}

/** Record a kart crossing the finish line after its last lap. */
function finishKart(world, kart) {
  kart.finished = true;
  kart.finishTime = world.time;
  world.standings.push(kart);
  if (kart.isPlayer) {
    world.raceOver = true;
    world.screen = SCREEN_RESULTS;
  }
}

/**
 * One fixed step of the race. `drive` is the player's input ({throttle, steer,
 * useItem}) and only matters while racing. AI karts drive themselves; the
 * player kart is driven by `drive` — or by the autopilot in screenshot mode.
 */
export function stepWorld(world, drive, dt = STEP) {
  world.events.length = 0;
  if (world.messageTimer > 0) world.messageTimer -= dt;

  if (world.screen === SCREEN_COUNTDOWN) {
    world.countdown -= dt;
    if (world.countdown <= 0) {
      world.screen = SCREEN_RACE;
      world.time = 0;
      for (const kart of world.karts) kart.lapStart = 0;
    }
    return;
  }
  if (world.screen !== SCREEN_RACE) return;

  world.time += dt;
  const itemEvents = [];
  for (const kart of world.karts) {
    if (kart.finished) continue;
    const input = kart.isPlayer ? drive : driveAI(kart);
    stepKart(kart, input, dt);
    if (kart.isPlayer && drive.useItem) useItem(kart, world.slicks);
    // AI rivals use what they pick up: turbo on a straight, oil when someone is close behind.
    if (!kart.isPlayer && kart.item) {
      if (kart.item === 'turbo' && !kart.offTrack) useItem(kart, world.slicks);
      else if (kart.item === 'oil' && positionOf(world, kart) < 8) useItem(kart, world.slicks);
      else if (kart.item === 'shield' && kart.spin > 0) useItem(kart, world.slicks);
    }
    // Lap bookkeeping: a kart that crossed the line starts a new lap timer.
    const lap = lapOf(kart);
    if (lap > kart.lap && !kart.finished) {
      const lapTime = world.time - kart.lapStart;
      if (!kart.bestLap || lapTime < kart.bestLap) kart.bestLap = lapTime;
      kart.lapStart = world.time;
      kart.lap = lap;
      if (kart.isPlayer) {
        world.message = lap === LAPS ? 'FINAL LAP!' : `LAP ${lap}/${LAPS}`;
        world.messageTimer = 2;
      }
    }
    if (kart.distance >= LAPS * track.length && !kart.finished) finishKart(world, kart);
  }
  // Karts cannot overlap: resolve every pair, cheapest first.
  for (let i = 0; i < world.karts.length; i += 1) {
    for (let j = i + 1; j < world.karts.length; j += 1) {
      collideKarts(world.karts[i], world.karts[j]);
    }
  }
  stepItems(world, dt, itemEvents);
  for (const e of itemEvents) {
    world.events.push(e);
    if (e.kart.isPlayer) {
      world.message = e.kind === 'pickup' ? `${e.item === 'turbo' ? 'Biji Kopi Turbo!' : e.item === 'shield' ? 'Gula Batu!' : 'Es Batu!'}` : 'Spun out!';
      world.messageTimer = 1.6;
    }
  }
  // Everyone home: the results screen is already up once the player finishes.
  if (world.standings.length === world.karts.length && !world.raceOver) {
    world.raceOver = true;
  }
}

/** Final standings: finishers in finish order, then the rest by distance. */
export function finalStandings(world) {
  const done = [...world.standings];
  const racing = world.karts.filter((k) => !k.finished).sort((a, b) => b.distance - a.distance);
  return [...done, ...racing];
}
