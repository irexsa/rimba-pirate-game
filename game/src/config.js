// Rimba Corsair: tuning, palette and world constants. One job: the numbers
// every other module reads, so balancing the game means editing this file.
export const WORLD = { width: 3200, height: 2400 };

export const VIEW = { width: 1280, height: 720 };

export const PLAYER = {
  radius: 26,
  hull: 100,
  crew: 8,
  maxCrew: 20,
  turnRate: 1.7,
  accel: 46,
  maxSpeed: 178,
  sailStep: 0.55,
  cargoSlow: 0.025,
  maxCargo: 12,
  reloadBase: 1.55,
  reloadPerCrew: 0.045,
  reloadMin: 0.65,
  cannonRange: 360,
  cannonSpeed: 540,
  cannonDamage: 14,
  ballsPerShot: 3,
  spread: 0.07,
};

export const ENEMY_KINDS = {
  sloop: { radius: 20, hull: 30, speed: 152, bounty: 25, ballDamage: 6, reload: 3.0, range: 330, sail: '#c0392b' },
  frigate: { radius: 24, hull: 55, speed: 122, bounty: 45, ballDamage: 8, reload: 2.6, range: 350, sail: '#a93226' },
  galleon: { radius: 30, hull: 105, speed: 92, bounty: 90, ballDamage: 10, reload: 3.2, range: 380, sail: '#7b241c' },
};

export const WIND = {
  startAngle: -0.6,
  startStrength: 0.8,
  drift: 0.05,
  gustEvery: 14,
  withWind: 1.22,
  againstWind: 0.5,
};

export const SPAWN = {
  firstEnemyAt: 6,
  enemyEvery: 7.5,
  enemyEveryMin: 3.6,
  enemyRamp: 0.985,
  maxEnemies: 5,
  cargoEvery: 4.5,
  maxCargo: 8,
  cargoValue: 8,
  legendGold: 500,
};

export const ISLANDS = [
  { x: 420, y: 380, r: 110 },
  { x: 1150, y: 300, r: 80 },
  { x: 2100, y: 420, r: 130 },
  { x: 2850, y: 700, r: 95 },
  { x: 620, y: 1250, r: 90 },
  { x: 1650, y: 1150, r: 120 },
  { x: 2600, y: 1500, r: 85 },
  { x: 900, y: 1980, r: 125 },
  { x: 2050, y: 2050, r: 100 },
  { x: 2950, y: 1950, r: 70 },
];

export const PALETTE = {
  seaDeep: '#0a3542',
  sea: '#0e4d5c',
  seaLight: '#12707f',
  foam: 'rgba(220, 240, 235, 0.35)',
  chartLine: 'rgba(232, 213, 163, 0.10)',
  parchment: '#e8d5a3',
  parchmentDark: '#c9b183',
  ink: '#2b2118',
  gold: '#f2c14e',
  hullWood: '#6b4226',
  hullDark: '#4a2c17',
  deck: '#a9805a',
  sail: '#f4ead2',
  sailShade: '#d9c9a3',
  enemySail: '#c0392b',
  arc: 'rgba(242, 193, 78, 0.85)',
  arcFill: 'rgba(242, 193, 78, 0.10)',
  danger: '#e74c3c',
  good: '#7ec850',
  hudBack: 'rgba(20, 28, 26, 0.72)',
  hudLine: 'rgba(232, 213, 163, 0.35)',
};
