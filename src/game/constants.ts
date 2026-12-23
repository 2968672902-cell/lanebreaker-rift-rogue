/** Logical room size (canvas is scaled to fit the screen). */
export const W = 960;
export const H = 600;
export const WALL = 44;
export const DOOR_HALF = 50;

export const INNER = {
  left: WALL,
  right: W - WALL,
  top: WALL,
  bottom: H - WALL
};

/** Hard run limit — every booth session is guaranteed to end within 3 minutes of gameplay. */
export const TIME_LIMIT = 180;

export const ROOM_COUNT = 8;

export const FOUNTAIN = { x: W / 2, y: H / 2, r: 105 };
export const SHOPKEEPER = { x: 250, y: 165, r: 26 };
export const START_SPAWN = { x: W / 2, y: H / 2 + 30 };

export const STARTING_GOLD = 500;
export const MAX_ITEMS = 6;
export const MAX_LEVEL = 18;
