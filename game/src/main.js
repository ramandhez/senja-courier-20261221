// Boot and game loop for Senja Courier flight simulator:
// Title, playing, paused, win, lose screens; input, audio, physics, rendering, and screenshot staging.

import { CONFIG } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_NONE, EVENT_RING, EVENT_CRASH, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createSoundManager } from './audio.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'senja_courier_best';
const STEP = CONFIG.step;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const soundManager = createSoundManager();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {}
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    if (status) status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    world.state.screen = 'playing';
    soundManager.init();
    announce('Playing Senja Courier. Fly through rings and land on the runway.');
  }

  function endGame(win) {
    world.state.screen = win ? 'win' : 'lose';
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (win) {
      soundManager.playWin();
      announce(`Mission Complete! Score: ${world.state.score}. Best: ${best}. Press R to restart.`);
    } else {
      soundManager.playCrash();
      announce(`Crashed / Out of Fuel. Score: ${world.state.score}. Best: ${best}. Press R to restart.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (input.hasInteracted) {
      soundManager.init();
    }

    if (actions & ACTION_CONFIRM && (world.state.screen === 'start' || world.state.screen === 'win' || world.state.screen === 'lose')) {
      startGame();
    } else if (actions & ACTION_RESTART || input.isDown('KeyR')) {
      startGame();
    } else if (actions & ACTION_PAUSE && world.state.screen === 'playing') {
      world.state.screen = 'paused';
      announce('Paused.');
    } else if ((actions & ACTION_PAUSE || actions & ACTION_CONFIRM) && world.state.screen === 'paused') {
      world.state.screen = 'playing';
      announce('Playing.');
    }
  }

  function step() {
    if (world.state.screen !== 'playing') {
      return;
    }
    const events = world.step(STEP, input);
    
    soundManager.updateEngine(world.state.plane.throttle, world.state.plane.speed);

    if (events & EVENT_RING) {
      soundManager.playChime();
      announce(`Ring collected! Score: ${world.state.score}`);
    }
    if (events & EVENT_CRASH) {
      endGame(false);
    } else if (events & EVENT_WIN) {
      endGame(true);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    handleActions();

    if (world.state.screen === 'playing') {
      while (accumulator >= STEP && world.state.screen === 'playing') {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, world.state.screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state.screen === 'playing') {
      world.state.screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Senja Courier. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
