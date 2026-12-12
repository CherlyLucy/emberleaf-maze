// All drawing. The garden is drawn as extruded hedge-stone walls over a
// chequered moss floor, lit by the keeper's lantern: the maze stays readable
// at the edges but glows warm near the player. The right rail is the map
// that fills in as you explore, plus the run's numbers.

import { BOARD, DISPLAY_FONT, FONT, PALETTE, RAIL, STAGE } from './config.js';
import { cellHash } from './random.js';
import { formatTime, gradeFor } from './world.js';

export const SCREEN = {
  TITLE: 'title', PLAY: 'play', PAUSE: 'pause',
  CLEAR: 'clear', OVER: 'over', VICTORY: 'victory',
};

export function buttonRects(screen) {
  const cx = STAGE.width / 2;
  if (screen === SCREEN.TITLE) {
    return [
      { id: 'start', label: '▶  Begin Garden I', x: cx - 170, y: 512, w: 340, h: 56, primary: true },
      { id: 'garden2', label: 'Garden II', x: cx - 170, y: 582, w: 162, h: 42 },
      { id: 'garden3', label: 'Garden III', x: cx + 8, y: 582, w: 162, h: 42 },
    ];
  }
  if (screen === SCREEN.PAUSE) {
    return [
      { id: 'resume', label: 'Resume', x: cx - 150, y: 356, w: 300, h: 50, primary: true },
      { id: 'restart', label: 'Restart garden', x: cx - 150, y: 418, w: 300, h: 46 },
      { id: 'title', label: 'Back to title', x: cx - 150, y: 476, w: 300, h: 46 },
    ];
  }
  if (screen === SCREEN.CLEAR) {
    return [
      { id: 'next', label: 'Next garden  →', x: cx - 160, y: 520, w: 320, h: 54, primary: true },
      { id: 'replay', label: 'Replay for a better grade', x: cx - 160, y: 586, w: 320, h: 42 },
    ];
  }
  if (screen === SCREEN.OVER) {
    return [
      { id: 'retry', label: 'Light the lantern again', x: cx - 170, y: 486, w: 340, h: 54, primary: true },
      { id: 'title', label: 'Back to title', x: cx - 170, y: 552, w: 340, h: 42 },
    ];
  }
  if (screen === SCREEN.VICTORY) {
    return [
      { id: 'again', label: 'Play again from Garden I', x: cx - 180, y: 530, w: 360, h: 54, primary: true },
      { id: 'title', label: 'Back to title', x: cx - 180, y: 596, w: 360, h: 42 },
    ];
  }
  return [];
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panel(ctx, x, y, w, h, r = 16) {
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, { size = 16, colour = PALETTE.ink, align = 'left', font = FONT, weight = 600, spacing = 0 } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function heart(ctx, x, y, s, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-11, -3, -7, -12, 0, -6);
  ctx.bezierCurveTo(7, -12, 11, -3, 0, 6);
  ctx.fillStyle = filled ? PALETTE.heart : 'rgba(255,143,163,0.22)';
  ctx.fill();
  if (filled) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(-3.4, -5.4, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function shardIcon(ctx, x, y, s, filled, spin = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.quadraticCurveTo(7, -2, 5, 6);
  ctx.quadraticCurveTo(2, 11, -3, 8);
  ctx.quadraticCurveTo(-8, 2, -5, -5);
  ctx.quadraticCurveTo(-2, -9, 0, -11);
  ctx.fillStyle = filled ? PALETTE.shard : 'rgba(126,240,212,0.18)';
  ctx.fill();
  if (filled) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(-1.6, -3.4, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function keyIcon(ctx, x, y, s, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.scale(s, s);
  ctx.strokeStyle = filled ? PALETTE.gold : 'rgba(255,200,87,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-6, 0, 5.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.lineTo(12, 0);
  ctx.moveTo(8, 0);
  ctx.lineTo(8, 5);
  ctx.moveTo(12, 0);
  ctx.lineTo(12, 6);
  ctx.stroke();
  ctx.restore();
}

function gemIcon(ctx, x, y, s, phase = 0) {
  const bob = Math.sin(phase) * 1.6;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(6, -1);
  ctx.lineTo(0, 9);
  ctx.lineTo(-6, -1);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, -8, 0, 9);
  grad.addColorStop(0, '#c9f6ff');
  grad.addColorStop(0.5, PALETTE.gem);
  grad.addColorStop(1, '#1d8fb8');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-6, -1);
  ctx.lineTo(6, -1);
  ctx.moveTo(0, -8);
  ctx.lineTo(0, 9);
  ctx.stroke();
  ctx.restore();
}

function drawBackdrop(ctx, world, clock) {
  const g = world.garden;
  const grad = ctx.createLinearGradient(0, 0, 0, STAGE.height);
  grad.addColorStop(0, g.sky[0]);
  grad.addColorStop(1, g.sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  // Distant stars / spores.
  for (let i = 0; i < 90; i += 1) {
    const x = cellHash(i, 7, 3) * STAGE.width;
    const y = cellHash(i, 13, 5) * STAGE.height;
    const tw = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(clock * 1.3 + i));
    ctx.fillStyle = `rgba(255,240,200,${0.16 * tw})`;
    ctx.beginPath();
    ctx.arc(x, y, cellHash(i, 21, 9) * 1.6 + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFloor(ctx, world) {
  const g = world.garden;
  rr(ctx, BOARD.x - 10, BOARD.y - 10, BOARD.width + 20, BOARD.height + 20, 18);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,87,0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.save();
  rr(ctx, BOARD.x, BOARD.y, BOARD.width, BOARD.height, 10);
  ctx.clip();
  for (const cell of world.maze.cells) {
    const x = BOARD.x + cell.x * world.cellW;
    const y = BOARD.y + cell.y * world.cellH;
    ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? g.floorA : g.floorB;
    ctx.fillRect(x, y, world.cellW + 1, world.cellH + 1);
    // Stone speckles and the odd fallen leaf, fixed per cell.
    for (let i = 0; i < 3; i += 1) {
      const hx = cellHash(cell.x * 3 + i, cell.y, 31);
      const hy = cellHash(cell.x, cell.y * 3 + i, 47);
      ctx.fillStyle = i === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.13)';
      ctx.beginPath();
      ctx.arc(x + hx * world.cellW, y + hy * world.cellH, 1.4 + hx * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (cellHash(cell.x, cell.y, 77) > 0.86) {
      ctx.save();
      ctx.translate(x + world.cellW * 0.72, y + world.cellH * 0.3);
      ctx.rotate(cellHash(cell.x, cell.y, 78) * 3);
      ctx.fillStyle = 'rgba(255,183,3,0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.6, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (!world.explored.has(cell)) {
      ctx.fillStyle = 'rgba(4,12,16,0.34)';
      ctx.fillRect(x, y, world.cellW + 1, world.cellH + 1);
    }
  }

  // Breadcrumb trail: where the lantern has been.
  for (const dot of world.trail) {
    const a = Math.max(0, 0.34 * (1 - dot.age / 7));
    ctx.fillStyle = `rgba(255,209,102,${a})`;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Click-to-walk path preview.
  if (world.path && world.path.length > 0) {
    ctx.strokeStyle = 'rgba(255,227,163,0.75)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([2, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(world.player.x, world.player.y);
    for (const cell of world.path) {
      const c = world.cellCentre(cell.x, cell.y);
      ctx.lineTo(c.x, c.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    const end = world.cellCentre(world.path[world.path.length - 1].x, world.path[world.path.length - 1].y);
    ctx.strokeStyle = 'rgba(255,227,163,0.9)';
    ctx.beginPath();
    ctx.arc(end.x, end.y, 7 + Math.sin(world.time * 6) * 1.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawExit(ctx, world, clock) {
  const c = world.cellCentre(world.exit.x, world.exit.y);
  const open = world.gateOpen;
  const w = Math.min(world.cellW, world.cellH) * 0.92;
  const h = Math.min(world.cellW, world.cellH) * 1.02;
  ctx.save();
  ctx.translate(c.x, c.y);
  if (open) {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, w * 1.5);
    glow.addColorStop(0, 'rgba(255,209,102,0.55)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-w * 1.5, -w * 1.5, w * 3, w * 3);
  }
  // Portal swirl inside the arch.
  ctx.beginPath();
  ctx.moveTo(-w / 2, h / 2);
  ctx.lineTo(-w / 2, -h * 0.08);
  ctx.quadraticCurveTo(0, -h * 0.78, w / 2, -h * 0.08);
  ctx.lineTo(w / 2, h / 2);
  ctx.closePath();
  const portal = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  if (open) {
    portal.addColorStop(0, '#fff3c4');
    portal.addColorStop(0.55, '#ffc857');
    portal.addColorStop(1, '#e07b39');
  } else {
    portal.addColorStop(0, '#33424e');
    portal.addColorStop(1, '#141e28');
  }
  ctx.fillStyle = portal;
  ctx.fill();
  if (open) {
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 3; i += 1) {
      ctx.strokeStyle = `rgba(255,255,255,${0.34 - i * 0.08})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, w * (0.16 + i * 0.13), clock * (1.4 + i * 0.5), clock * (1.4 + i * 0.5) + 3.6);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Stone pillars and lintel.
  ctx.fillStyle = open ? '#8a6b42' : '#4a5560';
  ctx.fillRect(-w / 2 - 4, -h * 0.18, 7, h * 0.68);
  ctx.fillRect(w / 2 - 3, -h * 0.18, 7, h * 0.68);
  ctx.strokeStyle = open ? '#ffd166' : '#6b7a88';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 1, h / 2);
  ctx.lineTo(-w / 2 - 1, -h * 0.08);
  ctx.quadraticCurveTo(0, -h * 0.82, w / 2 + 1, -h * 0.08);
  ctx.lineTo(w / 2 + 1, h / 2);
  ctx.stroke();
  if (!open) {
    // Padlock.
    ctx.fillStyle = '#c8d2dc';
    rr(ctx, -7, -2, 14, 12, 3);
    ctx.fill();
    ctx.strokeStyle = '#c8d2dc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -2, 5.5, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#22303c';
    ctx.beginPath();
    ctx.arc(0, 3.4, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  text(ctx, open ? 'EXIT — OPEN' : 'EXIT', Math.max(BOARD.x + 34, Math.min(BOARD.x + BOARD.width - 34, c.x)), Math.max(BOARD.y + 10, c.y - h * 0.72), {
    size: 12, colour: open ? PALETTE.goldBright : PALETTE.muted, align: 'center', weight: 800, spacing: 1.5,
  });
}

function drawPickups(ctx, world, clock) {
  for (const gem of world.gems) {
    if (gem.taken) continue;
    const glow = ctx.createRadialGradient(gem.x, gem.y, 1, gem.x, gem.y, 18);
    glow.addColorStop(0, 'rgba(110,231,255,0.32)');
    glow.addColorStop(1, 'rgba(110,231,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(gem.x - 18, gem.y - 18, 36, 36);
    gemIcon(ctx, gem.x, gem.y, 0.92, clock * 2.4 + gem.phase);
  }
  for (const shard of world.shards) {
    if (shard.taken) continue;
    const pulse = 1 + Math.sin(clock * 3 + shard.phase) * 0.1;
    const glow = ctx.createRadialGradient(shard.x, shard.y, 1, shard.x, shard.y, 30);
    glow.addColorStop(0, 'rgba(126,240,212,0.42)');
    glow.addColorStop(1, 'rgba(126,240,212,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(shard.x - 30, shard.y - 30, 60, 60);
    shardIcon(ctx, shard.x, shard.y + Math.sin(clock * 2 + shard.phase) * 2.4, 1.35 * pulse, true, Math.sin(clock * 1.6 + shard.phase) * 0.24);
  }
  if (!world.key.taken) {
    const { x, y } = world.key;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, 32);
    glow.addColorStop(0, 'rgba(255,200,87,0.5)');
    glow.addColorStop(1, 'rgba(255,200,87,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 32, y - 32, 64, 64);
    keyIcon(ctx, x, y + Math.sin(clock * 2.2) * 2.6, 1.5, true);
    text(ctx, 'SUN KEY', x, y - 26, { size: 10.5, colour: PALETTE.goldBright, align: 'center', weight: 800, spacing: 1.4 });
  }
}

function drawWalls(ctx, world) {
  const g = world.garden;
  const t = world.wallT;
  const segments = [];
  for (const cell of world.maze.cells) {
    const x = BOARD.x + cell.x * world.cellW;
    const y = BOARD.y + cell.y * world.cellH;
    if (cell.walls.n) segments.push({ x: x - t / 2, y: y - t / 2, w: world.cellW + t, h: t, seed: cell.x * 31 + cell.y });
    if (cell.y === world.garden.rows - 1 && cell.walls.s) {
      segments.push({ x: x - t / 2, y: y + world.cellH - t / 2, w: world.cellW + t, h: t, seed: cell.x * 37 + 9 });
    }
    if (cell.walls.w) segments.push({ x: x - t / 2, y: y - t / 2, w: t, h: world.cellH + t, seed: cell.x + cell.y * 41 });
    if (cell.x === world.garden.cols - 1 && cell.walls.e) {
      segments.push({ x: x + world.cellW - t / 2, y: y - t / 2, w: t, h: world.cellH + t, seed: cell.y * 43 + 4 });
    }
  }
  ctx.save();
  rr(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.width + 12, BOARD.height + 12, 12);
  ctx.clip();
  // Extruded faces first, then lit tops, so walls read as raised hedges.
  for (const s of segments) {
    rr(ctx, s.x, s.y + t * 0.72, s.w, s.h, t * 0.42);
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fill();
    rr(ctx, s.x, s.y + t * 0.34, s.w, s.h, t * 0.42);
    ctx.fillStyle = g.wallFace;
    ctx.fill();
  }
  for (const s of segments) {
    const grad = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
    grad.addColorStop(0, g.wallEdge);
    grad.addColorStop(0.45, g.wallTop);
    grad.addColorStop(1, g.wallFace);
    rr(ctx, s.x, s.y, s.w, s.h, t * 0.46);
    ctx.fillStyle = grad;
    ctx.fill();
    // Moss tufts along the top.
    const horizontal = s.w > s.h;
    const length = horizontal ? s.w : s.h;
    const tufts = Math.max(1, Math.floor(length / 15));
    for (let i = 0; i < tufts; i += 1) {
      const f = (i + 0.5) / tufts + (cellHash(s.seed, i, 3) - 0.5) * 0.12;
      const mx = horizontal ? s.x + f * s.w : s.x + s.w / 2 + (cellHash(s.seed, i, 4) - 0.5) * t * 0.5;
      const my = horizontal ? s.y + s.h / 2 + (cellHash(s.seed, i, 5) - 0.5) * t * 0.5 : s.y + f * s.h;
      ctx.fillStyle = g.moss;
      ctx.globalAlpha = 0.5 + cellHash(s.seed, i, 6) * 0.45;
      ctx.beginPath();
      ctx.arc(mx, my, t * (0.2 + cellHash(s.seed, i, 7) * 0.16), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

function drawWisp(ctx, wisp, clock) {
  const bob = Math.sin(clock * 3.2 + wisp.phase) * 3;
  const x = wisp.x;
  const y = wisp.y + bob;
  const r = wisp.radius;
  const glow = ctx.createRadialGradient(x, y, 1, x, y, r * 3.1);
  glow.addColorStop(0, wisp.mode === 'chase' ? 'rgba(255,107,107,0.42)' : 'rgba(199,146,255,0.4)');
  glow.addColorStop(1, 'rgba(199,146,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 3.1, y - r * 3.1, r * 6.2, r * 6.2);
  ctx.save();
  ctx.translate(x, y);
  // Flame body with a wavy tail.
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.45);
  ctx.quadraticCurveTo(r * 1.05, -r * 0.5, r * 0.86, r * 0.45);
  for (let i = 0; i < 4; i += 1) {
    const fx = r * 0.86 - (i + 0.5) * (r * 1.72 / 4);
    ctx.quadraticCurveTo(fx, r * (1.05 + 0.24 * Math.sin(clock * 7 + wisp.phase + i * 1.7)), fx - r * 0.43, r * 0.55);
  }
  ctx.quadraticCurveTo(-r * 1.05, -r * 0.5, 0, -r * 1.45);
  const body = ctx.createLinearGradient(0, -r * 1.45, 0, r);
  body.addColorStop(0, '#e9d5ff');
  body.addColorStop(0.5, PALETTE.wisp);
  body.addColorStop(1, '#7c3aed');
  ctx.fillStyle = body;
  ctx.fill();
  // Eyes: round when patrolling, angled when chasing.
  const chase = wisp.mode === 'chase';
  ctx.fillStyle = '#2a1450';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * r * 0.36, -r * 0.18, r * 0.16, r * (chase ? 0.1 : 0.22), side * (chase ? -0.5 : 0), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, r * 0.34, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  if (chase) {
    text(ctx, '!', 0, -r * 2.05, { size: 19, colour: PALETTE.danger, align: 'center', weight: 900 });
  }
  ctx.restore();
}

function drawPlayer(ctx, world, clock) {
  const p = world.player;
  const flicker = p.invulnerable > 0 && Math.floor(clock * 14) % 2 === 0;
  ctx.save();
  ctx.globalAlpha = flicker ? 0.35 : 1;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + p.radius * 0.95, p.radius * 0.92, p.radius * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 2.2 : Math.sin(clock * 2) * 0.8;
  const sway = p.moving ? Math.sin(p.walkPhase) * 0.07 : 0;
  ctx.translate(p.x, p.y - bob);
  ctx.rotate(sway);
  ctx.scale(p.facing, 1);
  const r = p.radius;
  // Cloak.
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.5);
  ctx.quadraticCurveTo(r * 1.05, -r * 0.7, r * 0.92, r * 0.95);
  ctx.quadraticCurveTo(0, r * 0.62, -r * 0.92, r * 0.95);
  ctx.quadraticCurveTo(-r * 1.05, -r * 0.7, 0, -r * 1.5);
  const cloak = ctx.createLinearGradient(0, -r * 1.5, 0, r);
  cloak.addColorStop(0, '#2a9d8f');
  cloak.addColorStop(1, '#14524e');
  ctx.fillStyle = cloak;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-r * 0.92, r * 0.95);
  ctx.quadraticCurveTo(0, r * 0.62, r * 0.92, r * 0.95);
  ctx.stroke();
  // Hood and face.
  ctx.beginPath();
  ctx.arc(0, -r * 0.92, r * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = '#1d6f66';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(r * 0.1, -r * 0.86, r * 0.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c9a0';
  ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath();
  ctx.arc(r * 0.28, -r * 0.92, r * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(38,50,56,0.7)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(r * 0.24, -r * 0.72, r * 0.18, 0.15, Math.PI - 0.6);
  ctx.stroke();
  // Scarf.
  ctx.fillStyle = '#e76f51';
  rr(ctx, -r * 0.58, -r * 0.42, r * 1.16, r * 0.3, r * 0.15);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-r * 0.5, -r * 0.16);
  ctx.quadraticCurveTo(-r * (1.15 + 0.18 * Math.sin(clock * 5)), r * 0.18, -r * 0.95, r * 0.52);
  ctx.quadraticCurveTo(-r * 0.55, r * 0.3, -r * 0.28, -r * 0.1);
  ctx.closePath();
  ctx.fill();
  // Lantern arm.
  const swing = Math.sin(p.walkPhase * 0.9 + clock * 1.2) * 0.16;
  ctx.save();
  ctx.translate(r * 0.78, -r * 0.1);
  ctx.rotate(swing);
  ctx.strokeStyle = '#8a6b42';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(r * 0.52, r * 0.3);
  ctx.stroke();
  ctx.translate(r * 0.56, r * 0.42);
  const lampGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2.6);
  lampGlow.addColorStop(0, 'rgba(255,209,102,0.65)');
  lampGlow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(-r * 2.6, -r * 2.6, r * 5.2, r * 5.2);
  ctx.fillStyle = '#3d2c17';
  rr(ctx, -r * 0.34, -r * 0.42, r * 0.68, r * 0.86, 3);
  ctx.fill();
  const flame = ctx.createRadialGradient(0, 0, 0.5, 0, 0, r * 0.34);
  flame.addColorStop(0, '#fff8e1');
  flame.addColorStop(0.6, '#ffd166');
  flame.addColorStop(1, '#e07b39');
  ctx.fillStyle = flame;
  rr(ctx, -r * 0.24, -r * 0.3, r * 0.48, r * 0.62, 3);
  ctx.fill();
  ctx.strokeStyle = '#8a6b42';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -r * 0.42, r * 0.2, Math.PI, 0);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawLanternLight(ctx, world, clock) {
  const p = world.player;
  const radius = 330 + Math.sin(clock * 2.3) * 10;
  const grad = ctx.createRadialGradient(p.x, p.y, radius * 0.24, p.x, p.y, radius * 1.65);
  grad.addColorStop(0, 'rgba(255,214,140,0.10)');
  grad.addColorStop(0.42, 'rgba(6,18,24,0)');
  grad.addColorStop(1, 'rgba(3,10,16,0.46)');
  ctx.save();
  rr(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.width + 12, BOARD.height + 12, 12);
  ctx.clip();
  ctx.fillStyle = grad;
  ctx.fillRect(BOARD.x - 6, BOARD.y - 6, BOARD.width + 12, BOARD.height + 12);
  // Fireflies drifting over the hedges.
  for (const fly of world.fireflies) {
    const x = fly.x + Math.sin(clock * fly.speed + fly.phase) * 16;
    const y = fly.y + Math.cos(clock * fly.speed * 0.8 + fly.phase * 1.7) * 12;
    const a = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(clock * 2.1 + fly.phase * 3));
    ctx.fillStyle = `rgba(255,230,150,${a})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHud(ctx, world, view) {
  panel(ctx, 24, 16, STAGE.width - 48, 66, 16);
  text(ctx, 'EMBERLEAF MAZE', 44, 38, { size: 21, font: DISPLAY_FONT, weight: 700, colour: PALETTE.goldBright, spacing: 2.2 });
  text(ctx, world.garden.name, 44, 63, { size: 13.5, colour: PALETTE.muted, weight: 600 });

  const stats = [
    { label: 'TIME', value: formatTime(world.time), colour: PALETTE.ink },
    { label: 'STEPS', value: String(world.steps), colour: PALETTE.ink },
    { label: 'SCORE', value: world.score.toLocaleString('en-US'), colour: PALETTE.goldBright },
    { label: 'MAP', value: `${world.exploredPercent}%`, colour: PALETTE.shard },
  ];
  let x = 470;
  for (const stat of stats) {
    text(ctx, stat.label, x, 34, { size: 10.5, colour: PALETTE.dim, weight: 800, spacing: 1.6 });
    text(ctx, stat.value, x, 60, { size: 23, colour: stat.colour, weight: 800 });
    x += stat.label === 'SCORE' ? 132 : 104;
  }

  // Hearts, shards, key, dash on the right of the bar.
  for (let i = 0; i < 3; i += 1) heart(ctx, 922 + i * 30, 42, 1.25, i < world.player.hearts);
  for (let i = 0; i < world.garden.shards; i += 1) {
    shardIcon(ctx, 1032 + i * 27, 42, 1.05, i < world.shardsGot, Math.sin(view.clock * 2 + i) * 0.12);
  }
  keyIcon(ctx, 1032 + world.garden.shards * 27 + 16, 42, 1.15, world.hasKey);
  const dashReady = world.player.dashCooldown <= 0;
  text(ctx, dashReady ? 'DASH READY' : 'dash…', 922, 68, {
    size: 10.5, colour: dashReady ? PALETTE.gold : PALETTE.dim, weight: 800, spacing: 1.4,
  });
  text(ctx, view.muted ? 'M · sound off' : 'M · sound on', 1236, 68, {
    size: 11, colour: PALETTE.dim, align: 'right', weight: 600,
  });
}

function drawRail(ctx, world, view) {
  panel(ctx, RAIL.x, RAIL.y, RAIL.width, RAIL.height, 16);
  const innerX = RAIL.x + 18;
  const innerW = RAIL.width - 36;
  text(ctx, 'GARDEN MAP', innerX, RAIL.y + 26, { size: 14, colour: PALETTE.goldBright, weight: 800, spacing: 2.4 });
  text(ctx, `${world.exploredPercent}% explored`, RAIL.x + RAIL.width - 18, RAIL.y + 26, {
    size: 12.5, colour: PALETTE.shard, align: 'right', weight: 700,
  });

  // The filling map: only explored cells are inked in.
  const mapY = RAIL.y + 46;
  const cell = Math.min(innerW / world.garden.cols, 252 / world.garden.rows);
  const mapW = cell * world.garden.cols;
  const mapH = cell * world.garden.rows;
  const mapX = RAIL.x + (RAIL.width - mapW) / 2;
  rr(ctx, mapX - 7, mapY - 7, mapW + 14, mapH + 14, 10);
  ctx.fillStyle = 'rgba(5,16,20,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,87,0.22)';
  ctx.stroke();
  for (const c of world.maze.cells) {
    if (!world.explored.has(c)) continue;
    const x = mapX + c.x * cell;
    const y = mapY + c.y * cell;
    ctx.fillStyle = (c.x + c.y) % 2 === 0 ? 'rgba(87,167,115,0.34)' : 'rgba(87,167,115,0.24)';
    ctx.fillRect(x, y, cell, cell);
    ctx.strokeStyle = 'rgba(190,242,214,0.72)';
    ctx.lineWidth = Math.max(1.1, cell * 0.14);
    ctx.beginPath();
    if (c.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
    if (c.walls.s) { ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); }
    if (c.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
    if (c.walls.e) { ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); }
    ctx.stroke();
  }
  const dot = (cellPos, colour, r = 3.4) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(mapX + (cellPos.x + 0.5) * cell, mapY + (cellPos.y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const shard of world.shards) if (!shard.taken && world.explored.has(shard.cell)) dot(shard.cell, PALETTE.shard, 3);
  if (!world.key.taken && world.explored.has(world.key.cell)) dot(world.key.cell, PALETTE.gold, 3.4);
  if (world.explored.has(world.exit) || world.gateOpen) {
    dot(world.exit, world.gateOpen ? '#ffe3a3' : '#ffb703', 4.4);
    ctx.strokeStyle = 'rgba(255,227,163,0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(mapX + (world.exit.x + 0.5) * cell, mapY + (world.exit.y + 0.5) * cell, 7 + Math.sin(view.clock * 4) * 1.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  const pc = world.playerCell();
  dot(pc, '#ffffff', 4);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mapX + (pc.x + 0.5) * cell, mapY + (pc.y + 0.5) * cell, 6.4, 0, Math.PI * 2);
  ctx.stroke();

  let y = mapY + mapH + 34;
  text(ctx, 'OBJECTIVE', innerX, y, { size: 11, colour: PALETTE.dim, weight: 800, spacing: 2 });
  y += 24;
  const objective = world.objective().replace('Objective: ', '');
  wrapText(ctx, objective, innerX, y, innerW, 19, { size: 14.5, colour: PALETTE.ink, weight: 600 });
  y += objective.length > 52 ? 62 : 42;

  const rows = [
    ['Moon shards', `${world.shardsGot} / ${world.garden.shards}`, PALETTE.shard],
    ['Sun key', world.hasKey ? 'in hand' : 'not found', PALETTE.gold],
    ['Gems', `${world.gemsGot} / ${world.garden.gems}`, PALETTE.gem],
    ['Par time', formatTime(world.garden.parSeconds), PALETTE.muted],
    ['Best score', view.best > 0 ? view.best.toLocaleString('en-US') : '—', PALETTE.goldBright],
  ];
  for (const [label, value, colour] of rows) {
    text(ctx, label, innerX, y, { size: 13.5, colour: PALETTE.muted, weight: 600 });
    text(ctx, value, RAIL.x + RAIL.width - 18, y, { size: 13.5, colour, align: 'right', weight: 800 });
    y += 23;
  }

  y += 8;
  ctx.strokeStyle = 'rgba(255,200,87,0.18)';
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();
  y += 22;
  text(ctx, 'CONTROLS', innerX, y, { size: 11, colour: PALETTE.dim, weight: 800, spacing: 2 });
  y += 22;
  const controls = [
    'WASD / arrows — walk',
    'Click a path — auto-walk there',
    'Space / Shift — dash through wisps',
    'P pause · R restart · M mute',
  ];
  for (const line of controls) {
    text(ctx, line, innerX, y, { size: 12.5, colour: PALETTE.muted, weight: 550 });
    y += 19;
  }
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, style) {
  ctx.font = `${style.weight ?? 600} ${style.size}px ${FONT}`;
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, cy, style);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) text(ctx, line, x, cy, style);
  return cy;
}

function drawButtons(ctx, screen, mouse) {
  for (const b of buttonRects(screen)) {
    const hover = mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h;
    rr(ctx, b.x, b.y + (hover ? -2 : 0), b.w, b.h, 14);
    if (b.primary) {
      const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      grad.addColorStop(0, hover ? '#ffd98a' : '#ffc857');
      grad.addColorStop(1, '#e07b39');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = hover ? 'rgba(32,62,66,0.95)' : 'rgba(16,38,42,0.92)';
    }
    ctx.fill();
    ctx.strokeStyle = b.primary ? 'rgba(255,243,196,0.9)' : 'rgba(255,200,87,0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + (hover ? -2 : 0), {
      size: b.primary ? 19 : 15.5,
      colour: b.primary ? '#3a2408' : PALETTE.ink,
      align: 'center', weight: 800,
    });
  }
}

function overlay(ctx, alpha = 0.58) {
  ctx.fillStyle = `rgba(4,12,16,${alpha})`;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
}

function drawTitle(ctx, world, view) {
  overlay(ctx, 0.44);
  const cx = STAGE.width / 2;
  panel(ctx, cx - 430, 92, 860, 556, 24);
  text(ctx, '✦  A LANTERN-KEEPER MAZE  ✦', cx, 140, {
    size: 13.5, colour: PALETTE.shard, align: 'center', weight: 800, spacing: 3.4,
  });
  text(ctx, 'Emberleaf Maze', cx, 202, {
    size: 76, font: DISPLAY_FONT, colour: PALETTE.goldBright, align: 'center', weight: 700,
  });
  text(ctx, 'Gather the moon shards, steal back the sun key, and slip out', cx, 256, {
    size: 18.5, colour: PALETTE.ink, align: 'center', weight: 550,
  });
  text(ctx, 'through the golden arch — before the wisps dim your lantern.', cx, 284, {
    size: 18.5, colour: PALETTE.ink, align: 'center', weight: 550,
  });

  const features = [
    ['🗺', 'A map that fills', 'Walked corridors are inked onto the map.'],
    ['◈', 'Shards, key & gems', 'Shards + sun key open the exit; gems score.'],
    ['✧', 'Wisps on patrol', 'They hunt by corridor. Dash through them.'],
    ['◷', 'Timed & counted', 'Beat par, waste few steps, earn S.'],
  ];
  features.forEach(([icon, title, body], i) => {
    const x = cx - 392 + (i % 2) * 404;
    const y = 338 + Math.floor(i / 2) * 82;
    rr(ctx, x, y - 32, 380, 70, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,87,0.16)';
    ctx.stroke();
    text(ctx, icon, x + 30, y + 2, { size: 24, colour: PALETTE.gold, align: 'center', weight: 700 });
    text(ctx, title, x + 58, y - 12, { size: 16, colour: PALETTE.ink, weight: 800 });
    text(ctx, body, x + 58, y + 14, { size: 12.8, colour: PALETTE.muted, weight: 550 });
  });

  drawButtons(ctx, SCREEN.TITLE, view.mouse);
  text(ctx, 'WASD / arrows or click-to-walk · Space to dash · three gardens, each a fresh maze', cx, 642, {
    size: 13, colour: PALETTE.dim, align: 'center', weight: 600,
  });
  if (view.best > 0) {
    text(ctx, `Best score ${view.best.toLocaleString('en-US')}`, cx, 116, {
      size: 13, colour: PALETTE.gold, align: 'center', weight: 800,
    });
  }
}

function drawPause(ctx, view) {
  overlay(ctx, 0.62);
  const cx = STAGE.width / 2;
  panel(ctx, cx - 250, 196, 500, 356, 22);
  text(ctx, 'Paused', cx, 262, { size: 46, font: DISPLAY_FONT, colour: PALETTE.goldBright, align: 'center', weight: 700 });
  text(ctx, 'The garden holds its breath.', cx, 306, { size: 15.5, colour: PALETTE.muted, align: 'center', weight: 550 });
  drawButtons(ctx, SCREEN.PAUSE, view.mouse);
}

function statRows(ctx, rows, cx, y) {
  for (const [label, value] of rows) {
    text(ctx, label, cx - 190, y, { size: 15.5, colour: PALETTE.muted, weight: 600 });
    text(ctx, value, cx + 190, y, { size: 15.5, colour: PALETTE.ink, align: 'right', weight: 800 });
    y += 27;
  }
  return y;
}

function drawClear(ctx, world, view) {
  overlay(ctx, 0.5);
  const cx = STAGE.width / 2;
  const last = world.gardenIndex >= 2;
  panel(ctx, cx - 330, 96, 660, 548, 24);
  text(ctx, last ? '✦  THE LAST ARCH  ✦' : '✦  GARDEN CLEARED  ✦', cx, 142, {
    size: 13, colour: PALETTE.shard, align: 'center', weight: 800, spacing: 3,
  });
  text(ctx, last ? 'You escaped the Emberheart!' : 'Through the golden arch!', cx, 190, {
    size: last ? 40 : 44, font: DISPLAY_FONT, colour: PALETTE.goldBright, align: 'center', weight: 700,
  });
  // Grade medallion.
  const grade = gradeFor(world);
  ctx.beginPath();
  ctx.arc(cx, 268, 40, 0, Math.PI * 2);
  const medallion = ctx.createRadialGradient(cx - 12, 252, 6, cx, 268, 44);
  medallion.addColorStop(0, '#fff3c4');
  medallion.addColorStop(1, '#e07b39');
  ctx.fillStyle = medallion;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,243,196,0.95)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, grade, cx, 270, { size: 44, font: DISPLAY_FONT, colour: '#3a2408', align: 'center', weight: 800 });
  text(ctx, `grade · par ${formatTime(world.garden.parSeconds)}`, cx, 326, {
    size: 12.5, colour: PALETTE.dim, align: 'center', weight: 700, spacing: 1.2,
  });

  const b = world.clearBreakdown ?? { parBonus: 0, exploreBonus: 0, heartBonus: 0, gardenClear: 0 };
  statRows(ctx, [
    ['Time', `${formatTime(world.time)}  ·  ${world.steps} steps`],
    ['Map explored', `${world.exploredPercent}%  (+${b.exploreBonus})`],
    ['Gems & shards', `${world.gemsGot} gems · ${world.shardsGot}/${world.garden.shards} shards`],
    ['Hearts kept', `${world.player.hearts}  (+${b.heartBonus})`],
    ['Par-time bonus', `+${b.parBonus}`],
    ['Score', world.score.toLocaleString('en-US')],
  ], cx, 362);
  drawButtons(ctx, last ? SCREEN.VICTORY : SCREEN.CLEAR, view.mouse);
}

function drawOver(ctx, world, view) {
  overlay(ctx, 0.66);
  const cx = STAGE.width / 2;
  panel(ctx, cx - 320, 150, 640, 492, 24);
  text(ctx, '✧  THE WISPS PREVAIL  ✧', cx, 198, {
    size: 13, colour: PALETTE.wisp, align: 'center', weight: 800, spacing: 3,
  });
  text(ctx, 'Your lantern went out', cx, 248, {
    size: 44, font: DISPLAY_FONT, colour: PALETTE.ink, align: 'center', weight: 700,
  });
  text(ctx, 'Three touches from the wisps, and the garden goes dark.', cx, 292, {
    size: 15.5, colour: PALETTE.muted, align: 'center', weight: 550,
  });
  statRows(ctx, [
    ['Survived', `${formatTime(world.time)}  ·  ${world.steps} steps`],
    ['Map explored', `${world.exploredPercent}%`],
    ['Moon shards', `${world.shardsGot} / ${world.garden.shards}`],
    ['Score', world.score.toLocaleString('en-US')],
  ], cx, 342);
  drawButtons(ctx, SCREEN.OVER, view.mouse);
}

export function draw(ctx, world, view) {
  drawBackdrop(ctx, world, view.clock);
  drawFloor(ctx, world);
  drawExit(ctx, world, view.clock);
  drawPickups(ctx, world, view.clock);
  drawWalls(ctx, world);
  for (const wisp of world.wisps) drawWisp(ctx, wisp, view.clock);
  drawPlayer(ctx, world, view.clock);
  drawLanternLight(ctx, world, view.clock);

  for (const particle of world.particles) {
    const a = Math.max(0, 1 - particle.age / particle.life);
    ctx.globalAlpha = a;
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const floater of world.floaters) {
    const a = Math.max(0, 1 - floater.age / floater.life);
    ctx.globalAlpha = a;
    text(ctx, floater.text, floater.x, floater.y, {
      size: 16, colour: floater.colour, align: 'center', weight: 800,
    });
  }
  ctx.globalAlpha = 1;

  drawHud(ctx, world, view);
  drawRail(ctx, world, view);

  if (view.screen === SCREEN.TITLE) drawTitle(ctx, world, view);
  else if (view.screen === SCREEN.PAUSE) drawPause(ctx, view);
  else if (view.screen === SCREEN.CLEAR || view.screen === SCREEN.VICTORY) drawClear(ctx, world, view);
  else if (view.screen === SCREEN.OVER) drawOver(ctx, world, view);

  // Vignette.
  const vignette = ctx.createRadialGradient(
    STAGE.width / 2, STAGE.height / 2, STAGE.height * 0.42,
    STAGE.width / 2, STAGE.height / 2, STAGE.height * 0.95,
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
}
