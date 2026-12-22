// Kopi Kart — Grand Prix Warung: boot and the one loop.
// Input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, countdown,
// racing and results.
//
// ?seed=N fixes the race. ?shot=start|play|finish|results (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetWorld, SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, stepWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();
// Exposed for automated testing (and nothing else): the live race state.
window.__kopikart = { world, get screen() { return world.screen; } };

/** The status line screen readers announce. */
function announce(message) {
  status.textContent = message;
}

/** Play the sounds for the events this step produced. */
function playEvents() {
  for (const event of world.events) {
    if (event.kind === 'pickup' && event.kart.isPlayer) sound.pickup();
    if (event.kind === 'spin' && event.kart.isPlayer) sound.spin();
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let lastCount = Math.ceil(world.countdown);
  /** Pausing freezes the race in place; the title screen is only for starting over. */
  let paused = false;
  let muteWasDown = false;

  function startRace() {
    sound.unlock();
    resetWorld(world);
    screen = SCREEN_COUNTDOWN;
    paused = false;
    lastCount = Math.ceil(world.countdown);
    announce('Race starting. Three laps at Sirkuit Senja Kopi.');
  }

  function setPaused(value) {
    paused = value;
    if (value) {
      world.message = 'PAUSED — press P to resume';
      world.messageTimer = 9999;
      announce('Paused. Press P to resume.');
    } else {
      world.message = '';
      world.messageTimer = 0;
      announce('Racing.');
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && (screen === SCREEN_RACE || screen === SCREEN_RESULTS)) {
      startRace();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_RESULTS) startRace();
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_RACE) {
      setPaused(!paused);
    }
  }

  function step() {
    if (screen === SCREEN_COUNTDOWN) {
      const before = Math.ceil(world.countdown);
      stepWorld(world, { throttle: 0, steer: 0, useItem: false });
      const now = Math.ceil(world.countdown);
      if (now !== before) {
        if (now > 0) sound.count(false);
        else sound.go();
      }
      if (world.screen === SCREEN_RACE) {
        screen = SCREEN_RACE;
        announce('Go! Lap 1 of 3.');
      }
      return;
    }
    if (screen !== SCREEN_RACE) return;
    const drive = input.drive();
    if (drive.useItem && world.player.item === 'turbo') sound.boost();
    stepWorld(world, drive);
    playEvents();
    if (world.screen === SCREEN_RESULTS) {
      screen = SCREEN_RESULTS;
      sound.finish();
      announce(`Race over. You finished ${world.standings.indexOf(world.player) + 1} of 8.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    // M is a hold-to-check key: toggle mute once per press.
    const muteDown = input.mutePressed();
    if (muteDown && !muteWasDown) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    muteWasDown = muteDown;
    if (!paused && (screen === SCREEN_COUNTDOWN || screen === SCREEN_RACE)) {
      while (accumulator >= STEP && (screen === SCREEN_COUNTDOWN || screen === SCREEN_RACE)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen);
  }

  // Leaving the tab pauses a running race rather than letting rivals drive off unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_RACE && !paused) setPaused(true);
  });

  announce('Kopi Kart. Press Space or click to start the race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
