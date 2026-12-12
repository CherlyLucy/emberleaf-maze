// Emberleaf Maze — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical stage; the renderer scales it to
// the window, so gameplay never depends on the screen size.

export const STAGE = { width: 1280, height: 720 };
export const STEP = 1 / 60;

/** The maze board inside the stage; the right rail holds the filling map. */
export const BOARD = { x: 36, y: 96, width: 896, height: 588 };
export const RAIL = { x: 956, y: 96, width: 288, height: 588 };

export const PLAYER = {
  radius: 13,
  speed: 158, // px per second, in board pixels
  dashSpeed: 322,
  dashTime: 0.22,
  dashCooldown: 1.15,
  hurtInvulnerable: 1.6,
  hearts: 3,
};

export const WISP = {
  radius: 12,
  patrolSpeed: 62,
  chaseSpeed: 104,
  sightCells: 4.2, // in cell units, line of sight through open passages
  giveUpCells: 6.5,
};

/**
 * The three gardens. Each is a fresh maze: bigger, loopier, with more wisps
 * and a tighter par time. `shards` moon shards must be gathered before the
 * sun key will turn in the exit gate.
 */
export const GARDENS = [
  {
    name: 'Garden I · First Lantern',
    cols: 19, rows: 13, loops: 7, wisps: 2, shards: 3, gems: 14,
    parSeconds: 90, seedSalt: 101,
    sky: ['#0b2530', '#07161d'], floorA: '#173b3a', floorB: '#143331',
    wallTop: '#2e6b57', wallFace: '#1d463a', wallEdge: '#3f8a6b',
    moss: '#57a773', accent: '#ffc857',
  },
  {
    name: 'Garden II · Drowned Court',
    cols: 23, rows: 15, loops: 11, wisps: 3, shards: 4, gems: 18,
    parSeconds: 130, seedSalt: 7331,
    sky: ['#122238', '#081120'], floorA: '#1b3350', floorB: '#172c46',
    wallTop: '#33597e', wallFace: '#213c5c', wallEdge: '#4a7ca8',
    moss: '#5aa7a0', accent: '#ffd166',
  },
  {
    name: 'Garden III · Emberheart Deep',
    cols: 27, rows: 17, loops: 15, wisps: 4, shards: 5, gems: 22,
    parSeconds: 180, seedSalt: 424243,
    sky: ['#2a1530', '#140a1c'], floorA: '#38204a', floorB: '#301b40',
    wallTop: '#5b3670', wallFace: '#3e2450', wallEdge: '#7d4f96',
    moss: '#c86b98', accent: '#ffb703',
  },
];

export const SCORE = {
  gem: 25,
  shard: 150,
  key: 200,
  heartBonus: 300,
  explorePerPercent: 4,
  parBonusPerSecond: 5,
  gardenClear: 500,
};

export const PALETTE = {
  ink: '#f4ecd8',
  muted: '#b8c4bb',
  dim: '#7e9187',
  panel: 'rgba(10, 26, 30, 0.82)',
  panelEdge: 'rgba(255, 200, 87, 0.35)',
  gold: '#ffc857',
  goldBright: '#ffe3a3',
  shard: '#7ef0d4',
  gem: '#6ee7ff',
  wisp: '#c792ff',
  wispCore: '#f3e8ff',
  danger: '#ff6b6b',
  heart: '#ff8fa3',
};

export const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
export const DISPLAY_FONT = 'Georgia, "Times New Roman", serif';
export const BEST_KEY = 'emberleaf-maze.best';
