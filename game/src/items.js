// Kopi Kart — Grand Prix Warung: item boxes and pickups.
// One job: the six floating boxes on the track, what a kart gets from one,
// and the oil slicks dropped behind karts. No kart movement lives here.

import { BOX_RESPAWN_SECONDS, ITEM_KEYS, ITEMS, KART_RADIUS, SHIELD_SECONDS, SLICK_SECONDS, TURBO_SECONDS } from './config.js';
import { track } from './track.js';
import { spinOut } from './kart.js';

/** Create the six item boxes from the track's box spots. */
export function createBoxes() {
  return track.boxes.map((spot) => ({
    x: spot.x,
    y: spot.y,
    angle: spot.angle,
    active: true,
    respawn: 0,
    bob: Math.random() * Math.PI * 2,
  }));
}

/** Create the empty list of oil slicks. */
export function createSlicks() {
  return [];
}

/**
 * Roll a random item for a kart that drove through a box.
 * Turbo is the most common; shield and oil share the rest.
 */
export function rollItem(random) {
  const roll = random.next();
  if (roll < 0.45) return ITEMS.turbo.key;
  if (roll < 0.72) return ITEMS.shield.key;
  return ITEMS.oil.key;
}

/**
 * Use the item a kart is holding. Turbo and shield apply at once; oil drops a
 * slick right behind the kart. Returns a short event label for the HUD/sound,
 * or null when there was nothing to use.
 */
export function useItem(kart, slicks) {
  if (!kart.item) return null;
  const key = kart.item;
  kart.item = null;
  if (key === ITEMS.turbo.key) {
    kart.boost = TURBO_SECONDS;
    return 'turbo';
  }
  if (key === ITEMS.shield.key) {
    kart.shield = SHIELD_SECONDS;
    return 'shield';
  }
  slicks.push({
    x: kart.x - Math.cos(kart.angle) * (KART_RADIUS + 14),
    y: kart.y - Math.sin(kart.angle) * (KART_RADIUS + 14),
    ttl: SLICK_SECONDS,
  });
  return 'oil';
}

/**
 * One fixed step of item logic: boxes bob and respawn, slicks age out, karts
 * collect boxes they drive through and spin on slicks they hit. `events` is
 * filled with {kart, kind} for sounds and the HUD; `random` rolls the pickups.
 */
export function stepItems(world, dt, events) {
  for (const box of world.boxes) {
    box.bob += dt * 3;
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of world.karts) {
      if (kart.finished) continue;
      const dx = kart.x - box.x;
      const dy = kart.y - box.y;
      if (dx * dx + dy * dy < (KART_RADIUS + 20) * (KART_RADIUS + 20)) {
        box.active = false;
        box.respawn = BOX_RESPAWN_SECONDS;
        if (!kart.item) {
          kart.item = rollItem(world.random);
          events.push({ kart, kind: 'pickup', item: kart.item });
        }
        break;
      }
    }
  }
  for (let i = world.slicks.length - 1; i >= 0; i -= 1) {
    const slick = world.slicks[i];
    slick.ttl -= dt;
    if (slick.ttl <= 0) {
      world.slicks.splice(i, 1);
      continue;
    }
    for (const kart of world.karts) {
      if (kart.finished) continue;
      const dx = kart.x - slick.x;
      const dy = kart.y - slick.y;
      if (dx * dx + dy * dy < (KART_RADIUS + 12) * (KART_RADIUS + 12)) {
        if (spinOut(kart)) {
          world.slicks.splice(i, 1);
          events.push({ kart, kind: 'spin' });
        }
        break;
      }
    }
  }
}

/** The item keys, in HUD order, for anything that needs to list them. */
export function itemKeys() {
  return ITEM_KEYS;
}
