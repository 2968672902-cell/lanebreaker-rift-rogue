import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { EnemyKind, HeroId } from './types';

export type ModelKey =
  | 'Knight'
  | 'Rogue'
  | 'Rogue_Hooded'
  | 'Mage'
  | 'Barbarian'
  | 'Skeleton_Warrior'
  | 'Skeleton_Mage'
  | 'Skeleton_Minion'
  | 'Skeleton_Rogue'
  | 'Dragon'
  | 'Velociraptor'
  | 'Spider'
  | 'SiegeCannon'
  | 'ArcaneTurret'
  | 'WeaponSpear'
  | 'WeaponBow'
  | 'wall'
  | 'wall_doorway'
  | 'wall_corner'
  | 'pillar'
  | 'torch_lit'
  | 'rubble_large'
  | 'banner_blue'
  | 'banner_red'
  | 'chest_gold';

export type TextureKey = 'floor_rift' | 'circle_fountain' | 'circle_exorcism' | 'vfx_slash' | 'vfx_acid_pool';

const MODEL_KEYS: ModelKey[] = [
  'Knight',
  'Rogue',
  'Rogue_Hooded',
  'Mage',
  'Barbarian',
  'Skeleton_Warrior',
  'Skeleton_Mage',
  'Skeleton_Minion',
  'Skeleton_Rogue',
  'Dragon',
  'Velociraptor',
  'Spider',
  'SiegeCannon',
  'ArcaneTurret',
  'WeaponSpear',
  'WeaponBow',
  'wall',
  'wall_doorway',
  'wall_corner',
  'pillar',
  'torch_lit',
  'rubble_large',
  'banner_blue',
  'banner_red',
  'chest_gold'
];

const TEXTURE_KEYS: TextureKey[] = ['floor_rift', 'circle_fountain', 'circle_exorcism', 'vfx_slash', 'vfx_acid_pool'];

export class Assets3D {
  models = new Map<ModelKey, GLTF>();
  textures = new Map<TextureKey, THREE.Texture>();
  floorNormalMap: THREE.CanvasTexture | null = null;
  floorRoughnessMap: THREE.CanvasTexture | null = null;
  private surfaceBumps = new Map<'bark' | 'granite' | 'chitin', THREE.CanvasTexture>();
  private fumeTex: THREE.CanvasTexture | null = null;
  private glowHaloTex: THREE.CanvasTexture | null = null;
  private shadowDiscTex: THREE.CanvasTexture | null = null;
  loaded = false;
  private loadingPromise: Promise<void> | null = null;

  loadAll(onProgress?: () => void): Promise<void> {
    if (this.loadingPromise) return this.loadingPromise;
    const gltfLoader = new GLTFLoader();
    const texLoader = new THREE.TextureLoader();
    const base = import.meta.env.BASE_URL;

    this.loadingPromise = Promise.all([
      ...MODEL_KEYS.map(
        (key) =>
          new Promise<void>((resolve) => {
            gltfLoader.load(
              `${base}models/${key}.glb`,
              (gltf) => {
                gltf.scene.traverse((obj) => {
                  if ((obj as THREE.Mesh).isMesh) {
                    const m = obj as THREE.Mesh;
                    m.castShadow = true;
                    m.receiveShadow = true;
                  }
                });
                this.models.set(key, gltf);
                onProgress?.();
                resolve();
              },
              undefined,
              () => resolve()
            );
          })
      ),
      ...TEXTURE_KEYS.map(
        (key) =>
          new Promise<void>((resolve) => {
            texLoader.load(
              `${base}textures/${key}.jpg`,
              (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                if (key === 'floor_rift') {
                  tex.wrapS = THREE.RepeatWrapping;
                  tex.wrapT = THREE.RepeatWrapping;
                  tex.repeat.set(5.5, 3.5);
                  this.buildFloorPbrMaps(tex);
                }
                this.textures.set(key, tex);
                onProgress?.();
                resolve();
              },
              undefined,
              () => resolve()
            );
          })
      )
    ]).then(() => {
      this.loaded = true;
    });

    return this.loadingPromise;
  }

  getStaticProp(key: ModelKey): THREE.Object3D | null {
    const gltf = this.models.get(key);
    if (!gltf) return null;
    return gltf.scene.clone(true);
  }

  /** Soft procedural billowing cloud puff texture for rising 3D toxic fumes & volcanic smoke. */
  getFumeTexture(): THREE.CanvasTexture {
    if (this.fumeTex) return this.fumeTex;
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    // Layer 7 soft offset radial puffs for organic painterly gas cloud silhouette
    const lobes = [
      { x: 0.5, y: 0.5, r: 0.42, a: 0.48 },
      { x: 0.36, y: 0.44, r: 0.3, a: 0.36 },
      { x: 0.64, y: 0.46, r: 0.28, a: 0.34 },
      { x: 0.46, y: 0.64, r: 0.29, a: 0.32 },
      { x: 0.58, y: 0.35, r: 0.24, a: 0.3 },
      { x: 0.38, y: 0.58, r: 0.22, a: 0.26 },
      { x: 0.52, y: 0.48, r: 0.18, a: 0.42 }
    ];
    for (const l of lobes) {
      const cx = l.x * size;
      const cy = l.y * size;
      const rad = l.r * size;
      const grad = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
      grad.addColorStop(0, `rgba(255, 255, 255, ${l.a})`);
      grad.addColorStop(0.55, `rgba(235, 255, 240, ${l.a * 0.45})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.fumeTex = tex;
    return tex;
  }

  /** Synthesizes Sobel tangent-space Normal + Roughness PBR maps from floor_rift.jpg so every stone catches torchlight! */
  private buildFloorPbrMaps(floorTex: THREE.Texture): void {
    const img = floorTex.image as HTMLImageElement | undefined;
    if (!img || !img.width || !img.height) return;
    const w = 256;
    const h = 256;
    const src = document.createElement('canvas');
    src.width = w;
    src.height = h;
    const sctx = src.getContext('2d');
    if (!sctx) return;
    sctx.drawImage(img, 0, 0, w, h);
    const data = sctx.getImageData(0, 0, w, h).data;

    const lum = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      lum[i] = (data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114) / 255;
    }

    const normCanvas = document.createElement('canvas');
    normCanvas.width = w;
    normCanvas.height = h;
    const nctx = normCanvas.getContext('2d')!;
    const nImg = nctx.createImageData(w, h);

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = w;
    roughCanvas.height = h;
    const rctx = roughCanvas.getContext('2d')!;
    const rImg = rctx.createImageData(w, h);

    const strength = 3.2;
    for (let y = 0; y < h; y++) {
      const ym = (y - 1 + h) % h;
      const yp = (y + 1) % h;
      for (let x = 0; x < w; x++) {
        const xm = (x - 1 + w) % w;
        const xp = (x + 1) % w;
        const tl = lum[ym * w + xm];
        const t = lum[ym * w + x];
        const tr = lum[ym * w + xp];
        const l = lum[y * w + xm];
        const r = lum[y * w + xp];
        const bl = lum[yp * w + xm];
        const b = lum[yp * w + x];
        const br = lum[yp * w + xp];

        const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
        const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
        let nx = -dx;
        let ny = -dy;
        let nz = 1.0;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len;
        ny /= len;
        nz /= len;

        const idx = (y * w + x) * 4;
        nImg.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
        nImg.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        nImg.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        nImg.data[idx + 3] = 255;

        // Higher stone tops slightly glossier (wet Rift stone), recessed crevices rougher
        const cur = lum[y * w + x];
        const roughVal = Math.round(Math.max(95, Math.min(242, (0.94 - cur * 0.42) * 255)));
        rImg.data[idx] = roughVal;
        rImg.data[idx + 1] = roughVal;
        rImg.data[idx + 2] = roughVal;
        rImg.data[idx + 3] = 255;
      }
    }
    nctx.putImageData(nImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);

    const nTex = new THREE.CanvasTexture(normCanvas);
    nTex.wrapS = THREE.RepeatWrapping;
    nTex.wrapT = THREE.RepeatWrapping;
    nTex.repeat.set(5.5, 3.5);
    this.floorNormalMap = nTex;

    const rTex = new THREE.CanvasTexture(roughCanvas);
    rTex.wrapS = THREE.RepeatWrapping;
    rTex.wrapT = THREE.RepeatWrapping;
    rTex.repeat.set(5.5, 3.5);
    this.floorRoughnessMap = rTex;
  }

  /** Procedural PBR bump texture for sculpted monsters (gnarled bark, carved granite, void chitin). */
  getSurfaceBump(kind: 'bark' | 'granite' | 'chitin'): THREE.CanvasTexture {
    const cached = this.surfaceBumps.get(kind);
    if (cached) return cached;
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    if (kind === 'bark') {
      for (let i = 0; i < 64; i++) {
        const x = (i * 19) % size;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(22,22,22,0.55)' : 'rgba(215,215,215,0.42)';
        ctx.lineWidth = 2 + (i % 3);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + ((i % 5) - 2) * 6, size * 0.35, x - ((i % 4) - 2) * 5, size * 0.7, x, size);
        ctx.stroke();
      }
    } else if (kind === 'granite') {
      for (let i = 0; i < 180; i++) {
        const x = (i * 37) % size;
        const y = (i * 53) % size;
        const r = 3 + (i % 9);
        const shade = i % 3 === 0 ? 45 : i % 3 === 1 ? 190 : 125;
        ctx.fillStyle = `rgba(${shade},${shade},${shade},0.42)`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(20,20,20,0.65)';
      ctx.lineWidth = 2;
      for (let k = 0; k < 10; k++) {
        ctx.beginPath();
        ctx.moveTo((k * 23) % size, 0);
        ctx.lineTo((k * 41 + 19) % size, size * 0.5);
        ctx.lineTo((k * 17 + 7) % size, size);
        ctx.stroke();
      }
    } else {
      // Overlapping curved organic void chitin ridges
      for (let row = 0; row < 12; row++) {
        const y = row * 12;
        ctx.strokeStyle = 'rgba(235,235,235,0.48)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(size * 0.5, y + 10, size, y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(25,25,25,0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y + 4);
        ctx.quadraticCurveTo(size * 0.5, y + 14, size, y + 4);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    this.surfaceBumps.set(kind, tex);
    return tex;
  }

  /** Soft additive radial halo for wall torches, lanterns, and spell flares. */
  getGlowHaloTexture(): THREE.CanvasTexture {
    if (this.glowHaloTex) return this.glowHaloTex;
    const s = 128;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(255,235,200,0.65)');
    g.addColorStop(0.65, 'rgba(255,160,80,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.glowHaloTex = tex;
    return tex;
  }

  /** Soft radial contact drop-shadow under characters & monsters so they feel grounded on the stone bricks. */
  getShadowDiscTexture(): THREE.CanvasTexture {
    if (this.shadowDiscTex) return this.shadowDiscTex;
    const s = 64;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.62)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    const tex = new THREE.CanvasTexture(c);
    this.shadowDiscTex = tex;
    return tex;
  }
}

export const assets3d = new Assets3D();

export class AnimatedRig {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null = null;
  clips = new Map<string, THREE.AnimationClip>();
  currentClip = '';
  currentAction: THREE.AnimationAction | null = null;
  private meshes: THREE.Mesh[] = [];
  private baseEmissives = new Map<THREE.Mesh, { color: THREE.Color; intensity: number }>();

  constructor(root: THREE.Group, gltf?: GLTF) {
    this.root = root;
    if (gltf && gltf.animations.length > 0) {
      this.mixer = new THREE.AnimationMixer(root);
      for (const clip of gltf.animations) {
        this.clips.set(clip.name, clip);
      }
    }
    this.collectMeshes();
  }

  private collectMeshes(): void {
    this.meshes = [];
    this.baseEmissives.clear();
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => m.clone());
        } else if (mesh.material) {
          mesh.material = mesh.material.clone();
        }
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && mat.emissive) {
          this.baseEmissives.set(mesh, {
            color: mat.emissive.clone(),
            intensity: mat.emissiveIntensity ?? 0
          });
        }
        this.meshes.push(mesh);
      }
    });
  }

  play(names: string[], opts: { loop?: boolean; timeScale?: number; fade?: number; forceRestart?: boolean } = {}): void {
    if (!this.mixer) return;
    let clip: THREE.AnimationClip | undefined;
    let chosenName = '';
    for (const n of names) {
      const c = this.clips.get(n);
      if (c) {
        clip = c;
        chosenName = n;
        break;
      }
    }
    if (!clip) return;
    if (chosenName === this.currentClip && !opts.forceRestart) {
      if (this.currentAction && opts.timeScale !== undefined) {
        this.currentAction.timeScale = opts.timeScale;
      }
      return;
    }

    const next = this.mixer.clipAction(clip);
    next.reset();
    next.setLoop(opts.loop === false ? THREE.LoopOnce : THREE.LoopRepeat, opts.loop === false ? 1 : Infinity);
    next.clampWhenFinished = opts.loop === false;
    next.timeScale = opts.timeScale ?? 1;
    next.fadeIn(opts.fade ?? 0.09).play();

    if (this.currentAction && this.currentAction !== next) {
      this.currentAction.fadeOut(opts.fade ?? 0.09);
    }
    this.currentAction = next;
    this.currentClip = chosenName;
  }

  update(dt: number): void {
    this.mixer?.update(dt);
  }

  setHitFlash(amount: number): void {
    for (const mesh of this.meshes) {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (!mat || !mat.emissive) continue;
      const base = this.baseEmissives.get(mesh);
      if (amount > 0.22) {
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = amount * 1.45;
      } else if (base) {
        mat.emissive.copy(base.color);
        mat.emissiveIntensity = base.intensity;
      }
    }
  }

  setTint(colorHex: number, emissiveHex?: number, emissiveIntensity = 0.35): void {
    const c = new THREE.Color(colorHex);
    for (const mesh of this.meshes) {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (!mat) continue;
      if (mat.color) mat.color.lerp(c, 0.45);
      if (emissiveHex !== undefined && mat.emissive) {
        const prev = this.baseEmissives.get(mesh);
        // Preserve already-high emissive cores on sculpted weapons/crystals
        if (prev && prev.intensity >= 1.2) continue;
        mat.emissive.setHex(emissiveHex);
        mat.emissiveIntensity = emissiveIntensity;
        this.baseEmissives.set(mesh, { color: mat.emissive.clone(), intensity: emissiveIntensity });
      }
    }
  }

  setOpacity(alpha: number): void {
    for (const mesh of this.meshes) {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (!mat) continue;
      mat.transparent = alpha < 0.99;
      mat.opacity = alpha;
    }
  }
}

function hideNodes(root: THREE.Object3D, names: string[]): void {
  const set = new Set(names);
  root.traverse((o) => {
    if (set.has(o.name)) o.visible = false;
  });
}

function attachToBone(root: THREE.Object3D, boneName: string, child: THREE.Object3D): void {
  let target: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (o.name === boneName) target = o;
  });
  if (target) (target as THREE.Object3D).add(child);
  else root.add(child);
}

function addContactShadow(root: THREE.Object3D, diameter: number): void {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(diameter, diameter),
    new THREE.MeshBasicMaterial({
      map: assets3d.getShadowDiscTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.78
    })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  m.name = 'contact_shadow';
  root.add(m);
}

/**
 * Builds rigged 3D champions with MOBA-inspired original armor flourishes & sculpted GLB weapons:
 * - VARRO: Royal silver-blue lance vanguard (sculpted GLB spear + starlight blade aura + golden shoulder crest)
 * - CHENLAN: Spirit archer (sculpted GLB golden recurve bow + 4 orbiting floating golden talismans)
 * - ROAK: Ember exorcist (hooded dark coat + glowing orange ember lantern + fiery iron chains)
 */
export function buildHeroRig(heroId: HeroId): AnimatedRig {
  const wrap = new THREE.Group();
  addContactShadow(wrap, 2.3);
  const modelKey: ModelKey = heroId === 'lancer' ? 'Knight' : heroId === 'archer' ? 'Rogue' : 'Rogue_Hooded';
  const gltf = assets3d.models.get(modelKey);

  if (gltf) {
    const cloned = SkeletonUtils.clone(gltf.scene);
    cloned.scale.setScalar(1.22);
    wrap.add(cloned);

    if (heroId === 'lancer') {
      // Pure Royal Spear Vanguard (hide all shields/swords, attach iconic long trident-spear + gold battle halo!)
      hideNodes(cloned, [
        '1H_Sword_Offhand',
        'Badge_Shield',
        'Rectangle_Shield',
        'Round_Shield',
        'Spike_Shield',
        '1H_Sword',
        '2H_Sword'
      ]);
      attachToBone(cloned, 'handslot.r', createRoyalStarlightSpear());

      // Floating golden royal wing-crest behind shoulders
      const crest = new THREE.Group();
      crest.name = 'hero_flair';
      const wingMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0x00aeef,
        emissiveIntensity: 1.4,
        metalness: 0.7
      });
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 4), wingMat);
        wing.position.set(s * 0.55, 1.85, -0.45);
        wing.rotation.z = -s * 0.55;
        wing.rotation.x = -0.3;
        crest.add(wing);
      }
      wrap.add(crest);
    } else if (heroId === 'archer') {
      hideNodes(cloned, ['Knife_Offhand', '1H_Crossbow', '2H_Crossbow']);
      attachToBone(cloned, 'handslot.r', createSpiritCrescentBow());

      // 4 Floating Glowing Paper Talismans orbiting Chenlan!
      const talismanRing = new THREE.Group();
      talismanRing.name = 'hero_flair';
      const talMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.8,
        side: THREE.DoubleSide
      });
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI * 2) / 4;
        const card = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.44), talMat);
        card.position.set(Math.cos(a) * 1.15, 1.55 + (i % 2) * 0.28, Math.sin(a) * 1.15);
        card.rotation.y = -a + Math.PI / 2;
        talismanRing.add(card);
      }
      wrap.add(talismanRing);
    } else {
      hideNodes(cloned, ['Knife_Offhand', '1H_Crossbow', '2H_Crossbow']);
      attachToBone(cloned, 'handslot.l', createEmberLantern());
      attachToBone(cloned, 'handslot.r', createEmberChainWhip());

      // Floating glowing ember rune shards orbiting Roak's cloak
      const emberRing = new THREE.Group();
      emberRing.name = 'hero_flair';
      const runeMat = new THREE.MeshStandardMaterial({
        color: 0xff9a4d,
        emissive: 0xff5500,
        emissiveIntensity: 2.5
      });
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), runeMat);
        shard.position.set(Math.cos(a) * 1.05, 1.6, Math.sin(a) * 1.05);
        emberRing.add(shard);
      }
      wrap.add(emberRing);
    }

    const rig = new AnimatedRig(wrap, gltf);
    if (heroId === 'lancer') rig.setTint(0x38bdf8, 0x0369a1, 0.14);
    else if (heroId === 'archer') rig.setTint(0xbae6fd, 0x0284c7, 0.18);
    else rig.setTint(0x2d1f26, 0xea580c, 0.22);
    rig.play(['Idle']);
    return rig;
  }

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.5, 1.1, 6, 12),
    new THREE.MeshStandardMaterial({
      color: heroId === 'lancer' ? 0x38bdf8 : heroId === 'archer' ? 0x7de3ff : 0xff9a4d,
      emissive: heroId === 'lancer' ? 0x00aeef : heroId === 'archer' ? 0x0284c7 : 0xea580c,
      emissiveIntensity: 0.4
    })
  );
  body.position.y = 1.05;
  wrap.add(body);
  return new AnimatedRig(wrap);
}

export function buildShopkeeperRig(): AnimatedRig {
  const wrap = new THREE.Group();
  const gltf = assets3d.models.get('Mage');
  if (gltf) {
    const cloned = SkeletonUtils.clone(gltf.scene);
    cloned.scale.setScalar(1.22);
    hideNodes(cloned, ['Spellbook_open', '1H_Wand']);
    wrap.add(cloned);
    const rig = new AnimatedRig(wrap, gltf);
    rig.setTint(0xf59e0b, 0x92400e, 0.16);
    rig.play(['Idle']);
    return rig;
  }
  const mesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.65, 1.8, 8),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, emissiveIntensity: 0.3 })
  );
  mesh.position.y = 0.9;
  wrap.add(mesh);
  return new AnimatedRig(wrap);
}

export type CustomEnemyType =
  | 'turret'
  | 'drake'
  | 'drake_glb'
  | 'boss'
  | 'siege'
  | 'krug'
  | 'red_brute'
  | 'blue_sentinel'
  | 'raptor'
  | 'raptor_glb'
  | 'spider_glb'
  | 'wolf';

/**
 * Builds distinct MOBA-archetype 3D monsters:
 * - Real CC0 Quaternius animated GLBs for Inferno Drake (Dragon.glb), Razorbeak Raptor (Velociraptor.glb),
 *   Void Mite (Spider.glb), Triple-Barrel Siege Cannon (SiegeCannon.glb), and Arcane Outer Turret (ArcaneTurret.glb)!
 * - PBR bump-mapped & spline-sculpted 3D models for Red Brambleback, Blue Sentinel, Murkwolves, Krugs, and Void Leviathan Boss!
 * - Rigged KayKit skeletons with custom red-side lane gear for Melee/Caster Minions.
 */
export function buildEnemyVisual(kind: EnemyKind): { rig: AnimatedRig; customType?: CustomEnemyType } {
  if (kind === 'turret') {
    const g = createTurretMesh();
    addContactShadow(g, 4.4);
    return { rig: new AnimatedRig(g), customType: 'turret' };
  }
  if (kind === 'drake') {
    const drakeGltf = assets3d.models.get('Dragon');
    if (drakeGltf) {
      const wrap = new THREE.Group();
      addContactShadow(wrap, 5.2);
      const cloned = SkeletonUtils.clone(drakeGltf.scene);
      cloned.scale.setScalar(1.22);
      cloned.position.y = 1.1;
      cloned.name = 'drake_glb_body';
      wrap.add(cloned);
      // Molten inferno aura ring beneath dragon wings
      const flameCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.52, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      flameCore.position.set(0, 2.2, 0.4);
      wrap.add(flameCore);
      const rig = new AnimatedRig(wrap, drakeGltf);
      rig.setTint(0xea580c, 0xc2410c, 0.42);
      rig.play(['Dragon_Flying']);
      return { rig, customType: 'drake_glb' };
    }
    const g = createDrakeMesh();
    addContactShadow(g, 5.0);
    return { rig: new AnimatedRig(g), customType: 'drake' };
  }
  if (kind === 'boss_void') {
    const g = createVoidBossMesh();
    addContactShadow(g, 7.6);
    return { rig: new AnimatedRig(g), customType: 'boss' };
  }
  if (kind === 'minion_siege') {
    const g = createSiegeCartMesh();
    addContactShadow(g, 3.0);
    return { rig: new AnimatedRig(g), customType: 'siege' };
  }
  if (kind === 'krug' || kind === 'krug_small') {
    const g = createKrugMesh(kind === 'krug_small');
    addContactShadow(g, kind === 'krug_small' ? 1.8 : 3.2);
    return { rig: new AnimatedRig(g), customType: 'krug' };
  }
  if (kind === 'red_brute') {
    const g = createRedBrambleMesh();
    addContactShadow(g, 4.2);
    return { rig: new AnimatedRig(g), customType: 'red_brute' };
  }
  if (kind === 'blue_sentinel') {
    const g = createBlueSentinelMesh();
    addContactShadow(g, 4.4);
    return { rig: new AnimatedRig(g), customType: 'blue_sentinel' };
  }
  if (kind === 'raptor') {
    const rapGltf = assets3d.models.get('Velociraptor');
    if (rapGltf) {
      const wrap = new THREE.Group();
      addContactShadow(wrap, 2.1);
      const cloned = SkeletonUtils.clone(rapGltf.scene);
      cloned.scale.setScalar(0.27);
      wrap.add(cloned);
      // Glowing fiery razor-crest plume on back of head
      const crest = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.65, 5),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf97316, emissiveIntensity: 2.2 })
      );
      crest.position.set(0, 1.45, 0.52);
      crest.rotation.x = -0.85;
      wrap.add(crest);
      const rig = new AnimatedRig(wrap, rapGltf);
      rig.setTint(0xea580c, 0x9a3412, 0.34);
      rig.play(['Velociraptor_Idle']);
      return { rig, customType: 'raptor_glb' };
    }
    const g = createRaptorMesh();
    addContactShadow(g, 2.0);
    return { rig: new AnimatedRig(g), customType: 'raptor' };
  }
  if (kind === 'wolf') {
    const g = createMurkwolfMesh();
    addContactShadow(g, 2.4);
    return { rig: new AnimatedRig(g), customType: 'wolf' };
  }
  if (kind === 'void_mite') {
    const spGltf = assets3d.models.get('Spider');
    if (spGltf) {
      const wrap = new THREE.Group();
      addContactShadow(wrap, 2.2);
      const cloned = SkeletonUtils.clone(spGltf.scene);
      cloned.scale.setScalar(0.28);
      wrap.add(cloned);
      const rig = new AnimatedRig(wrap, spGltf);
      rig.setTint(0x6b21a8, 0xa855f7, 0.45);
      rig.play(['Spider_Walk', 'Spider_Idle']);
      return { rig, customType: 'spider_glb' };
    }
  }

  const wrap = new THREE.Group();
  addContactShadow(wrap, 1.85);
  let modelKey: ModelKey = 'Skeleton_Warrior';
  let scale = 0.92;
  let tint = 0xdc2626;
  let emissive = 0x7f1d1d;

  if (kind === 'minion_melee') {
    modelKey = 'Skeleton_Warrior';
    scale = 0.94;
    tint = 0xef4444;
    emissive = 0x991b1b;
  } else if (kind === 'minion_caster') {
    modelKey = 'Skeleton_Mage';
    scale = 0.92;
    tint = 0xa855f7;
    emissive = 0x6b21a8;
  } else if (kind === 'void_mite') {
    modelKey = 'Skeleton_Minion';
    scale = 0.72;
    tint = 0xc084fc;
    emissive = 0x7e22ce;
  }

  const gltf = assets3d.models.get(modelKey);
  if (gltf) {
    const cloned = SkeletonUtils.clone(gltf.scene);
    cloned.scale.setScalar(scale);
    if (kind === 'minion_melee') {
      attachToBone(cloned, 'handslot.r', createMiniSword(0xfca5a5));
      attachToBone(cloned, 'handslot.l', createMiniShield(0xdc2626));
    } else if (kind === 'minion_caster') {
      attachToBone(cloned, 'handslot.r', createCasterStaff(0xc084fc));
    }
    wrap.add(cloned);
    const rig = new AnimatedRig(wrap, gltf);
    rig.setTint(tint, emissive, 0.25);
    rig.play(['Idle']);
    return { rig };
  }

  const fallback = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.75 * scale),
    new THREE.MeshStandardMaterial({ color: tint, emissive, emissiveIntensity: 0.45 })
  );
  fallback.position.y = 0.8 * scale;
  wrap.add(fallback);
  return { rig: new AnimatedRig(wrap) };
}

// ===================== CUSTOM 3D WEAPONS (SCULPTED CC0 GLBs + GLOWING AURAS) =====================

function createRoyalStarlightSpear(): THREE.Group {
  const g = new THREE.Group();
  const glb = assets3d.getStaticProp('WeaponSpear');
  if (glb) {
    glb.scale.setScalar(0.32);
    glb.position.y = 0.82;
    glb.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mat = ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).clone();
        mat.metalness = 0.78;
        mat.roughness = 0.22;
        mat.emissive = new THREE.Color(0x0284c7);
        mat.emissiveIntensity = 0.55;
        (o as THREE.Mesh).material = mat;
      }
    });
    g.add(glb);
    // Luminous azure energy edge & crimson knight tassel aligned right below blade
    const energyTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.15, 0.78, 4),
      new THREE.MeshBasicMaterial({ color: 0x7ce8ff, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, toneMapped: false })
    );
    energyTip.position.y = 2.38;
    g.add(energyTip);
    const tassel = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.44, 6),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.9 })
    );
    tassel.position.set(0, 1.62, 0.08);
    tassel.rotation.x = Math.PI;
    g.add(tassel);
    g.rotation.x = Math.PI / 2;
    return g;
  }

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 3.25, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.18 })
  );
  shaft.position.y = 1.05;
  g.add(shaft);

  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x7ce8ff,
    emissive: 0x00aeef,
    emissiveIntensity: 2.3,
    metalness: 0.7
  });
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.8, 4), bladeMat);
  tip.position.y = 2.95;
  g.add(tip);

  for (const s of [-1, 1]) {
    const sideProng = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.45, 4), bladeMat);
    sideProng.position.set(s * 0.2, 2.55, 0);
    sideProng.rotation.z = -s * 0.45;
    g.add(sideProng);
  }

  const goldCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.12, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.8, metalness: 0.85 })
  );
  goldCollar.position.y = 2.32;
  g.add(goldCollar);

  const tassel = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.48, 6),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.9 })
  );
  tassel.position.set(0, 2.02, 0.1);
  tassel.rotation.x = Math.PI;
  g.add(tassel);

  g.rotation.x = Math.PI / 2;
  return g;
}

function createSpiritCrescentBow(): THREE.Group {
  const g = new THREE.Group();
  const glb = assets3d.getStaticProp('WeaponBow');
  if (glb) {
    glb.scale.setScalar(0.32);
    glb.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mat = ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).clone();
        mat.metalness = 0.75;
        mat.roughness = 0.22;
        mat.emissive = new THREE.Color(0x00aeef);
        mat.emissiveIntensity = 1.1;
        (o as THREE.Mesh).material = mat;
      }
    });
    g.add(glb);
    const string = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 1.65, 5),
      new THREE.MeshBasicMaterial({ color: 0x7ce8ff, toneMapped: false })
    );
    string.position.x = -0.25;
    g.add(string);
    g.position.set(0, 0.25, 0.35);
    return g;
  }

  const arc = new THREE.Mesh(
    new THREE.TorusGeometry(0.86, 0.065, 8, 24, Math.PI * 1.25),
    new THREE.MeshStandardMaterial({ color: 0x7de3ff, emissive: 0x00aeef, emissiveIntensity: 2.5 })
  );
  arc.rotation.z = -Math.PI * 0.62;
  g.add(arc);

  const string = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 1.5, 4),
    new THREE.MeshBasicMaterial({ color: 0xe0f7ff })
  );
  string.position.x = -0.32;
  g.add(string);

  g.position.set(0, 0.25, 0.3);
  return g;
}

function createEmberLantern(): THREE.Group {
  const g = new THREE.Group();
  const cage = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.18, 0.48, 6),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.25, wireframe: true })
  );
  cage.position.y = -0.32;
  g.add(cage);

  const flame = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xff6b00, emissiveIntensity: 3.2 })
  );
  flame.position.y = -0.32;
  g.add(flame);
  return g;
}

function createEmberChainWhip(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const link = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.032, 6, 10),
      new THREE.MeshStandardMaterial({ color: 0xff9a4d, emissive: 0xea580c, emissiveIntensity: 2.0 })
    );
    link.position.set(0, 0.2 + i * 0.22, 0);
    link.rotation.y = (i % 2) * (Math.PI / 2);
    g.add(link);
  }
  g.rotation.x = Math.PI / 2;
  return g;
}

function createMiniSword(emissiveHex: number): THREE.Group {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 1.1, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: emissiveHex, emissiveIntensity: 0.7, metalness: 0.7 })
  );
  blade.position.y = 0.55;
  g.add(blade);
  g.rotation.x = Math.PI / 2;
  return g;
}

function createMiniShield(colorHex: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.1, 10),
    new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.4, roughness: 0.5 })
  );
  m.rotation.z = Math.PI / 2;
  return m;
}

function createCasterStaff(glowHex: number): THREE.Group {
  const g = new THREE.Group();
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.06, 1.9, 6),
    new THREE.MeshStandardMaterial({ color: 0x581c87 })
  );
  rod.position.y = 0.7;
  g.add(rod);
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xf5d0fe, emissive: glowHex, emissiveIntensity: 2.6 })
  );
  orb.position.y = 1.75;
  g.add(orb);
  g.rotation.x = Math.PI / 3;
  return g;
}

// ===================== LOL-INSPIRED SCULPTED 3D JUNGLE MONSTERS =====================

/** Red Buff: Cinder Bramblebrute (PBR bump-mapped gnarled bark trunk, curved spline branches/roots, mossy volcanic pauldrons & molten magma core!) */
function createRedBrambleMesh(): THREE.Group {
  const g = new THREE.Group();
  const barkBump = assets3d.getSurfaceBump('bark');
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x3b231b,
    bumpMap: barkBump,
    bumpScale: 0.22,
    roughness: 0.88,
    metalness: 0.06
  });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, bumpMap: barkBump, bumpScale: 0.14, roughness: 0.85 });
  const magmaMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xff4500, emissiveIntensity: 2.6, roughness: 0.2 });
  const thornMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, emissive: 0xea580c, emissiveIntensity: 1.15, roughness: 0.55 });

  const body = new THREE.Group();
  body.name = 'monster_body';
  g.add(body);

  // Sculpted organic gnarled trunk + shoulder humps
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.42, 2.25, 12, 3), barkMat);
  torso.position.y = 1.72;
  body.add(torso);

  for (const s of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), mossMat);
    pauldron.scale.set(1.1, 0.72, 1.0);
    pauldron.position.set(s * 1.15, 2.55, -0.05);
    body.add(pauldron);
  }

  // Glowing molten magma heart + glowing fissure ribs
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.66, 1), magmaMat);
  core.position.set(0, 1.72, 0.72);
  body.add(core);

  for (let r = 0; r < 3; r++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.95 - r * 0.08, 0.075, 6, 16, Math.PI * 0.85), magmaMat);
    rib.position.set(0, 1.2 + r * 0.45, 0.28);
    rib.rotation.x = Math.PI / 2;
    rib.rotation.z = -Math.PI * 0.42;
    body.add(rib);
  }

  // Glowing fiery eyes + carved brow ridge
  const brow = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.24, 0.45), barkMat);
  brow.position.set(0, 2.6, 0.95);
  body.add(brow);
  for (const ex of [-0.34, 0.34]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), magmaMat);
    eye.position.set(ex, 2.38, 1.02);
    body.add(eye);
  }

  // Curved organic spline antler-branches crowning the head!
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.62, 2.65, Math.sin(a) * 0.62),
      new THREE.Vector3(Math.cos(a) * 1.05, 3.45, Math.sin(a) * 1.05),
      new THREE.Vector3(Math.cos(a + 0.18) * 1.22, 4.15, Math.sin(a + 0.18) * 1.22)
    ]);
    const branch = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.12, 6, false), i % 2 === 0 ? thornMat : barkMat);
    body.add(branch);
    const emberTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), magmaMat);
    emberTip.position.copy(curve.getPoint(1));
    body.add(emberTip);
  }

  // Gnarled curved root-claw legs
  for (const lx of [-0.68, 0.68]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 0.95, 10), barkMat);
    leg.position.set(lx, 0.45, 0);
    body.add(leg);
  }

  const magmaHalo = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.065, 8, 32), magmaMat);
  magmaHalo.name = 'sentinel_halo';
  magmaHalo.position.set(0, 2.45, -0.62);
  body.add(magmaHalo);

  // Articulated heavy magma-bark smashing arms
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.name = s < 0 ? 'arm_l' : 'arm_r';
    arm.position.set(s * 1.48, 2.25, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.95, 6, 8), barkMat);
    upper.position.y = -0.62;
    arm.add(upper);
    const fist = new THREE.Mesh(new THREE.IcosahedronGeometry(0.56, 1), magmaMat);
    fist.position.set(0, -1.38, 0.18);
    arm.add(fist);
    body.add(arm);
  }

  return g;
}

/** Blue Buff: Arcane Crest Golem (PBR chiseled granite sentinel, sapphire crystal spires, orbiting rune rings & levitating gauntlets!) */
function createBlueSentinelMesh(): THREE.Group {
  const g = new THREE.Group();
  const graniteBump = assets3d.getSurfaceBump('granite');
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d63,
    bumpMap: graniteBump,
    bumpScale: 0.24,
    roughness: 0.72,
    metalness: 0.22
  });
  const runeMat = new THREE.MeshStandardMaterial({ color: 0x7ce8ff, emissive: 0x00aeef, emissiveIntensity: 2.8, roughness: 0.12 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 2.2,
    metalness: 0.55,
    roughness: 0.12
  });

  const body = new THREE.Group();
  body.name = 'monster_body';
  g.add(body);

  // Sculpted armored granite chest + shoulder monoliths + floating core base
  const upper = new THREE.Mesh(new THREE.IcosahedronGeometry(1.32, 1), stoneMat);
  upper.scale.set(1.28, 0.96, 0.96);
  upper.position.y = 2.08;
  body.add(upper);

  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 1), stoneMat);
    sh.scale.set(1.15, 0.85, 1.0);
    sh.position.set(s * 1.25, 2.6, 0);
    body.add(sh);
  }

  const lower = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.38, 8), stoneMat);
  lower.rotation.x = Math.PI;
  lower.position.y = 0.88;
  body.add(lower);

  // Glowing sapphire arcane chest sigil & visored rune eyes
  const sigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), runeMat);
  sigil.position.set(0, 2.02, 1.12);
  body.add(sigil);

  for (const ex of [-0.36, 0.36]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.14), runeMat);
    eye.position.set(ex, 2.6, 1.12);
    body.add(eye);
  }

  // Twin counter-tilted orbiting arcane rune halos!
  const sentinelHalo = new THREE.Group();
  sentinelHalo.name = 'sentinel_halo';
  sentinelHalo.position.set(0, 2.5, -0.58);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.075, 8, 36), runeMat);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.05, 8, 28), crystalMat);
  ring2.rotation.x = 0.45;
  sentinelHalo.add(ring1, ring2);
  body.add(sentinelHalo);

  const shards: Array<[number, number, number, number, number]> = [
    [0, 3.45, -0.2, 0, 1.55],
    [-0.98, 3.1, -0.15, 0.42, 1.22],
    [0.98, 3.1, -0.15, -0.42, 1.22],
    [-0.55, 3.05, -0.72, 0.25, 1.05],
    [0.55, 3.05, -0.72, -0.25, 1.05]
  ];
  for (const [cx, cy, cz, rz, h] of shards) {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), crystalMat);
    crystal.scale.set(0.85, h * 1.45, 0.85);
    crystal.position.set(cx, cy, cz);
    crystal.rotation.z = rz;
    body.add(crystal);
  }

  // Levitating stone rune fists!
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.name = s < 0 ? 'arm_l' : 'arm_r';
    arm.position.set(s * 1.9, 1.88, 0.32);
    const boulder = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), stoneMat);
    arm.add(boulder);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 8, 20), runeMat);
    ring.rotation.x = Math.PI / 2;
    arm.add(ring);
    body.add(arm);
  }

  return g;
}

/** F6 Raptor: Crimson Razorbeak (curved amber beak, blazing feathered crest, flapping wings!) */
function createRaptorMesh(): THREE.Group {
  const g = new THREE.Group();
  const featherMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.65, flatShading: true });
  const crestMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf97316, emissiveIntensity: 1.6 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });

  const body = new THREE.Group();
  body.name = 'monster_body';
  body.position.y = 0.85;
  g.add(body);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), featherMat);
  torso.scale.set(0.85, 0.9, 1.35);
  body.add(torso);

  // Head + sharp curved beak
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), featherMat);
  head.position.set(0, 0.48, 0.58);
  body.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.58, 6), beakMat);
  beak.rotation.x = Math.PI / 2 + 0.2;
  beak.position.set(0, 0.42, 0.98);
  body.add(beak);

  // Layered tail fan + talon legs
  for (let i = -1; i <= 1; i++) {
    const tailF = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.75, 5), i === 0 ? crestMat : featherMat);
    tailF.position.set(i * 0.16, 0.12, -0.95);
    tailF.rotation.x = -1.25;
    tailF.rotation.z = i * 0.25;
    body.add(tailF);
  }
  for (const lx of [-0.22, 0.22]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.65, 6), beakMat);
    leg.position.set(lx, -0.52, 0.05);
    body.add(leg);
  }

  // Swept-back fiery feather crest
  for (let i = 0; i < 3; i++) {
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 4), crestMat);
    plume.position.set(0, 0.78 - i * 0.08, 0.35 - i * 0.16);
    plume.rotation.x = -0.85;
    body.add(plume);
  }

  // Articulated flapping wings
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.55), featherMat);
    wing.name = s < 0 ? 'wing_l' : 'wing_r';
    wing.position.set(s * 0.68, 0.18, 0);
    body.add(wing);
  }

  return g;
}

/** Murk Wolf: Gloom Murkwolf (sleek indigo wolf, glowing cyan eyes, jagged mane, twin spirit tails!) */
function createMurkwolfMesh(): THREE.Group {
  const g = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.75, flatShading: true });
  const maneMat = new THREE.MeshStandardMaterial({ color: 0x6366f1, emissive: 0x4338ca, emissiveIntensity: 0.85 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x7ce8ff, emissive: 0x22d3ee, emissiveIntensity: 2.8 });

  const body = new THREE.Group();
  body.name = 'monster_body';
  body.position.y = 0.72;
  g.add(body);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.72, 6, 10), furMat);
  torso.rotation.x = Math.PI / 2;
  body.add(torso);

  // Glowing dorsal wolf mane & 4 running paws
  for (let i = 0; i < 3; i++) {
    const mane = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 5), maneMat);
    mane.position.set(0, 0.42, 0.35 - i * 0.35);
    mane.rotation.x = -0.45;
    body.add(mane);
  }
  for (const [lx, lz] of [[-0.28, 0.42], [0.28, 0.42], [-0.28, -0.42], [0.28, -0.42]]) {
    const paw = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.62, 6), furMat);
    paw.position.set(lx, -0.42, lz);
    body.add(paw);
  }

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.75, 5), furMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.18, 0.95);
  body.add(snout);

  // Pointed ears & glowing eyes
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 4), maneMat);
    ear.position.set(s * 0.24, 0.52, 0.52);
    body.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), eyeMat);
    eye.position.set(s * 0.18, 0.28, 0.86);
    body.add(eye);

    // Twin spirit tails!
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.85, 5), maneMat);
    tail.name = s < 0 ? 'tail_l' : 'tail_r';
    tail.position.set(s * 0.22, 0.25, -0.95);
    tail.rotation.x = -1.1;
    tail.rotation.z = s * 0.35;
    body.add(tail);
  }

  return g;
}

// ===================== SCULPTED 3D MOBA STRUCTURES & BOSSES =====================

function createTurretMesh(): THREE.Group {
  const g = new THREE.Group();
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xf5d0fe,
    emissive: 0xd946ef,
    emissiveIntensity: 3.0,
    roughness: 0.1,
    metalness: 0.4
  });
  const runeRingMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 2.0,
    metalness: 0.7
  });

  const glb = assets3d.getStaticProp('ArcaneTurret');
  if (glb) {
    glb.scale.setScalar(1.75);
    glb.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mat = ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).clone();
        mat.color.lerp(new THREE.Color(0x3b1224), 0.62);
        mat.metalness = 0.58;
        mat.roughness = 0.34;
        mat.emissive = new THREE.Color(0x881337);
        mat.emissiveIntensity = 0.32;
        (o as THREE.Mesh).material = mat;
      }
    });
    g.add(glb);
  } else {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75, metalness: 0.25 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x9f1239, emissive: 0x4c0519, emissiveIntensity: 0.5, metalness: 0.45 });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.8, 0.8, 8), stoneMat);
    plinth.position.y = 0.4;
    g.add(plinth);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, 3.0, 8), stoneMat);
    shaft.position.y = 2.2;
    g.add(shaft);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.0, 0.65, 8), trimMat);
    crown.position.y = 3.8;
    g.add(crown);
  }

  // Floating spinning energy crystal + twin containment gyro rings!
  const crystalGroup = new THREE.Group();
  crystalGroup.name = 'turret_crystal';
  crystalGroup.position.y = 5.1;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.76, 0), crystalMat);
  crystalGroup.add(crystal);
  const gyro1 = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.06, 8, 28), runeRingMat);
  gyro1.rotation.x = Math.PI / 3;
  const gyro2 = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.05, 8, 24), crystalMat);
  gyro2.rotation.y = Math.PI / 3;
  crystalGroup.add(gyro1, gyro2);
  g.add(crystalGroup);

  return g;
}

function createDrakeMesh(): THREE.Group {
  const g = new THREE.Group();
  const scaleMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.45, metalness: 0.2 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf97316, emissiveIntensity: 2.2 });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    emissive: 0x9a3412,
    emissiveIntensity: 0.65,
    side: THREE.DoubleSide
  });

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'drake_body';
  bodyGroup.position.y = 2.3;
  g.add(bodyGroup);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), scaleMat);
  torso.scale.set(0.9, 0.78, 1.48);
  bodyGroup.add(torso);

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), bellyMat);
  core.position.set(0, -0.35, 0.38);
  bodyGroup.add(core);

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.55, 8), scaleMat);
  head.rotation.x = Math.PI / 2;
  head.position.set(0, 0.35, 1.95);
  bodyGroup.add(head);

  // Glowing molten dorsal spine ridge & fangs!
  for (let i = 0; i < 5; i++) {
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 5), bellyMat);
    spine.position.set(0, 0.78 - i * 0.08, 0.95 - i * 0.55);
    spine.rotation.x = -0.35;
    bodyGroup.add(spine);
  }

  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.85, 5), bellyMat);
    horn.position.set(s * 0.38, 0.78, 1.38);
    horn.rotation.x = -0.6;
    horn.rotation.z = -s * 0.35;
    bodyGroup.add(horn);

    const wingPivot = new THREE.Group();
    wingPivot.name = s < 0 ? 'wing_l' : 'wing_r';
    wingPivot.position.set(s * 0.85, 0.35, 0.15);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(s * 3.1, 0.9);
    wingShape.lineTo(s * 2.4, -1.25);
    wingShape.lineTo(s * 1.1, -0.55);
    wingShape.lineTo(0, -0.95);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.08, bevelEnabled: false });
    const wingMesh = new THREE.Mesh(wingGeo, wingMat);
    wingMesh.rotation.x = Math.PI / 2;
    wingPivot.add(wingMesh);
    bodyGroup.add(wingPivot);
  }

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 6), scaleMat);
  tail.rotation.x = -Math.PI / 2.2;
  tail.position.set(0, -0.1, -2.05);
  bodyGroup.add(tail);

  return g;
}

function createVoidBossMesh(): THREE.Group {
  const g = new THREE.Group();
  const chitinBump = assets3d.getSurfaceBump('chitin');
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x3b0764,
    bumpMap: chitinBump,
    bumpScale: 0.22,
    roughness: 0.34,
    metalness: 0.58
  });
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: 0x9333ea,
    emissiveIntensity: 1.9,
    roughness: 0.2,
    metalness: 0.35
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf0abfc, emissiveIntensity: 3.8 });

  const neckGroup = new THREE.Group();
  neckGroup.name = 'boss_neck';
  g.add(neckGroup);

  // Curved organic S-spine body + 7 overlapping armored void carapace plates + glowing dorsal spines!
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.2, 0),
    new THREE.Vector3(0, 1.8, -0.55),
    new THREE.Vector3(0, 3.6, -0.25),
    new THREE.Vector3(0, 5.4, 0.45)
  ]);
  const bodyTube = new THREE.Mesh(new THREE.TubeGeometry(spineCurve, 22, 1.22, 14, false), armorMat);
  neckGroup.add(bodyTube);

  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    const pt = spineCurve.getPoint(u);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.36 - u * 0.24, 0.16, 8, 20), i % 2 === 0 ? armorMat : ridgeMat);
    ring.position.copy(pt);
    ring.rotation.x = Math.PI / 2 - 0.12;
    neckGroup.add(ring);

    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.15, 5), ridgeMat);
    spine.position.set(pt.x, pt.y + 0.1, pt.z - 1.32);
    spine.rotation.x = -0.95;
    neckGroup.add(spine);
  }

  // Floating rotating Void Crown Halo behind the Leviathan's head!
  const voidHalo = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.08, 8, 40), ridgeMat);
  voidHalo.name = 'boss_halo';
  voidHalo.position.set(0, 5.7, -0.8);
  neckGroup.add(voidHalo);

  const head = new THREE.Group();
  head.name = 'boss_head';
  head.position.set(0, 5.55, 0.52);
  neckGroup.add(head);

  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(1.42, 1), armorMat);
  skull.scale.set(1.04, 0.86, 1.42);
  head.add(skull);

  // Gaping mandible jaws + curved fangs
  const jaw = new THREE.Mesh(new THREE.ConeGeometry(1.02, 1.72, 6), ridgeMat);
  jaw.rotation.x = Math.PI / 2;
  jaw.position.set(0, -0.38, 1.32);
  head.add(jaw);

  for (const s of [-1, 1]) {
    const fangCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.72, -0.25, 1.15),
      new THREE.Vector3(s * 1.1, -0.45, 1.72),
      new THREE.Vector3(s * 0.65, -0.62, 2.25)
    ]);
    head.add(new THREE.Mesh(new THREE.TubeGeometry(fangCurve, 8, 0.14, 6, false), ridgeMat));
  }

  // Sweeping curved crown horns (TubeGeometry!)
  for (const [sx, spread, height] of [
    [-1, 1.15, 2.1],
    [1, 1.15, 2.1],
    [-1, 0.58, 2.35],
    [1, 0.58, 2.35]
  ]) {
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * spread * 0.65, 0.82, -0.2),
      new THREE.Vector3(sx * spread * 1.25, height * 0.72, -0.65),
      new THREE.Vector3(sx * spread * 1.05, height, -1.15)
    ]);
    head.add(new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 10, 0.17, 7, false), armorMat));
  }

  const eyeCoords = [
    [0, 0.48, 1.62, 0.27],
    [-0.54, 0.22, 1.48, 0.22],
    [0.54, 0.22, 1.48, 0.22],
    [-0.88, 0.48, 1.18, 0.16],
    [0.88, 0.48, 1.18, 0.16],
    [-0.42, 0.74, 1.32, 0.15],
    [0.42, 0.74, 1.32, 0.15]
  ];
  for (const [ex, ey, ez, er] of eyeCoords) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(er, 10, 10), eyeMat);
    eye.position.set(ex, ey, ez);
    head.add(eye);
  }

  // 6 writhing curved organic Void Tentacles (TubeGeometry + glowing barbed tips!)
  for (let t = 0; t < 6; t++) {
    const a = (t * Math.PI * 2) / 6 + 0.35;
    const tent = new THREE.Group();
    tent.name = `boss_tentacle_${t}`;
    tent.position.set(Math.cos(a) * 2.65, 0, Math.sin(a) * 2.65);
    tent.rotation.y = -a;

    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.35, 1.2, 0.15),
      new THREE.Vector3(0.85, 2.35, -0.18),
      new THREE.Vector3(0.55, 3.45, 0.1)
    ]);
    const tMesh = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 14, 0.26, 8, false), armorMat);
    tent.add(tMesh);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.82, 5), ridgeMat);
    tip.position.set(0.55, 3.65, 0.1);
    tent.add(tip);
    g.add(tent);
  }

  return g;
}

function createSiegeCartMesh(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c2c16, roughness: 0.85 });
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.55 });

  const glb = assets3d.getStaticProp('SiegeCannon');
  if (glb) {
    glb.scale.setScalar(0.65);
    glb.position.set(0, 0.45, 0);
    glb.rotation.y = -Math.PI / 2;
    glb.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mat = ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).clone();
        mat.metalness = 0.68;
        mat.roughness = 0.32;
        (o as THREE.Mesh).material = mat;
      }
    });
    g.add(glb);
  } else {
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.3 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 1.5), woodMat);
    chassis.position.y = 0.55;
    g.add(chassis);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.65, 10), ironMat);
    barrel.rotation.x = Math.PI / 2 - 0.15;
    barrel.position.set(0, 1.05, 0.35);
    g.add(barrel);
  }

  const muzzleGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 2.8 })
  );
  muzzleGlow.position.set(0, 1.28, 1.12);
  g.add(muzzleGlow);

  for (const wx of [-0.78, 0.78]) {
    for (const wz of [-0.52, 0.52]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 12), woodMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.38, wz);
      g.add(wheel);
    }
  }

  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.62), bannerMat);
  flag.position.set(-0.62, 1.65, -0.58);
  g.add(flag);

  return g;
}

function createKrugMesh(small: boolean): THREE.Group {
  const g = new THREE.Group();
  const s = small ? 0.58 : 1.08;
  const graniteBump = assets3d.getSurfaceBump('granite');
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x57534e,
    bumpMap: graniteBump,
    bumpScale: 0.25,
    roughness: 0.88,
    metalness: 0.12
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0x44403c,
    bumpMap: graniteBump,
    bumpScale: 0.2,
    roughness: 0.82
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 2.8 });

  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95 * s, 1), rockMat);
  shell.scale.set(1.15, 0.86, 1.28);
  shell.position.y = 0.88 * s;
  g.add(shell);

  // Glowing volcanic fissure core between stone carapace plates
  const coreSeam = new THREE.Mesh(new THREE.TorusGeometry(0.88 * s, 0.06 * s, 6, 16), eyeMat);
  coreSeam.rotation.x = Math.PI / 2;
  coreSeam.position.y = 0.82 * s;
  g.add(coreSeam);

  for (let i = -1; i <= 1; i++) {
    const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.26 * s, 0.68 * s, 5), plateMat);
    ridge.position.set(0, 1.58 * s, i * 0.42 * s);
    g.add(ridge);
  }
  for (const side of [-1, 1]) {
    const fist = new THREE.Mesh(new THREE.IcosahedronGeometry(0.44 * s, 1), plateMat);
    fist.position.set(side * 1.06 * s, 0.52 * s, 0.46 * s);
    g.add(fist);
  }

  for (const ex of [-0.3 * s, 0.3 * s]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14 * s, 8, 8), eyeMat);
    eye.position.set(ex, 0.88 * s, 1.04 * s);
    g.add(eye);
  }
  return g;
}

/** Stylized LoL Summoner's Rift tall-grass brush: layered dark-to-emerald curved grass blades + foliage mound! */
export function createBushMesh(radiusWorld: number): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x0f3f24, roughness: 0.9, flatShading: true });
  const midBladeMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    emissive: 0x052e16,
    emissiveIntensity: 0.25,
    roughness: 0.78,
    flatShading: true
  });
  const tipBladeMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x14532d,
    emissiveIntensity: 0.35,
    roughness: 0.72,
    flatShading: true
  });

  // Grounded moss cushion mound
  const mound = new THREE.Mesh(new THREE.SphereGeometry(radiusWorld * 0.78, 10, 6), baseMat);
  mound.scale.set(1.08, 0.36, 1.08);
  mound.position.y = radiusWorld * 0.14;
  mound.receiveShadow = true;
  g.add(mound);

  // 22 tapered curved tall-grass blades fanning outward like iconic MOBA stealth brush!
  const bladeCount = 22;
  for (let i = 0; i < bladeCount; i++) {
    const ring = i < 8 ? 0.24 : i < 16 ? 0.56 : 0.78;
    const angle = (i * 2.39996) % (Math.PI * 2);
    const dist = radiusWorld * ring;
    const h = radiusWorld * (ring < 0.3 ? 1.18 : ring < 0.65 ? 0.98 : 0.76) * (0.88 + (i % 3) * 0.12);
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(radiusWorld * 0.19, h, 4),
      i % 3 === 0 ? tipBladeMat : i % 2 === 0 ? midBladeMat : baseMat
    );
    blade.position.set(Math.cos(angle) * dist, h * 0.44, Math.sin(angle) * dist);
    // Fan outward gracefully from center
    const lean = ring * 0.55;
    blade.rotation.z = -Math.cos(angle) * lean;
    blade.rotation.x = Math.sin(angle) * lean;
    blade.rotation.y = angle;
    blade.castShadow = true;
    blade.receiveShadow = true;
    g.add(blade);
  }
  return g;
}

/** Atmospheric dark-fantasy Summoner's Rift pine/oak tree framing the outer stone walls (PBR bark + deep emerald canopy!). */
export function createRiftTreeMesh(scale = 1.0, roomTintHex = 0x14532d): THREE.Group {
  const g = new THREE.Group();
  const barkBump = assets3d.getSurfaceBump('bark');
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x2b1d16,
    bumpMap: barkBump,
    bumpScale: 0.22,
    roughness: 0.92
  });
  const baseFoliage = new THREE.Color(0x0f3b26).lerp(new THREE.Color(roomTintHex), 0.35);
  const topFoliage = baseFoliage.clone().offsetHSL(0.02, 0.08, 0.08);

  const leafDark = new THREE.MeshStandardMaterial({ color: baseFoliage, roughness: 0.86, flatShading: true });
  const leafMid = new THREE.MeshStandardMaterial({ color: topFoliage, roughness: 0.8, flatShading: true });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 3.2, 8), trunkMat);
  trunk.position.y = 1.6;
  trunk.castShadow = true;
  g.add(trunk);

  // 4 tiered lush dark-emerald pine/cypress tiers
  const tiers: Array<[number, number, number]> = [
    [2.6, 2.25, 2.4],
    [4.1, 1.85, 2.2],
    [5.4, 1.38, 2.0],
    [6.5, 0.88, 1.65]
  ];
  for (let i = 0; i < tiers.length; i++) {
    const [y, r, h] = tiers[i];
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), i % 2 === 0 ? leafDark : leafMid);
    cone.position.y = y;
    cone.rotation.y = i * 0.65;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);
  }

  g.scale.setScalar(scale);
  return g;
}
