import { H, ROOM_COUNT, W } from './constants';
import type { SeededRng } from './rng';
import type { Dir, Obstacle, Room, RoomType } from './types';

export const DIR_VEC: Record<Dir, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
export const OPPOSITE: Record<Dir, Dir> = { n: 's', s: 'n', e: 'w', w: 'e' };
export const DIRS: Dir[] = ['n', 's', 'e', 'w'];

interface Cell {
  gx: number;
  gy: number;
}

const key = (x: number, y: number) => `${x},${y}`;

/**
 * Isaac-style floor: 8 rooms grown as a tree (no loops) on a 7×7 grid.
 * Boss = farthest dead end (≥3 rooms away); Turret = the only room leading to the Boss;
 * Drake = next farthest dead end; the rest are Lane / Red / Blue / Krug camps.
 */
export function generateMap(rng: SeededRng): Room[] {
  for (let attempt = 0; attempt < 80; attempt++) {
    const rooms = tryGenerate(rng);
    if (rooms) return rooms;
  }
  return fallbackMap(rng);
}

function tryGenerate(rng: SeededRng): Room[] | null {
  const GRID = 7;
  const cells: Cell[] = [{ gx: 3, gy: 3 }];
  const occ = new Set<string>([key(3, 3)]);

  let guard = 0;
  while (cells.length < ROOM_COUNT && guard++ < 600) {
    const base = rng.pick(cells);
    const [dx, dy] = DIR_VEC[rng.pick(DIRS)];
    const nx = base.gx + dx;
    const ny = base.gy + dy;
    if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID || occ.has(key(nx, ny))) continue;
    let adjacent = 0;
    for (const d of DIRS) {
      const [ax, ay] = DIR_VEC[d];
      if (occ.has(key(nx + ax, ny + ay))) adjacent += 1;
    }
    if (adjacent !== 1) continue;
    occ.add(key(nx, ny));
    cells.push({ gx: nx, gy: ny });
  }
  if (cells.length < ROOM_COUNT) return null;

  const types = assignTypes(rng, cells);
  if (!types) return null;
  return buildRooms(rng, cells, types);
}

function neighborIndices(cells: Cell[], i: number): number[] {
  const index = new Map(cells.map((c, idx) => [key(c.gx, c.gy), idx]));
  const out: number[] = [];
  for (const d of DIRS) {
    const [dx, dy] = DIR_VEC[d];
    const n = index.get(key(cells[i].gx + dx, cells[i].gy + dy));
    if (n !== undefined) out.push(n);
  }
  return out;
}

function distances(cells: Cell[]): number[] {
  const dist = cells.map(() => -1);
  dist[0] = 0;
  const queue = [0];
  while (queue.length > 0) {
    const c = queue.shift()!;
    for (const n of neighborIndices(cells, c)) {
      if (dist[n] < 0) {
        dist[n] = dist[c] + 1;
        queue.push(n);
      }
    }
  }
  return dist;
}

function assignTypes(rng: SeededRng, cells: Cell[]): RoomType[] | null {
  const dist = distances(cells);
  const deadEnds = cells
    .map((_, i) => i)
    .filter((i) => i !== 0 && neighborIndices(cells, i).length === 1)
    .sort((a, b) => dist[b] - dist[a]);
  if (deadEnds.length < 2) return null;

  const boss = deadEnds[0];
  if (dist[boss] < 3) return null;
  const turret = neighborIndices(cells, boss)[0];
  const drake = deadEnds.find((i) => i !== boss && i !== turret);
  if (drake === undefined) return null;

  const types: RoomType[] = cells.map(() => 'lane');
  types[0] = 'start';
  types[boss] = 'boss';
  types[turret] = 'turret';
  types[drake] = 'drake';

  const rest = rng.shuffle(cells.map((_, i) => i).filter((i) => types[i] === 'lane' && i !== 0));
  if (rest.length !== 4) return null;
  // Put the lane right next to the fountain when possible (lane phase first, like a real match).
  const startNeighbors = neighborIndices(cells, 0);
  rest.sort((a, b) => Number(startNeighbors.includes(b)) - Number(startNeighbors.includes(a)));
  const pool: RoomType[] = ['lane', ...rng.shuffle<RoomType>(['jungle_red', 'jungle_blue', 'krugs'])];
  rest.forEach((ri, j) => {
    types[ri] = pool[j];
  });
  return types;
}

function buildRooms(rng: SeededRng, cells: Cell[], types: RoomType[]): Room[] {
  const dist = distances(cells);
  const occ = new Set(cells.map((c) => key(c.gx, c.gy)));
  return cells.map((c, i) => {
    const doors = { n: false, s: false, e: false, w: false } as Record<Dir, boolean>;
    for (const d of DIRS) {
      const [dx, dy] = DIR_VEC[d];
      doors[d] = occ.has(key(c.gx + dx, c.gy + dy));
    }
    return {
      id: i,
      gx: c.gx,
      gy: c.gy,
      type: types[i],
      dist: dist[i],
      cleared: types[i] === 'start',
      visited: false,
      discovered: false,
      doors,
      obstacles: makeObstacles(rng, types[i])
    };
  });
}

function makeObstacles(rng: SeededRng, type: RoomType): Obstacle[] {
  const obs: Obstacle[] = [];
  if (type === 'start') return obs;

  if (type === 'boss') {
    obs.push({ kind: 'bush', x: 130, y: 470, r: 50, variant: 0 });
    obs.push({ kind: 'bush', x: W - 130, y: 470, r: 50, variant: 1 });
    return obs;
  }

  const rocks = type === 'drake' ? 2 : rng.int(2, 4);
  const bushes = rng.int(1, 3);

  const tryPlace = (kind: Obstacle['kind'], r: number) => {
    for (let a = 0; a < 50; a++) {
      const x = rng.range(115, W - 115);
      const y = rng.range(110, H - 110);
      // Keep the cross-shaped door corridors and the central arena clear.
      if (Math.abs(x - W / 2) < 125 || Math.abs(y - H / 2) < 95) continue;
      if (Math.hypot(x - W / 2, y - H / 2) < 210) continue;
      if (obs.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 34)) continue;
      obs.push({ kind, x, y, r, variant: rng.int(0, 2) });
      return;
    }
  };

  for (let i = 0; i < rocks; i++) tryPlace('rock', rng.range(28, 40));
  for (let i = 0; i < bushes; i++) tryPlace('bush', rng.range(42, 54));
  return obs;
}

function fallbackMap(rng: SeededRng): Room[] {
  const cells: Cell[] = [
    { gx: 3, gy: 3 },
    { gx: 4, gy: 3 },
    { gx: 3, gy: 2 },
    { gx: 3, gy: 4 },
    { gx: 2, gy: 3 },
    { gx: 1, gy: 3 },
    { gx: 5, gy: 3 },
    { gx: 6, gy: 3 }
  ];
  const types: RoomType[] = ['start', 'lane', 'jungle_red', 'jungle_blue', 'krugs', 'drake', 'turret', 'boss'];
  return buildRooms(rng, cells, types);
}
