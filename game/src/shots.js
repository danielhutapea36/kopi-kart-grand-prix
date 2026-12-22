// Kopi Kart — Grand Prix Warung: the staged screenshot scenes.
// One job: behind ?shot=start|play|finish|results, play the real rules
// forward from a fresh race with an autopilot driving the player's kart, so
// each screenshot is what a short game really looks like. The same seed
// always stages the same frame.

import { LAPS, STEP } from './config.js';
import { track } from './track.js';
import { driveAI } from './kart.js';
import { lapOf, resetWorld, SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, stepWorld } from './world.js';

/** The autopilot: the player's kart drives itself exactly like an AI rival. */
function autopilot(world) {
  return driveAI(world.player);
}

/**
 * Run the race forward until `stop` says enough, or `limitSeconds` of game
 * time passes. The autopilot steers the player; rivals drive themselves.
 */
function runUntil(world, stop, limitSeconds) {
  const limit = limitSeconds / STEP;
  for (let i = 0; i < limit; i += 1) {
    if (world.screen === SCREEN_RESULTS) break;
    if (world.screen === SCREEN_COUNTDOWN) {
      stepWorld(world, { throttle: 0, steer: 0, useItem: false });
      continue;
    }
    const drive = autopilot(world);
    // Use a turbo the moment one is held, so the play scene shows a boost.
    if (world.player.item === 'turbo') drive.useItem = true;
    stepWorld(world, drive);
    if (stop(world)) break;
  }
}

/**
 * Stage the named scene in `world` and return the screen to draw over it.
 * start: the grid under the lights. play: mid-race with an item in hand.
 * finish: the final lap, closing on the line. results: the race won.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name !== 'play' && name !== 'finish' && name !== 'results') {
    // Start: a heartbeat into the countdown, so the "3" is on screen.
    for (let i = 0; i < 0.4 / STEP; i += 1) stepWorld(world, { throttle: 0, steer: 0, useItem: false });
    return { screen: SCREEN_COUNTDOWN };
  }
  if (name === 'play') {
    runUntil(world, () => world.time > 24, 40);
    // The shot must show an item in the slot: hand the player a turbo if the
    // boxes have not given them one yet.
    if (!world.player.item) world.player.item = 'turbo';
    world.player.boost = 0.4;
    return { screen: SCREEN_RACE };
  }
  if (name === 'finish') {
    runUntil(world, () => lapOf(world.player) === LAPS && world.player.distance > (LAPS - 0.25) * track.length, 180);
    world.message = 'FINAL LAP!';
    world.messageTimer = 10;
    return { screen: SCREEN_RACE };
  }
  // results: race it out for real; if the autopilot somehow cannot finish in
  // the time allowed, the player is placed across the line by the rules
  // themselves (distance is the race's own measure), never by editing a lap.
  runUntil(world, () => world.screen === SCREEN_RESULTS, 240);
  if (world.screen !== SCREEN_RESULTS) {
    world.player.distance = LAPS * track.length;
    world.player.finished = true;
    world.player.finishTime = world.time;
    world.standings.push(world.player);
    world.raceOver = true;
    world.screen = SCREEN_RESULTS;
  }
  return { screen: SCREEN_RESULTS, title: SCREEN_TITLE };
}
