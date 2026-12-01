// Rimba Corsair: everything the eye sees. Canvas 2D, one job per function:
// the sea and its chart marks, the ships, the cannon arc, the HUD panels,
// the minimap, and the title and end screens. It never changes the world.
import { WORLD, PALETTE, ISLANDS, PLAYER, ENEMY_KINDS, SPAWN } from './config.js';
import { makeRandom, clamp } from './random.js';
import { windFactor } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const decor = makeRandom(99);
const DEPTH_MARKS = [];
for (let i = 0; i < 26; i += 1) {
  DEPTH_MARKS.push({
    x: decor() * WORLD.width,
    y: decor() * WORLD.height,
    n: 3 + Math.floor(decor() * 22),
  });
}
const ROUTE = [
  [300, 300], [900, 700], [1600, 600], [2300, 900], [2900, 600],
  [2800, 1400], [2100, 1800], [1300, 1700], [500, 2000], [350, 1200],
];

export function cameraFor(state, viewW, viewH) {
  const p = state.player;
  const x = clamp(p.x - viewW / 2, 0, Math.max(0, WORLD.width - viewW));
  const y = clamp(p.y - viewH / 2, 0, Math.max(0, WORLD.height - viewH));
  return { x, y };
}

function drawSea(ctx, cam, viewW, viewH, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, PALETTE.seaLight);
  grad.addColorStop(0.55, PALETTE.sea);
  grad.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);
  // Chart grid, faint, so the sea reads as a charted one.
  ctx.strokeStyle = PALETTE.chartLine;
  ctx.lineWidth = 1;
  const step = 160;
  for (let gx = Math.floor(cam.x / step) * step; gx < cam.x + viewW; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx - cam.x, 0);
    ctx.lineTo(gx - cam.x, viewH);
    ctx.stroke();
  }
  for (let gy = Math.floor(cam.y / step) * step; gy < cam.y + viewH; gy += step) {
    ctx.beginPath();
    ctx.moveTo(0, gy - cam.y);
    ctx.lineTo(viewW, gy - cam.y);
    ctx.stroke();
  }
  // Swell: slow sine lines rolling across the water.
  ctx.strokeStyle = PALETTE.foam;
  ctx.lineWidth = 2;
  for (let row = 0; row < 5; row += 1) {
    const baseY = ((row * 173 + time * 12) % (viewH + 120)) - 60;
    ctx.beginPath();
    for (let x = 0; x <= viewW; x += 24) {
      const y = baseY + Math.sin(x * 0.012 + row * 2.1 + time * 0.7) * 9;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Depth soundings on the chart.
  ctx.fillStyle = 'rgba(232, 213, 163, 0.28)';
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'center';
  for (const mark of DEPTH_MARKS) {
    const sx = mark.x - cam.x;
    const sy = mark.y - cam.y;
    if (sx > -20 && sx < viewW + 20 && sy > -20 && sy < viewH + 20) {
      ctx.fillText(String(mark.n), sx, sy);
    }
  }
  // Dotted trade route across the chart.
  ctx.strokeStyle = 'rgba(232, 213, 163, 0.30)';
  ctx.setLineDash([2, 10]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ROUTE.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x - cam.x, y - cam.y); else ctx.lineTo(x - cam.x, y - cam.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  drawCompassRose(ctx, WORLD.width / 2 - cam.x, WORLD.height / 2 - cam.y, time);
}

function drawCompassRose(ctx, cx, cy, time) {
  if (cx < -120 || cx > 1400 || cy < -120 || cy > 840) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(232, 213, 163, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 64, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    const len = i % 2 === 0 ? 64 : 44;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(232, 213, 163, 0.5)';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -70);
  ctx.restore();
}

function drawIsland(ctx, island, cam, time) {
  const x = island.x - cam.x;
  const y = island.y - cam.y;
  if (x < -island.r - 40 || x > 1320 || y < -island.r - 40 || y > 760) return;
  ctx.save();
  ctx.translate(x, y);
  // Foam ring, breathing with the swell.
  ctx.strokeStyle = PALETTE.foam;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, island.r + 6 + Math.sin(time * 1.3) * 2, 0, Math.PI * 2);
  ctx.stroke();
  // Sand, then green heart, then palms.
  ctx.fillStyle = '#d9c184';
  ctx.beginPath();
  ctx.arc(0, 0, island.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4e7a3a';
  ctx.beginPath();
  ctx.arc(0, 0, island.r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f5d2a';
  const palms = Math.max(2, Math.floor(island.r / 34));
  for (let i = 0; i < palms; i += 1) {
    const a = (i / palms) * Math.PI * 2 + 0.7;
    const px = Math.cos(a) * island.r * 0.35;
    const py = Math.sin(a) * island.r * 0.35;
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCargo(ctx, item, cam, time) {
  const x = item.x - cam.x;
  const y = item.y - cam.y;
  if (x < -30 || x > 1310 || y < -30 || y > 750) return;
  const bob = Math.sin(item.bob + time) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  if (item.kind === 'barrel') {
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5d3a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#a9805a';
    ctx.fillRect(-10, -10, 20, 20);
    ctx.strokeStyle = '#6b4226';
    ctx.lineWidth = 2;
    ctx.strokeRect(-10, -10, 20, 20);
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(10, 10);
    ctx.moveTo(10, -10);
    ctx.lineTo(-10, 10);
    ctx.stroke();
  }
  ctx.restore();
}

function drawShip(ctx, x, y, angle, radius, sailColor, hullColor, flagColor, wake) {
  ctx.save();
  ctx.translate(x, y);
  if (wake > 0.05) {
    ctx.strokeStyle = 'rgba(220, 240, 235, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i += 1) {
      const wx = -Math.cos(angle) * (radius + i * 16);
      const wy = -Math.sin(angle) * (radius + i * 16);
      ctx.beginPath();
      ctx.arc(wx, wy, 4 + i * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.rotate(angle);
  const len = radius * 2.1;
  const wid = radius * 1.05;
  // Hull: pointed bow, rounded stern, wood with deck planks.
  ctx.fillStyle = hullColor;
  ctx.beginPath();
  ctx.moveTo(len / 2, 0);
  ctx.quadraticCurveTo(len * 0.28, wid / 2, -len * 0.42, wid * 0.42);
  ctx.quadraticCurveTo(-len / 2, 0, -len * 0.42, -wid * 0.42);
  ctx.quadraticCurveTo(len * 0.28, -wid / 2, len / 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.hullDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(233, 213, 163, 0.35)';
  ctx.lineWidth = 1;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-len * 0.3, i * wid * 0.22);
    ctx.lineTo(len * 0.3, i * wid * 0.22);
    ctx.stroke();
  }
  // Mast and billowing sail.
  ctx.strokeStyle = '#3a2412';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-len * 0.05, 0);
  ctx.lineTo(len * 0.05, 0);
  ctx.stroke();
  ctx.fillStyle = sailColor;
  ctx.beginPath();
  ctx.moveTo(-len * 0.02, -wid * 0.62);
  ctx.quadraticCurveTo(len * 0.22, -wid * 0.18, -len * 0.02, wid * 0.62);
  ctx.quadraticCurveTo(-len * 0.18, 0, -len * 0.02, -wid * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.sailShade;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Stern flag.
  ctx.fillStyle = flagColor;
  ctx.beginPath();
  ctx.moveTo(-len * 0.48, 0);
  ctx.lineTo(-len * 0.62, -6);
  ctx.lineTo(-len * 0.62, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBall(ctx, ball, cam) {
  const x = ball.x - cam.x;
  const y = ball.y - cam.y;
  if (x < -20 || x > 1300 || y < -20 || y > 740) return;
  ctx.fillStyle = ball.friendly ? '#f2c14e' : '#1d1d1d';
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(x - 1, y - 1, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawCannonArc(ctx, state, aim, viewW, viewH, cam) {
  const p = state.player;
  const px = p.x - cam.x;
  const py = p.y - cam.y;
  if (px < -80 || px > viewW + 80 || py < -80 || py > viewH + 80) return;
  const ready = p.reload <= 0;
  const alpha = ready ? 1 : 0.45;
  const range = PLAYER.cannonRange;
  const halfSpread = 0.16;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = PALETTE.arc;
  ctx.fillStyle = PALETTE.arcFill;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 7]);
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.arc(px, py, range, aim - halfSpread, aim + halfSpread);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  // Range ticks along the arc's edge.
  ctx.fillStyle = PALETTE.arc;
  for (let i = -2; i <= 2; i += 1) {
    const a = aim + (i * halfSpread) / 2;
    ctx.beginPath();
    ctx.arc(px + Math.cos(a) * range, py + Math.sin(a) * range, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!ready) {
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('reloading…', px + Math.cos(aim) * (range * 0.55), py + Math.sin(aim) * (range * 0.55));
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudBack;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
}

function drawHud(ctx, state, viewW, viewH, time) {
  const p = state.player;
  ctx.textAlign = 'left';
  // Crew and cargo panel, top left.
  panel(ctx, 14, 14, 238, 118);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('CREW & CARGO', 26, 36);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`Gold  ${state.gold}  /  ${SPAWN.legendGold}`, 26, 60);
  ctx.fillStyle = PALETTE.parchment;
  ctx.fillText(`Crew  ${p.crew} / ${PLAYER.maxCrew}`, 26, 82);
  ctx.fillText(`Cargo  ${p.cargo} / ${PLAYER.maxCargo} hold`, 26, 104);
  ctx.fillText(`Ships sunk  ${state.sunk}`, 26, 124);
  // Wind compass, top right.
  const cx = viewW - 62;
  const cy = 62;
  panel(ctx, viewW - 118, 14, 104, 104);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = PALETTE.parchment;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -36);
  ctx.fillText('S', 0, 48);
  ctx.fillText('W', -42, 4);
  ctx.fillText('E', 42, 4);
  const windDeg = state.wind.angle;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(windDeg) * 26, Math.sin(windDeg) * 26);
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(Math.cos(windDeg) * 26, Math.sin(windDeg) * 26, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.wind.strength > 0.85 ? 'Wind: strong' : state.wind.strength > 0.68 ? 'Wind: steady' : 'Wind: light', viewW - 66, 132);
  // Hull and sail bars, bottom left.
  panel(ctx, 14, viewH - 66, 260, 52);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '13px Georgia, serif';
  ctx.fillText('HULL', 24, viewH - 46);
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect(70, viewH - 56, 180, 12);
  ctx.fillStyle = p.hull > 50 ? PALETTE.good : p.hull > 25 ? PALETTE.gold : PALETTE.danger;
  ctx.fillRect(70, viewH - 56, 180 * (p.hull / PLAYER.hull), 12);
  ctx.fillStyle = PALETTE.parchment;
  ctx.fillText('SAIL', 24, viewH - 26);
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect(70, viewH - 36, 180, 12);
  ctx.fillStyle = PALETTE.sail;
  ctx.fillRect(70, viewH - 36, 180 * p.sail, 12);
  // Speed and wind-aid readout, bottom centre.
  const factor = windFactor(p.angle, state.wind);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '13px Georgia, serif';
  ctx.fillText(
    factor > 1 ? 'With the wind — full speed' : factor < 0.75 ? 'Against the wind — slow going' : 'Quarter wind',
    viewW / 2, viewH - 22,
  );
  // Transient message.
  if (state.message && time - state.messageAt < 3) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(state.message, viewW / 2, 168);
  }
  drawMinimap(ctx, state, viewW, viewH);
}

function drawMinimap(ctx, state, viewW, viewH) {
  const mw = 216;
  const mh = 162;
  const x0 = viewW - mw - 14;
  const y0 = viewH - mh - 14;
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  panel(ctx, x0, y0, mw, mh);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, mw, mh);
  ctx.clip();
  ctx.fillStyle = '#123f4d';
  ctx.fillRect(x0, y0, mw, mh);
  for (const island of ISLANDS) {
    ctx.fillStyle = '#d9c184';
    ctx.beginPath();
    ctx.arc(x0 + island.x * sx, y0 + island.y * sy, Math.max(2, island.r * sx), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const item of state.cargo) {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(x0 + item.x * sx, y0 + item.y * sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const enemy of state.enemies) {
    ctx.fillStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.arc(x0 + enemy.x * sx, y0 + enemy.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const p = state.player;
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(x0 + p.x * sx, y0 + p.y * sy);
  ctx.rotate(p.angle);
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('CHART', x0 + 6, y0 + 13);
}

function drawWorldFrame(ctx, state, aim, viewW, viewH, time) {
  const cam = cameraFor(state, viewW, viewH);
  drawSea(ctx, cam, viewW, viewH, time);
  for (const island of ISLANDS) drawIsland(ctx, island, cam, time);
  for (const item of state.cargo) drawCargo(ctx, item, cam, time);
  for (const enemy of state.enemies) {
    const def = ENEMY_KINDS[enemy.kind];
    drawShip(
      ctx, enemy.x - cam.x, enemy.y - cam.y, enemy.angle, enemy.radius,
      def.sail, '#3d2b1f', '#e74c3c', enemy.speed / def.speed,
    );
    if (enemy.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(enemy.x - cam.x, enemy.y - cam.y, enemy.radius + 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Enemy hull bar.
    ctx.fillStyle = '#3a2a1c';
    ctx.fillRect(enemy.x - cam.x - 22, enemy.y - cam.y - enemy.radius - 14, 44, 5);
    ctx.fillStyle = PALETTE.danger;
    ctx.fillRect(enemy.x - cam.x - 22, enemy.y - cam.y - enemy.radius - 14, 44 * (enemy.hull / enemy.maxHull), 5);
  }
  for (const ball of state.balls) drawBall(ctx, ball, cam);
  const p = state.player;
  drawShip(
    ctx, p.x - cam.x, p.y - cam.y, p.angle, p.radius,
    PALETTE.sail, PALETTE.hullWood, PALETTE.gold, p.speed / PLAYER.maxSpeed,
  );
  if (p.invuln > 0 && Math.floor(time * 8) % 2 === 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawCannonArc(ctx, state, aim, viewW, viewH, cam);
}

/** Draw one frame. `screen` is title, play or over; `aim` is the broadside angle to draw the arc along. */
export function drawFrame(ctx, state, screen, aim, viewW, viewH, time) {
  ctx.clearRect(0, 0, viewW, viewH);
  if (screen === SCREEN_TITLE) {
    drawWorldFrame(ctx, state, aim, viewW, viewH, time);
    ctx.fillStyle = 'rgba(8, 24, 30, 0.55)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 76px Georgia, serif';
    ctx.fillText('RIMBA CORSAIR', viewW / 2, 218);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText('A pirate game of wind, cargo and cannon', viewW / 2, 262);
    ctx.font = '19px Georgia, serif';
    ctx.fillText('Sail with the wind · Sink the red sails · Fill the hold with gold', viewW / 2, 320);
    ctx.font = '17px Georgia, serif';
    ctx.fillText('Steer  A / D  or  ← / →      Trim sail  W / S  or  ↑ / ↓', viewW / 2, 396);
    ctx.fillText('Fire broadside  SPACE  or  click the mouse toward a side', viewW / 2, 424);
    ctx.fillText('Reach 500 gold to become a Legend of the Rimba Sea', viewW / 2, 452);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('Press ENTER or click to set sail', viewW / 2, 520);
    ctx.fillStyle = 'rgba(232, 213, 163, 0.7)';
    ctx.font = '14px Georgia, serif';
    ctx.fillText('Rimba Corsair — an original game, drawn and written for make.fun', viewW / 2, 668);
    return;
  }
  drawWorldFrame(ctx, state, aim, viewW, viewH, time);
  drawHud(ctx, state, viewW, viewH, time);
  if (screen === SCREEN_OVER) {
    ctx.fillStyle = 'rgba(8, 20, 26, 0.72)';
    ctx.fillRect(0, 0, viewW, viewH);
    const won = state.over && state.over.reason === 'legend';
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? PALETTE.gold : PALETTE.danger;
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText(won ? 'LEGEND OF THE SEA' : 'SUNK!', viewW / 2, 210);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '20px Georgia, serif';
    ctx.fillText(
      won ? 'Five hundred gold in the hold — the Rimba Sea is yours.' : 'Your hull gave out under the enemy guns.',
      viewW / 2, 258,
    );
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`Gold  ${state.gold}`, viewW / 2, 330);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '20px Georgia, serif';
    ctx.fillText(`Ships sunk  ${state.sunk}`, viewW / 2, 366);
    ctx.fillText(`Time at sea  ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`, viewW / 2, 396);
    ctx.fillText(`Crew aboard  ${state.player.crew}`, viewW / 2, 426);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('Press R or click to sail again', viewW / 2, 500);
  }
}
