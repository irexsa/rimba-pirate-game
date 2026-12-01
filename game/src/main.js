// Rimba Corsair: the entry point. Wires the canvas, the input, the world and
// the renderer together, runs the game loop, and stages the deterministic
// screenshot scenes behind ?shot=start|play|battle|end&seed=N.
import { createWorld, resetWorld, stepWorld, EVENT_OVER } from './world.js';
import { createInput, attachInput, readControls } from './input.js';
import { drawFrame, cameraFor, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shotName = params.get('shot');

const state = createWorld(seed);
const input = createInput();
attachInput(input, canvas);

let screen = SCREEN_TITLE;
let aim = state.player.angle + Math.PI / 2;
let lastStatus = '';

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

function viewSize() {
  return { w: canvas.width, h: canvas.height };
}

function updateStatus() {
  if (!statusEl) return;
  const text = screen === SCREEN_TITLE
    ? 'Rimba Corsair title screen. Press Enter to set sail.'
    : screen === SCREEN_OVER
      ? `Game over. Gold ${state.gold}, ships sunk ${state.sunk}. Press R to sail again.`
      : `Gold ${state.gold}, hull ${Math.round(state.player.hull)}, crew ${state.player.crew}, cargo ${state.player.cargo}.`;
  if (text !== lastStatus) {
    statusEl.textContent = text;
    lastStatus = text;
  }
}

function startGame() {
  resetWorld(state, seed);
  screen = SCREEN_PLAY;
}

function backToTitle() {
  resetWorld(state, seed);
  screen = SCREEN_TITLE;
}

window.addEventListener('keydown', (event) => {
  if (screen === SCREEN_TITLE && (event.code === 'Enter' || event.code === 'Space')) {
    event.preventDefault();
    startGame();
  } else if (screen === SCREEN_OVER && (event.code === 'KeyR' || event.code === 'Enter')) {
    startGame();
  } else if (screen === SCREEN_PLAY && event.code === 'KeyP') {
    screen = SCREEN_TITLE;
    backToTitle();
  }
});

canvas.addEventListener('mousedown', () => {
  if (screen === SCREEN_TITLE) startGame();
  else if (screen === SCREEN_OVER) startGame();
});

if (shotName) {
  // Screenshot mode: stage one deterministic scene, draw it once, stop.
  resize();
  const staged = stageShot(shotName, state);
  screen = staged.screen;
  aim = staged.aim;
  const { w, h } = viewSize();
  drawFrame(ctx, state, screen, aim, w, h, state.time);
  updateStatus();
} else {
  resize();
  window.addEventListener('resize', resize);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const { w, h } = viewSize();
    if (screen === SCREEN_PLAY) {
      const cam = cameraFor(state, w, h);
      const controls = readControls(
        input, state.player.angle,
        cam.x + input.mouseX, cam.y + input.mouseY,
        state.player.x, state.player.y,
      );
      aim = state.player.angle + (controls.fireSide > 0 ? Math.PI / 2 : -Math.PI / 2);
      const events = stepWorld(state, controls, dt);
      if (events & EVENT_OVER) screen = SCREEN_OVER;
      input.clicked = false;
    }
    drawFrame(ctx, state, screen, aim, w, h, state.time);
    updateStatus();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
