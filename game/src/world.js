// The simulation: one garden at a time, stepped at a fixed 60 Hz.
// Rendering and input live elsewhere; this file owns the rules — movement
// and wall collision, wisps, pickups, the locked exit gate, the timer,
// the step counter and the map that fills in as you explore.

import { BOARD, GARDENS, PLAYER, SCORE, WISP } from './config.js';
import { deadEnds, distancesFrom, findPath, generateMaze, openNeighbours, pickSpread } from './maze.js';
import { makeRandom } from './random.js';

export const EVENT = {
  GEM: 'gem', SHARD: 'shard', KEY: 'key', UNLOCK: 'unlock', HURT: 'hurt',
  DASH: 'dash', CLEAR: 'clear', OVER: 'over', LOCKED: 'locked', STEP: 'step',
};

export class World {
  constructor(gardenIndex = 0, seed = 1, carryScore = 0) {
    this.gardenIndex = gardenIndex;
    this.garden = GARDENS[gardenIndex];
    this.seed = seed;
    this.score = carryScore;
    this.build();
  }

  build() {
    const g = this.garden;
    const rng = makeRandom(this.seed * 1000003 + g.seedSalt);
    this.rng = rng;
    this.maze = generateMaze(g.cols, g.rows, g.loops, rng);
    this.cellW = BOARD.width / g.cols;
    this.cellH = BOARD.height / g.rows;
    this.wallT = Math.max(5, Math.min(this.cellW, this.cellH) * 0.17);

    // Start bottom-left, exit at the farthest cell by walking distance.
    this.start = this.maze.at(0, g.rows - 1);
    const dist = distancesFrom(this.maze, this.start);
    let farthest = this.start;
    for (const cell of this.maze.cells) {
      if (dist[cell.y * g.cols + cell.x] > dist[farthest.y * g.cols + farthest.x]) farthest = cell;
    }
    this.exit = farthest;

    const taken = new Set([this.start, this.exit]);
    const shardCells = pickSpread(this.maze, this.start, g.shards, 6, rng, taken);
    shardCells.forEach((c) => taken.add(c));
    const keyCell = pickSpread(this.maze, this.start, 1, 8, rng, taken)[0] ?? this.exit;
    taken.add(keyCell);
    const wispCells = pickSpread(this.maze, this.start, g.wisps, 7, rng, taken);

    // Gems favour dead ends and far corners, then anywhere unclaimed.
    const gemCells = [];
    const ends = rng.shuffle(deadEnds(this.maze).filter((c) => !taken.has(c)));
    for (const cell of ends) {
      if (gemCells.length >= Math.ceil(g.gems * 0.6)) break;
      gemCells.push(cell);
      taken.add(cell);
    }
    const rest = rng.shuffle(this.maze.cells.filter((c) => !taken.has(c) && dist[c.y * g.cols + c.x] >= 3));
    for (const cell of rest) {
      if (gemCells.length >= g.gems) break;
      gemCells.push(cell);
      taken.add(cell);
    }

    const centre = (cell) => this.cellCentre(cell.x, cell.y);
    this.shards = shardCells.map((cell) => ({ cell, ...centre(cell), taken: false, phase: rng.range(0, 6.28) }));
    this.gems = gemCells.map((cell) => ({ cell, ...centre(cell), taken: false, phase: rng.range(0, 6.28) }));
    this.key = { cell: keyCell, ...centre(keyCell), taken: false, phase: rng.range(0, 6.28) };

    const startPos = centre(this.start);
    this.player = {
      x: startPos.x, y: startPos.y, vx: 0, vy: 0,
      radius: Math.min(PLAYER.radius, Math.min(this.cellW, this.cellH) * 0.32),
      facing: 1, moving: false, walkPhase: 0,
      hearts: PLAYER.hearts, invulnerable: 0,
      dashLeft: 0, dashCooldown: 0, dashDir: { x: 1, y: 0 },
    };
    this.wisps = wispCells.map((cell, i) => ({
      cell, ...centre(cell), target: null, previous: null,
      mode: 'patrol', repath: i * 0.13, phase: rng.range(0, 6.28),
      radius: Math.min(WISP.radius, Math.min(this.cellW, this.cellH) * 0.3),
    }));

    this.hasKey = false;
    this.shardsGot = 0;
    this.gemsGot = 0;
    this.time = 0;
    this.steps = 0;
    this.lastCell = this.start;
    this.explored = new Set();
    this.trail = [];
    this.particles = [];
    this.floaters = [];
    this.fireflies = Array.from({ length: 42 }, () => ({
      x: rng.range(BOARD.x, BOARD.x + BOARD.width),
      y: rng.range(BOARD.y, BOARD.y + BOARD.height),
      phase: rng.range(0, 6.28), speed: rng.range(0.25, 0.8),
    }));
    this.path = null; // click-to-walk waypoints (cells)
    this.lockedHintAt = -10;
    this.finished = false;
    this.events = [];
    this.reveal();
  }

  cellCentre(cx, cy) {
    return {
      x: BOARD.x + (cx + 0.5) * this.cellW,
      y: BOARD.y + (cy + 0.5) * this.cellH,
    };
  }

  cellAt(px, py) {
    const cx = Math.floor((px - BOARD.x) / this.cellW);
    const cy = Math.floor((py - BOARD.y) / this.cellH);
    return this.maze.at(
      Math.max(0, Math.min(this.garden.cols - 1, cx)),
      Math.max(0, Math.min(this.garden.rows - 1, cy)),
    );
  }

  playerCell() {
    return this.cellAt(this.player.x, this.player.y);
  }

  get gateOpen() {
    return this.hasKey && this.shardsGot >= this.garden.shards;
  }

  get exploredPercent() {
    return Math.round((this.explored.size / this.maze.cells.length) * 100);
  }

  reveal() {
    const p = this.player;
    for (const cell of this.maze.cells) {
      const c = this.cellCentre(cell.x, cell.y);
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < Math.max(this.cellW, this.cellH) * 1.38) this.explored.add(cell);
    }
  }

  /** Wall rectangles around a point, for circle collision. */
  wallRectsNear(px, py) {
    const rects = [];
    const cell = this.cellAt(px, py);
    const t = this.wallT;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const c = this.maze.at(cell.x + dx, cell.y + dy);
        if (!c) continue;
        const x0 = BOARD.x + c.x * this.cellW;
        const y0 = BOARD.y + c.y * this.cellH;
        if (c.walls.n) rects.push({ x: x0 - t / 2, y: y0 - t / 2, w: this.cellW + t, h: t });
        if (c.walls.s) rects.push({ x: x0 - t / 2, y: y0 + this.cellH - t / 2, w: this.cellW + t, h: t });
        if (c.walls.w) rects.push({ x: x0 - t / 2, y: y0 - t / 2, w: t, h: this.cellH + t });
        if (c.walls.e) rects.push({ x: x0 + this.cellW - t / 2, y: y0 - t / 2, w: t, h: this.cellH + t });
      }
    }
    return rects;
  }

  /** Move a circle by (mx, my), sliding along walls. Returns distance moved. */
  moveCircle(body, mx, my) {
    const beforeX = body.x;
    const beforeY = body.y;
    for (const axis of ['x', 'y']) {
      if (axis === 'x') body.x += mx;
      else body.y += my;
      for (const r of this.wallRectsNear(body.x, body.y)) {
        const nearestX = Math.max(r.x, Math.min(body.x, r.x + r.w));
        const nearestY = Math.max(r.y, Math.min(body.y, r.y + r.h));
        const dx = body.x - nearestX;
        const dy = body.y - nearestY;
        const d2 = dx * dx + dy * dy;
        if (d2 >= body.radius * body.radius) continue;
        if (d2 > 0.0001) {
          const d = Math.sqrt(d2);
          body.x = nearestX + (dx / d) * body.radius;
          body.y = nearestY + (dy / d) * body.radius;
        } else if (axis === 'x') {
          body.x = mx > 0 ? r.x - body.radius : r.x + r.w + body.radius;
        } else {
          body.y = my > 0 ? r.y - body.radius : r.y + r.h + body.radius;
        }
      }
    }
    body.x = Math.max(BOARD.x + body.radius, Math.min(BOARD.x + BOARD.width - body.radius, body.x));
    body.y = Math.max(BOARD.y + body.radius, Math.min(BOARD.y + BOARD.height - body.radius, body.y));
    return Math.hypot(body.x - beforeX, body.y - beforeY);
  }

  /** Click-to-walk: pathfind through open passages to a board point. */
  walkTo(px, py) {
    const goal = this.cellAt(px, py);
    const path = findPath(this.maze, this.playerCell(), goal);
    this.path = path && path.length > 1 ? path.slice(1) : null;
    return Boolean(this.path);
  }

  burst(x, y, colour, count = 14, speed = 90) {
    for (let i = 0; i < count; i += 1) {
      const a = this.rng.range(0, Math.PI * 2);
      const v = this.rng.range(speed * 0.3, speed);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 24,
        life: this.rng.range(0.35, 0.8), age: 0, colour,
        size: this.rng.range(1.6, 3.6),
      });
    }
  }

  floatText(x, y, text, colour) {
    this.floaters.push({ x, y, text, colour, age: 0, life: 1.15 });
  }

  /**
   * One fixed step. `input` is {x, y} in -1..1 plus dash flag; manual input
   * cancels any click-to-walk path. Events accumulate in this.events.
   */
  step(dt, input) {
    this.events = [];
    if (this.finished) return this.events;
    this.time += dt;
    const p = this.player;
    p.invulnerable = Math.max(0, p.invulnerable - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);

    let dirX = input.x;
    let dirY = input.y;
    if (dirX !== 0 || dirY !== 0) {
      this.path = null;
    } else if (this.path && this.path.length > 0) {
      const target = this.cellCentre(this.path[0].x, this.path[0].y);
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      if (Math.hypot(dx, dy) < 5) {
        this.path.shift();
        if (this.path.length === 0) this.path = null;
      } else {
        dirX = dx;
        dirY = dy;
      }
    }
    const len = Math.hypot(dirX, dirY);
    if (len > 0) {
      dirX /= len;
      dirY /= len;
      if (Math.abs(dirX) > 0.2) p.facing = dirX > 0 ? 1 : -1;
    }

    if (input.dash && p.dashCooldown <= 0 && len > 0) {
      p.dashLeft = PLAYER.dashTime;
      p.dashCooldown = PLAYER.dashCooldown;
      p.dashDir = { x: dirX, y: dirY };
      this.events.push(EVENT.DASH);
    }
    let speed = PLAYER.speed * (Math.min(this.cellW, this.cellH) / 44);
    if (p.dashLeft > 0) {
      p.dashLeft -= dt;
      dirX = p.dashDir.x;
      dirY = p.dashDir.y;
      speed = PLAYER.dashSpeed * (Math.min(this.cellW, this.cellH) / 44);
      this.particles.push({
        x: p.x, y: p.y + p.radius * 0.6, vx: -dirX * 30, vy: this.rng.range(-8, 8),
        life: 0.32, age: 0, colour: '#ffd166', size: 2.6,
      });
    }

    p.moving = len > 0 || p.dashLeft > 0;
    if (p.moving) {
      const moved = this.moveCircle(p, dirX * speed * dt, dirY * speed * dt);
      p.walkPhase += moved * 0.09;
      if (moved > 0.4 && this.time - (this.lastTrailAt ?? 0) > 0.09) {
        this.lastTrailAt = this.time;
        this.trail.push({ x: p.x, y: p.y, age: 0 });
        if (this.trail.length > 90) this.trail.shift();
      }
    }
    for (const dot of this.trail) dot.age += dt;
    this.trail = this.trail.filter((d) => d.age < 7);

    const cell = this.playerCell();
    if (cell !== this.lastCell) {
      this.steps += 1;
      this.lastCell = cell;
      this.events.push(EVENT.STEP);
    }
    this.reveal();
    this.stepWisps(dt);
    this.stepPickups();
    this.stepFx(dt);
    this.checkExit();
    return this.events;
  }

  stepWisps(dt) {
    const p = this.player;
    const pCell = this.playerCell();
    for (const wisp of this.wisps) {
      wisp.repath -= dt;
      wisp.sense = (wisp.sense ?? 0) - dt;
      if (wisp.sense <= 0) {
        wisp.sense = 0.22;
        const dist = distancesFrom(this.maze, wisp.cell);
        const toPlayer = dist[pCell.y * this.garden.cols + pCell.x];
        if (toPlayer >= 0 && toPlayer <= WISP.sightCells) wisp.mode = 'chase';
        else if (toPlayer > WISP.giveUpCells) wisp.mode = 'patrol';
      }

      if (!wisp.target || wisp.repath <= 0) {
        wisp.repath = 0.45;
        if (wisp.mode === 'chase') {
          const path = findPath(this.maze, wisp.cell, pCell);
          wisp.target = path && path.length > 1 ? path[1] : null;
        } else if (!wisp.target) {
          const options = openNeighbours(this.maze, wisp.cell)
            .map((n) => n.cell)
            .filter((c) => c !== wisp.previous);
          wisp.target = options.length > 0 ? this.rng.pick(options) : wisp.previous;
        }
      }
      if (wisp.target) {
        const target = this.cellCentre(wisp.target.x, wisp.target.y);
        const dx = target.x - wisp.x;
        const dy = target.y - wisp.y;
        const d = Math.hypot(dx, dy);
        const speed = (wisp.mode === 'chase' ? WISP.chaseSpeed : WISP.patrolSpeed)
          * (Math.min(this.cellW, this.cellH) / 44);
        if (d < 4) {
          wisp.previous = wisp.cell;
          wisp.cell = wisp.target;
          wisp.target = null;
        } else {
          wisp.x += (dx / d) * speed * dt;
          wisp.y += (dy / d) * speed * dt;
          if (this.rng.next() < 0.24) {
            this.particles.push({
              x: wisp.x + this.rng.range(-6, 6), y: wisp.y + 8,
              vx: this.rng.range(-9, 9), vy: this.rng.range(8, 24),
              life: 0.55, age: 0, colour: '#b388ff', size: 2,
            });
          }
        }
      }
      // A touch costs a heart, unless dashing through or still flickering.
      const touch = Math.hypot(wisp.x - p.x, wisp.y - p.y) < wisp.radius + p.radius - 2;
      if (touch && p.invulnerable <= 0 && p.dashLeft <= 0) {
        p.hearts -= 1;
        p.invulnerable = PLAYER.hurtInvulnerable;
        this.burst(p.x, p.y, '#ff6b6b', 18, 120);
        this.floatText(p.x, p.y - 26, p.hearts > 0 ? 'Ouch! -1 heart' : 'The lantern goes out…', '#ff8fa3');
        this.events.push(EVENT.HURT);
        if (p.hearts <= 0) {
          this.finished = true;
          this.events.push(EVENT.OVER);
        }
      }
    }
  }

  stepPickups() {
    const p = this.player;
    const reach = p.radius + 15;
    for (const gem of this.gems) {
      if (gem.taken || Math.hypot(gem.x - p.x, gem.y - p.y) > reach) continue;
      gem.taken = true;
      this.gemsGot += 1;
      this.score += SCORE.gem;
      this.burst(gem.x, gem.y, '#6ee7ff', 10, 70);
      this.floatText(gem.x, gem.y - 18, `+${SCORE.gem}`, '#a5f3fc');
      this.events.push(EVENT.GEM);
    }
    for (const shard of this.shards) {
      if (shard.taken || Math.hypot(shard.x - p.x, shard.y - p.y) > reach) continue;
      shard.taken = true;
      this.shardsGot += 1;
      this.score += SCORE.shard;
      this.burst(shard.x, shard.y, '#7ef0d4', 22, 110);
      this.floatText(shard.x, shard.y - 20, `Moon shard ${this.shardsGot}/${this.garden.shards}`, '#7ef0d4');
      this.events.push(EVENT.SHARD);
      if (this.gateOpen) this.announceUnlock();
    }
    if (!this.key.taken && Math.hypot(this.key.x - p.x, this.key.y - p.y) <= reach) {
      this.key.taken = true;
      this.hasKey = true;
      this.score += SCORE.key;
      this.burst(this.key.x, this.key.y, '#ffc857', 24, 120);
      this.floatText(this.key.x, this.key.y - 20, 'Sun key!', '#ffe3a3');
      this.events.push(EVENT.KEY);
      if (this.gateOpen) this.announceUnlock();
    }
  }

  announceUnlock() {
    const exit = this.cellCentre(this.exit.x, this.exit.y);
    this.burst(exit.x, exit.y, '#ffc857', 36, 150);
    this.floatText(this.player.x, this.player.y - 34, 'The exit gate is open!', '#ffe3a3');
    this.events.push(EVENT.UNLOCK);
  }

  checkExit() {
    if (this.playerCell() !== this.exit || this.finished) return;
    if (!this.gateOpen) {
      if (this.time - this.lockedHintAt > 2.4) {
        this.lockedHintAt = this.time;
        const missing = [];
        if (this.shardsGot < this.garden.shards) missing.push(`${this.garden.shards - this.shardsGot} moon shard(s)`);
        if (!this.hasKey) missing.push('the sun key');
        this.floatText(this.player.x, this.player.y - 30, `Locked — still need ${missing.join(' and ')}`, '#ffd166');
        this.events.push(EVENT.LOCKED);
      }
      return;
    }
    this.finished = true;
    const parBonus = Math.max(0, Math.floor(this.garden.parSeconds - this.time)) * SCORE.parBonusPerSecond;
    const exploreBonus = this.exploredPercent * SCORE.explorePerPercent;
    const heartBonus = this.player.hearts * SCORE.heartBonus;
    this.clearBreakdown = {
      parBonus, exploreBonus, heartBonus, gardenClear: SCORE.gardenClear,
    };
    this.score += SCORE.gardenClear + parBonus + exploreBonus + heartBonus;
    const exit = this.cellCentre(this.exit.x, this.exit.y);
    this.burst(exit.x, exit.y, '#ffe3a3', 60, 190);
    this.burst(exit.x, exit.y, '#7ef0d4', 40, 140);
    this.events.push(EVENT.CLEAR);
  }

  stepFx(dt) {
    for (const particle of this.particles) {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.92;
      particle.vy = particle.vy * 0.92 - 14 * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const floater of this.floaters) {
      floater.age += dt;
      floater.y -= 26 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.age < f.life);
  }

  objective() {
    if (this.gateOpen) return 'The gate is open — escape through the golden arch!';
    const parts = [];
    if (this.shardsGot < this.garden.shards) parts.push(`gather moon shards (${this.shardsGot}/${this.garden.shards})`);
    if (!this.hasKey) parts.push('find the sun key');
    return `Objective: ${parts.join(' · ')} · then reach the exit`;
  }
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function gradeFor(world) {
  const ratio = world.time / world.garden.parSeconds;
  if (ratio <= 0.55 && world.player.hearts === PLAYER.hearts) return 'S';
  if (ratio <= 0.8) return 'A';
  if (ratio <= 1.15) return 'B';
  return 'C';
}
