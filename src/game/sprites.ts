/**
 * Sprite loader: loads AI-generated sprites from /public/sprites, removes the flat
 * chroma-key background (green / magenta) by flood-filling from the image border,
 * trims empty margins and pre-builds a white "hit flash" silhouette.
 * Missing sprites simply fall back to procedural vector drawing in the renderer.
 */
export type SpriteKey =
  | 'hero_lancer'
  | 'hero_archer'
  | 'hero_exorcist'
  | 'minion_melee'
  | 'minion_caster'
  | 'minion_siege'
  | 'jungle_krug'
  | 'jungle_raptor'
  | 'jungle_red'
  | 'jungle_blue'
  | 'turret'
  | 'drake'
  | 'boss_void'
  | 'void_mite'
  | 'shopkeeper'
  | 'prop_rock'
  | 'prop_bush';

export const SPRITE_KEYS: SpriteKey[] = [
  'hero_lancer',
  'hero_archer',
  'hero_exorcist',
  'minion_melee',
  'minion_caster',
  'minion_siege',
  'jungle_krug',
  'jungle_raptor',
  'jungle_red',
  'jungle_blue',
  'turret',
  'drake',
  'boss_void',
  'void_mite',
  'shopkeeper',
  'prop_rock',
  'prop_bush'
];

export interface ProcessedSprite {
  canvas: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  w: number;
  h: number;
}

const store = new Map<SpriteKey, ProcessedSprite>();
let floorImage: HTMLImageElement | null = null;

export function getSprite(key: SpriteKey): ProcessedSprite | undefined {
  return store.get(key);
}

export function getFloorImage(): HTMLImageElement | null {
  return floorImage;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadFirst(base: string): Promise<HTMLImageElement | null> {
  for (const ext of ['png', 'jpg', 'webp']) {
    const img = await loadImage(`${base}.${ext}`);
    if (img) return img;
  }
  return null;
}

function colorDistSq(px: Uint8ClampedArray, i: number, r: number, g: number, b: number): number {
  const dr = px[i] - r;
  const dg = px[i + 1] - g;
  const db = px[i + 2] - b;
  return dr * dr + dg * dg + db * db;
}

/** Removes a flat border-connected background colour and trims transparent margins. */
export function processSprite(img: HTMLImageElement, maxSize = 360): ProcessedSprite | null {
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;

  const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
  const alreadyTransparent = corners.filter((i) => px[i + 3] < 24).length >= 3;

  if (!alreadyTransparent) {
    // Average a few border samples to estimate the key colour.
    let r = 0;
    let g = 0;
    let b = 0;
    let n = 0;
    const sample = (x: number, y: number) => {
      const i = (y * w + x) * 4;
      r += px[i];
      g += px[i + 1];
      b += px[i + 2];
      n += 1;
    };
    for (let k = 0; k < 6; k++) {
      sample(k, k);
      sample(w - 1 - k, k);
      sample(k, h - 1 - k);
      sample(w - 1 - k, h - 1 - k);
    }
    r /= n;
    g /= n;
    b /= n;

    const HARD = 95 * 95;
    const SOFT = 165 * 165;
    const removed = new Uint8Array(w * h);
    const queue: number[] = [];
    const tryPush = (p: number) => {
      if (removed[p]) return;
      if (colorDistSq(px, p * 4, r, g, b) <= HARD) {
        removed[p] = 1;
        queue.push(p);
      }
    };
    for (let x = 0; x < w; x++) {
      tryPush(x);
      tryPush((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      tryPush(y * w);
      tryPush(y * w + w - 1);
    }
    while (queue.length > 0) {
      const p = queue.pop()!;
      const x = p % w;
      const y = (p - x) / w;
      if (x > 0) tryPush(p - 1);
      if (x < w - 1) tryPush(p + 1);
      if (y > 0) tryPush(p - w);
      if (y < h - 1) tryPush(p + w);
    }

    const greenKey = g > r + 60 && g > b + 60;
    const magentaKey = r > g + 60 && b > g + 60;
    for (let p = 0; p < w * h; p++) {
      const i = p * 4;
      if (removed[p]) {
        px[i + 3] = 0;
        continue;
      }
      // Soften & de-spill pixels that touch the removed background.
      const x = p % w;
      const y = (p - x) / w;
      const touches =
        (x > 0 && removed[p - 1]) ||
        (x < w - 1 && removed[p + 1]) ||
        (y > 0 && removed[p - w]) ||
        (y < h - 1 && removed[p + w]);
      if (!touches) continue;
      const d = colorDistSq(px, i, r, g, b);
      if (d < SOFT) {
        px[i + 3] = Math.round(255 * Math.min(1, (d - HARD) / (SOFT - HARD) + 0.25));
      }
      if (greenKey) px[i + 1] = Math.min(px[i + 1], Math.max(px[i], px[i + 2]));
      if (magentaKey) {
        const cap = px[i + 1] + 40;
        px[i] = Math.min(px[i], cap);
        px[i + 2] = Math.min(px[i + 2], cap);
      }
    }
    // Global de-spill for semi-transparent tints of the key colour inside the subject.
    if (greenKey) {
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] === 0) continue;
        const gr = px[i + 1];
        const mx = Math.max(px[i], px[i + 2]);
        if (gr > mx + 70 && gr > 170) px[i + 1] = mx + 20;
      }
    }
    ctx.putImageData(data, 0, 0);
  }

  // Trim transparent margins.
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (px[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  canvas.getContext('2d')!.drawImage(work, minX, minY, tw, th, 0, 0, tw, th);

  const flash = document.createElement('canvas');
  flash.width = tw;
  flash.height = th;
  const fctx = flash.getContext('2d')!;
  fctx.drawImage(canvas, 0, 0);
  fctx.globalCompositeOperation = 'source-in';
  fctx.fillStyle = '#FFFFFF';
  fctx.fillRect(0, 0, tw, th);

  return { canvas, flash, w: tw, h: th };
}

/** Loads every sprite in parallel; `onProgress` fires each time one becomes available. */
export async function loadAllSprites(onProgress?: () => void): Promise<void> {
  const base = `${import.meta.env.BASE_URL}sprites/`;
  await Promise.all([
    ...SPRITE_KEYS.map(async (key) => {
      const img = await loadFirst(base + key);
      if (!img) return;
      const processed = processSprite(img);
      if (processed) {
        store.set(key, processed);
        onProgress?.();
      }
    }),
    (async () => {
      const img = await loadFirst(base + 'floor_tile');
      if (img) {
        floorImage = img;
        onProgress?.();
      }
    })()
  ]);
}
