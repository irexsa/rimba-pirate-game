// Rimba Corsair: the world and its rules. Holds the sea, the ships, the wind,
// the cargo and the cannonballs, and steps them forward one tick at a time.
// Rendering never touches this file's numbers except to read them.
import { WORLD, PLAYER, ENEMY_KINDS, WIND, SPAWN, ISLANDS } from './config.js';
import { makeRandom, range, pick, angleDifference, clamp } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_SUNK_ENEMY = 2;
export const EVENT_PICKUP = 4;
export const EVENT_PLAYER_HIT = 8;

const ENEMY_ORDER = ['sloop', 'frigate', 'galleon'];

/** How much the wind helps or hinders a heading: with the wind is fast, against it is slow. */
export function windFactor(heading, wind) {
  const withWind = Math.cos(heading - wind.angle);
  const t = 0.5 + 0.5 * withWind;
  return WIND.againstWind + (WIND.withWind - WIND.againstWind) * t;
}

export function createWorld(seed) {
  const rng = makeRandom(seed);
  const state = {
    seed,
    rng,
    time: 0,
    gold: 0,
    sunk: 0,
    over: null,
    wind: { angle: WIND.startAngle, strength: WIND.startStrength, gustAt: WIND.gustEvery },
    player: {
      x: 1600,
      y: 800,
      angle: -Math.PI / 2,
      speed: 0,
      sail: 0.7,
      radius: PLAYER.radius,
      hull: PLAYER.hull,
      crew: PLAYER.crew,
      cargo: 0,
      reload: 0,
      invuln: 0,
    },
    enemies: [],
    balls: [],
    cargo: [],
    enemyTimer: SPAWN.firstEnemyAt,
    cargoTimer: 2,
    spawnCount: 0,
    message: '',
    messageAt: -10,
  };
  for (let i = 0; i < 5; i += 1) spawnCargo(state);
  return state;
}

export function resetWorld(state, seed) {
  const fresh = createWorld(seed === undefined ? state.seed : seed);
  Object.keys(fresh).forEach((key) => { state[key] = fresh[key]; });
}

function farPoint(state, minDist) {
  const p = state.player;
  for (let tries = 0; tries < 20; tries += 1) {
    const edge = Math.floor(state.rng() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) { x = range(state.rng, 80, WORLD.width - 80); y = 80; }
    else if (edge === 1) { x = range(state.rng, 80, WORLD.width - 80); y = WORLD.height - 80; }
    else if (edge === 2) { x = 80; y = range(state.rng, 80, WORLD.height - 80); }
    else { x = WORLD.width - 80; y = range(state.rng, 80, WORLD.height - 80); }
    if (Math.hypot(x - p.x, y - p.y) >= minDist) return { x, y };
  }
  return { x: 120, y: 120 };
}

function spawnEnemy(state) {
  const kind = pick(state.rng, ENEMY_ORDER.slice(0, state.spawnCount < 4 ? 2 : 3));
  const def = ENEMY_KINDS[kind];
  const at = farPoint(state, 620);
  state.enemies.push({
    kind,
    x: at.x,
    y: at.y,
    angle: Math.atan2(state.player.y - at.y, state.player.x - at.x),
    speed: 0,
    hull: def.hull,
    maxHull: def.hull,
    radius: def.radius,
    reload: range(state.rng, 1, 2),
    flash: 0,
  });
  state.spawnCount += 1;
}

function spawnCargo(state) {
  const at = farPoint(state, 260);
  state.cargo.push({
    x: at.x,
    y: at.y,
    vx: range(state.rng, -8, 8),
    vy: range(state.rng, -8, 8),
    kind: state.rng() < 0.6 ? 'barrel' : 'crate',
    bob: range(state.rng, 0, Math.PI * 2),
  });
}

function say(state, text) {
  state.message = text;
  state.messageAt = state.time;
}

function fireBroadside(state, side) {
  const p = state.player;
  const base = p.angle + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
  for (let i = 0; i < PLAYER.ballsPerShot; i += 1) {
    const spread = (i - (PLAYER.ballsPerShot - 1) / 2) * PLAYER.spread * 2;
    const a = base + spread + range(state.rng, -0.02, 0.02);
    const bx = p.x + Math.cos(base) * (p.radius + 6);
    const by = p.y + Math.sin(base) * (p.radius + 6);
    state.balls.push({
      x: bx,
      y: by,
      vx: Math.cos(a) * PLAYER.cannonSpeed,
      vy: Math.sin(a) * PLAYER.cannonSpeed,
      life: PLAYER.cannonRange / PLAYER.cannonSpeed,
      damage: PLAYER.cannonDamage,
      friendly: true,
    });
  }
  p.reload = Math.max(
    PLAYER.reloadMin,
    PLAYER.reloadBase - PLAYER.reloadPerCrew * p.crew,
  );
}

function enemyFire(state, enemy) {
  const def = ENEMY_KINDS[enemy.kind];
  const p = state.player;
  const shots = enemy.kind === 'galleon' ? 2 : 1;
  for (let i = 0; i < shots; i += 1) {
    const a = Math.atan2(p.y - enemy.y, p.x - enemy.x) + range(state.rng, -0.09, 0.09);
    state.balls.push({
      x: enemy.x + Math.cos(a) * (enemy.radius + 6),
      y: enemy.y + Math.sin(a) * (enemy.radius + 6),
      vx: Math.cos(a) * 470,
      vy: Math.sin(a) * 470,
      life: def.range / 470,
      damage: def.ballDamage,
      friendly: false,
    });
  }
  enemy.reload = def.reload * range(state.rng, 0.9, 1.15);
}

function hitIsland(x, y, radius) {
  for (const island of ISLANDS) {
    const d = Math.hypot(x - island.x, y - island.y);
    if (d < island.r + radius) return island;
  }
  return null;
}

function stepPlayer(state, input, dt) {
  const p = state.player;
  if (p.invuln > 0) p.invuln -= dt;
  if (p.reload > 0) p.reload -= dt;
  const steer = 0.35 + 0.65 * clamp(p.speed / PLAYER.maxSpeed, 0, 1);
  p.angle += input.turn * PLAYER.turnRate * steer * dt;
  p.sail = clamp(p.sail + input.sail * PLAYER.sailStep * dt, 0, 1);
  const cargoFactor = 1 - PLAYER.cargoSlow * p.cargo;
  const target = PLAYER.maxSpeed * p.sail * windFactor(p.angle, state.wind) * cargoFactor;
  const rate = target > p.speed ? PLAYER.accel : PLAYER.accel * 1.6;
  p.speed += clamp(target - p.speed, -rate * dt, rate * dt);
  p.x += Math.cos(p.angle) * p.speed * dt;
  p.y += Math.sin(p.angle) * p.speed * dt;
  p.x = clamp(p.x, 40, WORLD.width - 40);
  p.y = clamp(p.y, 40, WORLD.height - 40);
  const island = hitIsland(p.x, p.y, p.radius);
  if (island && p.invuln <= 0) {
    const push = Math.atan2(p.y - island.y, p.x - island.x);
    p.x = island.x + Math.cos(push) * (island.r + p.radius + 2);
    p.y = island.y + Math.sin(push) * (island.r + p.radius + 2);
    p.speed *= 0.35;
    p.hull -= 10;
    p.invuln = 1;
    say(state, 'Rocks! Hull -10');
  }
  if (input.fire && p.reload <= 0) fireBroadside(state, input.fireSide || 1);
}

function stepEnemies(state, dt) {
  const p = state.player;
  for (const enemy of state.enemies) {
    const def = ENEMY_KINDS[enemy.kind];
    if (enemy.flash > 0) enemy.flash -= dt;
    if (enemy.reload > 0) enemy.reload -= dt;
    const dx = p.x - enemy.x;
    const dy = p.y - enemy.y;
    const dist = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    let turn = angleDifference(want, enemy.angle);
    turn = clamp(turn, -1.4 * dt, 1.4 * dt);
    enemy.angle += turn;
    const targetSpeed = dist > 330 ? def.speed : def.speed * 0.45;
    enemy.speed += clamp(targetSpeed - enemy.speed, -60 * dt, 60 * dt);
    enemy.x += Math.cos(enemy.angle) * enemy.speed * dt;
    enemy.y += Math.sin(enemy.angle) * enemy.speed * dt;
    enemy.x = clamp(enemy.x, 40, WORLD.width - 40);
    enemy.y = clamp(enemy.y, 40, WORLD.height - 40);
    const island = hitIsland(enemy.x, enemy.y, enemy.radius);
    if (island) {
      const push = Math.atan2(enemy.y - island.y, enemy.x - island.x);
      enemy.x = island.x + Math.cos(push) * (island.r + enemy.radius + 2);
      enemy.y = island.y + Math.sin(push) * (island.r + enemy.radius + 2);
      enemy.speed *= 0.4;
    }
    if (dist < def.range * 0.92 && enemy.reload <= 0) enemyFire(state, enemy);
    const bump = Math.hypot(enemy.x - p.x, enemy.y - p.y);
    if (bump < enemy.radius + p.radius + 2 && p.invuln <= 0) {
      p.hull -= 4;
      enemy.hull -= 6;
      p.invuln = 0.8;
      say(state, 'Ram! Hull -4');
    }
  }
  state.enemies = state.enemies.filter((e) => e.hull > 0);
}

function stepBalls(state, dt) {
  const p = state.player;
  for (const ball of state.balls) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.life -= dt;
  }
  state.balls = state.balls.filter((ball) => {
    if (ball.life <= 0) return false;
    if (ball.x < 0 || ball.x > WORLD.width || ball.y < 0 || ball.y > WORLD.height) return false;
    if (hitIsland(ball.x, ball.y, 2)) return false;
    if (ball.friendly) {
      for (const enemy of state.enemies) {
        if (Math.hypot(ball.x - enemy.x, ball.y - enemy.y) < enemy.radius + 4) {
          enemy.hull -= ball.damage;
          enemy.flash = 0.15;
          if (enemy.hull <= 0) {
            const def = ENEMY_KINDS[enemy.kind];
            state.gold += def.bounty;
            state.sunk += 1;
            if (p.crew < PLAYER.maxCrew) p.crew += 2;
            say(state, `Sunk a ${enemy.kind}! +${def.bounty} gold, +2 crew`);
          }
          return false;
        }
      }
    } else if (p.invuln <= 0 && Math.hypot(ball.x - p.x, ball.y - p.y) < p.radius + 3) {
      p.hull -= ball.damage;
      p.invuln = 0.5;
      if (state.rng() < 0.25 && p.crew > 2) p.crew -= 1;
      say(state, `Hit! Hull -${ball.damage}`);
      return false;
    }
    return true;
  });
}

function stepCargo(state, dt) {
  const p = state.player;
  for (const item of state.cargo) {
    item.x = clamp(item.x + item.vx * dt, 30, WORLD.width - 30);
    item.y = clamp(item.y + item.vy * dt, 30, WORLD.height - 30);
    item.bob += dt * 2;
    if (Math.hypot(item.x - p.x, item.y - p.y) < p.radius + 15) {
      item.taken = true;
      state.gold += SPAWN.cargoValue;
      if (p.cargo < PLAYER.maxCargo) p.cargo += 1;
      say(state, `Cargo! +${SPAWN.cargoValue} gold`);
    }
  }
  state.cargo = state.cargo.filter((item) => !item.taken);
}

function stepSpawns(state, dt) {
  state.enemyTimer -= dt;
  if (state.enemyTimer <= 0) {
    const cap = Math.min(SPAWN.maxEnemies, 2 + Math.floor(state.time / 45));
    if (state.enemies.length < cap) spawnEnemy(state);
    const every = Math.max(SPAWN.enemyEveryMin, SPAWN.enemyEvery * Math.pow(SPAWN.enemyRamp, state.time / 10));
    state.enemyTimer = every;
  }
  state.cargoTimer -= dt;
  if (state.cargoTimer <= 0) {
    if (state.cargo.length < SPAWN.maxCargo) spawnCargo(state);
    state.cargoTimer = SPAWN.cargoEvery;
  }
  if (state.time >= state.wind.gustAt) {
    state.wind.strength = range(state.rng, 0.55, 1.0);
    state.wind.angle += range(state.rng, -0.35, 0.35);
    state.wind.gustAt = state.time + WIND.gustEvery;
    say(state, 'The wind shifts!');
  }
  state.wind.angle += Math.sin(state.time * 0.05) * 0.002;
}

/** Advance the world one tick. Returns a bitmask of EVENT_* flags. */
export function stepWorld(state, input, dt) {
  if (state.over) return 0;
  let events = 0;
  state.time += dt;
  stepSpawns(state, dt);
  stepPlayer(state, input, dt);
  stepEnemies(state, dt);
  stepBalls(state, dt);
  stepCargo(state, dt);
  if (state.player.hull <= 0) {
    state.player.hull = 0;
    state.over = { reason: 'sunk' };
    events |= EVENT_OVER;
  } else if (state.gold >= SPAWN.legendGold) {
    state.over = { reason: 'legend' };
    events |= EVENT_OVER;
  }
  return events;
}
