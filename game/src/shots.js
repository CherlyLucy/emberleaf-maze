// Screenshot scenes behind ?shot=title|play|deep|clear. Each scene plays the
// real rules forward with a simple autopilot — pathfind to the nearest moon
// shard, then the sun key, then the exit, dashing when a wisp gets close —
// so every screenshot is a frame a real run passes through, and the same
// seed always gives the same frame.

import { STEP } from './config.js';
import { findPath } from './maze.js';
import { SCREEN } from './render.js';
import { World } from './world.js';

/** The autopilot's current goal cell: nearest shard, then key, then exit. */
function goalCell(world) {
  const from = world.playerCell();
  const open = world.shards.filter((s) => !s.taken);
  if (open.length > 0) {
    let best = null;
    let bestLength = Infinity;
    for (const shard of open) {
      const path = findPath(world.maze, from, shard.cell);
      if (path && path.length < bestLength) {
        bestLength = path.length;
        best = shard.cell;
      }
    }
    if (best) return best;
  }
  if (!world.key.taken) return world.key.cell;
  return world.exit;
}

/** One autopilot input: steer along the shortest path, dash past wisps. */
function autopilotInput(world) {
  const path = findPath(world.maze, world.playerCell(), goalCell(world));
  if (!path || path.length < 2) return { x: 0, y: 0, dash: false };
  const target = world.cellCentre(path[1].x, path[1].y);
  const dx = target.x - world.player.x;
  const dy = target.y - world.player.y;
  const wispNear = world.wisps.some(
    (w) => Math.hypot(w.x - world.player.x, w.y - world.player.y) < world.cellW * 1.15,
  );
  return { x: dx, y: dy, dash: wispNear && world.player.dashCooldown <= 0 };
}

function playForward(world, seconds, stopWhen = null) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, autopilotInput(world));
    if (world.finished) break;
    if (stopWhen && stopWhen(world)) break;
  }
  return world;
}

/**
 * Build the named scene. Returns {world, screen} ready to draw once.
 * Seeds are fixed so the submitted screenshots reproduce exactly.
 */
export function stageShot(name) {
  if (name === 'deep') {
    const world = new World(2, 20261212, 1840);
    playForward(world, 40, (w) => w.shardsGot >= 1 && w.exploredPercent >= 30);
    return { world, screen: SCREEN.PLAY };
  }
  if (name === 'clear') {
    const world = new World(0, 20261212, 0);
    playForward(world, 420);
    return { world, screen: world.finished && world.player.hearts > 0 ? SCREEN.CLEAR : SCREEN.PLAY };
  }
  if (name === 'play') {
    const world = new World(0, 20261212, 0);
    playForward(world, 58, (w) => w.shardsGot >= 2 && w.exploredPercent >= 38);
    return { world, screen: SCREEN.PLAY };
  }
  // Title: a garden already partly walked, glowing behind the panel.
  const world = new World(0, 20261212, 0);
  playForward(world, 14);
  return { world, screen: SCREEN.TITLE };
}
