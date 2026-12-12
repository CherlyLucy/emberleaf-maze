// Maze generation and pathfinding.
//
// A garden is a grid of cells. Each cell knows its four walls; the generator
// carves a perfect maze with an iterative recursive backtracker, then knocks
// out a few extra walls so there are loops to flee through. Everything else
// (placement of the key, shards, gems and wisps, click-to-walk, wisp brains)
// is built on breadth-first distances over the open passages, so placement
// is always by real walking distance, never by straight-line luck.

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function generateMaze(cols, rows, loops, rng) {
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);

  // Iterative recursive backtracker from a random corner-ish start.
  const stack = [at(rng.int(0, cols - 1), rng.int(0, rows - 1))];
  stack[0].visited = true;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const n = at(cell.x + d.dx, cell.y + d.dy);
      return n && !n.visited;
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = rng.pick(options);
    const next = at(cell.x + dir.dx, cell.y + dir.dy);
    cell.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Knock out extra interior walls to make loops (escape routes, shortcuts).
  let knocked = 0;
  let guard = loops * 40;
  while (knocked < loops && guard > 0) {
    guard -= 1;
    const cell = rng.pick(cells);
    const dir = rng.pick(DIRS);
    const next = at(cell.x + dir.dx, cell.y + dir.dy);
    if (!next || !cell.walls[dir.wall]) continue;
    // Only open a wall that actually creates a cycle worth having: both
    // cells should already have another way through.
    const degree = (c) => DIRS.filter((d) => !c.walls[d.wall]).length;
    if (degree(cell) < 2 || degree(next) < 2) continue;
    cell.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    knocked += 1;
  }

  return { cols, rows, cells, at };
}

/** Open neighbours of a cell, as {cell, dir} pairs. */
export function openNeighbours(maze, cell) {
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const n = maze.at(cell.x + dir.dx, cell.y + dir.dy);
    if (n) out.push({ cell: n, dir });
  }
  return out;
}

/** Breadth-first walking distances from one cell; -1 where unreachable. */
export function distancesFrom(maze, start) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[start.y * maze.cols + start.x] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    const d = dist[cell.y * maze.cols + cell.x];
    for (const { cell: n } of openNeighbours(maze, cell)) {
      const i = n.y * maze.cols + n.x;
      if (dist[i] === -1) {
        dist[i] = d + 1;
        queue.push(n);
      }
    }
  }
  return dist;
}

/** Shortest open path from start to goal (inclusive), or null. */
export function findPath(maze, start, goal) {
  if (start === goal) return [start];
  const prev = new Map([[start, null]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (const { cell: n } of openNeighbours(maze, cell)) {
      if (prev.has(n)) continue;
      prev.set(n, cell);
      if (n === goal) {
        const path = [goal];
        let cur = cell;
        while (cur) {
          path.unshift(cur);
          cur = prev.get(cur);
        }
        return path;
      }
      queue.push(n);
    }
  }
  return null;
}

/**
 * Pick `count` cells at least `minDist` walking steps from `from`, spread
 * apart from each other, preferring far corners of the maze. Used for the
 * key, shards and wisp spawns so objectives reward exploring.
 */
export function pickSpread(maze, from, count, minDist, rng, taken = new Set()) {
  const dist = distancesFrom(maze, from);
  const candidates = maze.cells
    .filter((c) => !taken.has(c) && dist[c.y * maze.cols + c.x] >= minDist)
    .sort((a, b) => dist[b.y * maze.cols + b.x] - dist[a.y * maze.cols + a.x]);
  const chosen = [];
  // Take from the far half, but keep chosen cells apart from one another.
  const pool = candidates.slice(0, Math.max(count * 6, Math.floor(candidates.length / 2)));
  rng.shuffle(pool);
  pool.sort((a, b) => dist[b.y * maze.cols + b.x] - dist[a.y * maze.cols + a.x]);
  for (const cell of pool) {
    if (chosen.length >= count) break;
    const tooClose = chosen.some((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) < 4);
    if (!tooClose) chosen.push(cell);
  }
  for (const cell of candidates) {
    if (chosen.length >= count) break;
    if (!chosen.includes(cell)) chosen.push(cell);
  }
  return chosen;
}

/** Dead ends (one open passage): lovely hiding places for gems and shards. */
export function deadEnds(maze) {
  return maze.cells.filter((c) => openNeighbours(maze, c).length === 1);
}
