// Emberleaf Maze — boot, fixed-step loop, screen flow and button handling.
// The rules live in world.js, the drawing in render.js; this file wires
// input and sound to them and keeps the best score between visits.

import { Sound } from './audio.js';
import { BEST_KEY, BOARD, STAGE, STEP } from './config.js';
import { Input } from './input.js';
import { SCREEN, buttonRects, draw } from './render.js';
import { stageShot } from './shots.js';
import { World } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(STAGE.width * dpr);
  canvas.height = Math.round(STAGE.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const sound = new Sound();
const input = new Input(canvas, STAGE);
input.onFirstInput = () => sound.ensure();

let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY)) || 0;
} catch {
  best = 0;
}

const baseSeed = Math.floor(Date.now() / 86400000) % 100000;
let attempt = 0;
let scoreAtGardenStart = 0;
let world = new World(0, baseSeed, 0);
let screen = SCREEN.TITLE;
let clock = 0;

function announce(message) {
  status.textContent = message;
}

function saveBest() {
  if (world.score > best) {
    best = world.score;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Private browsing: the best score simply does not persist.
    }
  }
}

function startGarden(index, carryScore) {
  attempt += 1;
  scoreAtGardenStart = carryScore;
  world = new World(index, baseSeed + attempt * 7919, carryScore);
  screen = SCREEN.PLAY;
  announce(`${world.garden.name}. ${world.objective()}`);
}

function goTitle() {
  attempt += 1;
  world = new World(0, baseSeed + attempt * 7919, 0);
  screen = SCREEN.TITLE;
  announce('Emberleaf Maze title screen.');
}

function handleButton(id) {
  sound.ensure();
  if (id === 'start') startGarden(0, 0);
  else if (id === 'garden2') startGarden(1, 0);
  else if (id === 'garden3') startGarden(2, 0);
  else if (id === 'resume') screen = SCREEN.PLAY;
  else if (id === 'restart' || id === 'retry' || id === 'replay') {
    startGarden(world.gardenIndex, scoreAtGardenStart);
  } else if (id === 'next') {
    startGarden(Math.min(2, world.gardenIndex + 1), world.score);
  } else if (id === 'again') startGarden(0, 0);
  else if (id === 'title') goTitle();
}

function handleAction(action) {
  sound.ensure();
  if (action === 'mute') {
    announce(sound.toggleMute() ? 'Sound off.' : 'Sound on.');
    return;
  }
  if (screen === SCREEN.TITLE) {
    if (action === 'confirm') startGarden(0, 0);
    else if (action === 'garden1') startGarden(0, 0);
    else if (action === 'garden2') startGarden(1, 0);
    else if (action === 'garden3') startGarden(2, 0);
    return;
  }
  if (screen === SCREEN.PLAY) {
    if (action === 'pause') screen = SCREEN.PAUSE;
    else if (action === 'restart') startGarden(world.gardenIndex, scoreAtGardenStart);
    return;
  }
  if (screen === SCREEN.PAUSE) {
    if (action === 'pause' || action === 'confirm') screen = SCREEN.PLAY;
    else if (action === 'restart') startGarden(world.gardenIndex, scoreAtGardenStart);
    return;
  }
  if (screen === SCREEN.CLEAR) {
    if (action === 'confirm') startGarden(Math.min(2, world.gardenIndex + 1), world.score);
    else if (action === 'restart') startGarden(world.gardenIndex, scoreAtGardenStart);
    return;
  }
  if (screen === SCREEN.OVER) {
    if (action === 'confirm' || action === 'restart') startGarden(world.gardenIndex, scoreAtGardenStart);
    return;
  }
  if (screen === SCREEN.VICTORY && action === 'confirm') startGarden(0, 0);
}

function handleClick(click) {
  sound.ensure();
  for (const button of buttonRects(screen)) {
    if (click.x >= button.x && click.x <= button.x + button.w
      && click.y >= button.y && click.y <= button.y + button.h) {
      handleButton(button.id);
      return;
    }
  }
  if (screen !== SCREEN.PLAY) return;
  const onBoard = click.x >= BOARD.x && click.x <= BOARD.x + BOARD.width
    && click.y >= BOARD.y && click.y <= BOARD.y + BOARD.height;
  if (onBoard && world.walkTo(click.x, click.y)) {
    announce('Walking the dotted path. Press a direction key to take over.');
  }
}

if (shot) {
  // Screenshot scene: stage it, draw one frame, and stop. The frame is a
  // real moment of a real (autopiloted) run at a fixed seed.
  const staged = stageShot(shot);
  world = staged.world;
  screen = staged.screen;
  clock = 4.2;
  draw(ctx, world, { screen, clock, best: 0, muted: false, mouse: { x: -999, y: -999 } });
  announce(`Emberleaf Maze screenshot scene: ${shot}.`);
} else {
  let last = performance.now();
  let accumulator = 0;
  const frame = (now) => {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    clock += elapsed;

    for (const action of input.drainActions()) {
      if (action === 'dash') {
        // Dash is read as held input below, not as a screen action.
        pendingDash = true;
      } else {
        handleAction(action);
      }
    }
    for (const click of input.drainClicks()) handleClick(click);

    if (screen === SCREEN.PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const vector = input.vector();
        const events = world.step(STEP, { x: vector.x, y: vector.y, dash: pendingDash });
        pendingDash = false;
        for (const event of events) {
          if (event !== 'step' || world.steps % 2 === 0) sound.play(event);
        }
        if (world.finished) {
          saveBest();
          if (world.player.hearts <= 0) {
            screen = SCREEN.OVER;
            announce('Your lantern went out. Press Enter to try again.');
          } else if (world.gardenIndex >= 2) {
            screen = SCREEN.VICTORY;
            announce(`You escaped all three gardens with ${world.score} points.`);
          } else {
            screen = SCREEN.CLEAR;
            announce(`Garden cleared in ${Math.floor(world.time)} seconds. Score ${world.score}.`);
          }
          break;
        }
      }
    } else {
      accumulator = 0;
      pendingDash = false;
      // The title garden breathes: fireflies and wisps keep drifting.
      if (screen === SCREEN.TITLE) world.stepFx(elapsed);
    }

    draw(ctx, world, {
      screen, clock, best, muted: sound.muted, mouse: input.mouse,
    });
    window.requestAnimationFrame(frame);
  };
  let pendingDash = false;
  announce('Emberleaf Maze. Press Enter or click Begin to play.');
  window.requestAnimationFrame(frame);
}
