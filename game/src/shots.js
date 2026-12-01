// Rimba Corsair: the screenshot scenes behind ?shot=start|play|battle|end.
// Each one plays the real rules forward from a fresh world for a fixed number
// of steps, steered by a simple autopilot, so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { WORLD, PLAYER, ISLANDS } from './config.js';
import { stepWorld, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { angleDifference, clamp } from './random.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 30;
const BATTLE_SECONDS = 34;
const END_LIMIT_SECONDS = 120;
const STEP = 1 / 60;

/** Steer toward `target` while keeping clear of islands: returns -1, 0 or 1. */
function steerToward(state, tx, ty) {
  const p = state.player;
  const want = Math.atan2(ty - p.y, tx - p.x);
  const diff = angleDifference(want, p.angle);
  return diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
}

/** Nearest floating cargo, or null when the sea is empty of it. */
function nearestCargo(state) {
  let best = null;
  let bestD = Infinity;
  for (const item of state.cargo) {
    const d = Math.hypot(item.x - state.player.x, item.y - state.player.y);
    if (d < bestD) { bestD = d; best = item; }
  }
  return best;
}

/** Nearest enemy ship, or null when no sail is on the horizon. */
function nearestEnemy(state) {
  let best = null;
  let bestD = Infinity;
  for (const enemy of state.enemies) {
    const d = Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y);
    if (d < bestD) { bestD = d; best = enemy; }
  }
  return best;
}

/**
 * Dodge: when an island lies close ahead of the ship, turn away from it.
 * Returns -1, 1, or 0 when no island threatens the course.
 */
function islandDodge(state) {
  const p = state.player;
  for (const island of ISLANDS) {
    const dx = island.x - p.x;
    const dy = island.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < island.r + 230) {
      const toIsland = Math.atan2(dy, dx);
      const diff = angleDifference(toIsland, p.angle);
      if (Math.abs(diff) < 1.1) return diff >= 0 ? -1 : 1;
    }
  }
  return 0;
}

/**
 * The autopilot's helm. `mood` is 'careful' (chase cargo, keep the hull) or
 * 'bold' (chase the nearest enemy, fire at every chance) or 'reckless' (sail
 * straight on, never turn away, so the end scene really does sink).
 */
function autopilot(state, mood) {
  const p = state.player;
  if (mood === 'reckless') {
    return { turn: 0, sail: 1, fire: true, fireSide: 1, aimAngle: p.angle + Math.PI / 2 };
  }
  // Stay inside the charted sea: near an edge, head back toward the centre
  // so the ship never hides behind a HUD panel at the world's corner.
  const nearEdge = p.x < 420 || p.x > WORLD.width - 420 || p.y < 420 || p.y > WORLD.height - 420;
  const enemy = nearestEnemy(state);
  const cargo = nearestCargo(state);
  let turn = 0;
  let sail = 1;
  let fire = false;
  let fireSide = 1;
  let aimAngle = p.angle + Math.PI / 2;
  if (nearEdge) {
    turn = steerToward(state, WORLD.width / 2, WORLD.height / 2);
  } else if (mood === 'bold' && enemy) {
    const dist = Math.hypot(enemy.x - p.x, enemy.y - p.y);
    if (dist < 200) {
      // Too close to trade broadsides: pull off instead of ramming.
      turn = steerToward(state, 2 * p.x - enemy.x, 2 * p.y - enemy.y);
    } else {
      turn = steerToward(state, enemy.x, enemy.y);
    }
    fire = dist < PLAYER.cannonRange;
    const toEnemy = Math.atan2(enemy.y - p.y, enemy.x - p.x);
    fireSide = Math.sin(toEnemy - p.angle) >= 0 ? 1 : -1;
    aimAngle = p.angle + (fireSide > 0 ? Math.PI / 2 : -Math.PI / 2);
  } else if (cargo) {
    turn = steerToward(state, cargo.x, cargo.y);
    if (enemy) {
      const dist = Math.hypot(enemy.x - p.x, enemy.y - p.y);
      fire = dist < PLAYER.cannonRange * 0.9;
      const toEnemy = Math.atan2(enemy.y - p.y, enemy.x - p.x);
      fireSide = Math.sin(toEnemy - p.angle) >= 0 ? 1 : -1;
      aimAngle = p.angle + (fireSide > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
  } else {
    // Nothing to chase: hold a course across the chart.
    turn = steerToward(state, WORLD.width * 0.7, WORLD.height * 0.4);
  }
  const dodge = islandDodge(state);
  if (dodge !== 0) turn = dodge;
  sail = clamp(sail, -1, 1);
  return { turn, sail, fire, fireSide, aimAngle };
}

/**
 * Set `state` to the named scene (start, play, battle or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, state) {
  if (name !== 'play' && name !== 'battle' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      stepWorld(state, { turn: 0, sail: 1, fire: false, fireSide: 1, aimAngle: 0 }, STEP);
    }
    return { screen: SCREEN_TITLE, aim: state.player.angle + Math.PI / 2 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'battle' ? BATTLE_SECONDS : PLAY_SECONDS;
  const mood = name === 'end' ? 'reckless' : name === 'battle' ? 'bold' : 'careful';
  let lastAim = state.player.angle + Math.PI / 2;
  for (let i = 0; i < limit / STEP; i += 1) {
    const controls = autopilot(state, mood);
    lastAim = controls.aimAngle;
    if (stepWorld(state, controls, STEP) & EVENT_OVER) break;
  }
  const over = state.over !== null;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, aim: lastAim };
}
