import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { DOOR_HALF, FOUNTAIN, H, INNER, SHOPKEEPER, W } from './constants';
import { ROOM_INFO } from './data/rooms';
import type { EnemyEntity, GameEngine } from './engine';
import { DIR_VEC } from './mapgen';
import {
  AnimatedRig,
  assets3d,
  buildEnemyVisual,
  buildHeroRig,
  buildShopkeeperRig,
  createBushMesh,
  createRiftTreeMesh,
  type CustomEnemyType
} from './models3d';
import type { Dir, HeroId, Room } from './types';

const SCALE = 0.04; // 960x600 -> 38.4m x 24.0m
const ARENA_W = W * SCALE;
const ARENA_H = H * SCALE;

function toX(x: number): number {
  return (x - W / 2) * SCALE;
}
function toZ(y: number): number {
  return (y - H / 2) * SCALE;
}

interface EnemyVisualEntry {
  rig: AnimatedRig;
  kind: EnemyEntity['kind'];
  customType?: CustomEnemyType;
}

interface GateEntry {
  dir: Dir;
  barsGroup: THREE.Group;
  portalGlow: THREE.Mesh;
}

const MAX_PARTICLES = 450;
const AMBIENT_MOTES = 70;

export class Renderer3D {
  private webgl: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private envRT: THREE.WebGLRenderTarget | null = null;

  // Lighting
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private roomAccentLight: THREE.PointLight;
  private playerLight: THREE.PointLight;
  private torchLights: THREE.PointLight[] = [];
  private torchHalos: THREE.Sprite[] = [];

  // Floating 3D ambient atmosphere motes (fireflies / embers / arcane dust / void spores)
  private ambientMesh: THREE.InstancedMesh;
  private ambientSeeds: Array<{ x: number; y: number; z: number; sp: number; ph: number; sc: number }> = [];

  // Scene groups
  private roomGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private vfxGroup = new THREE.Group();

  // Tracked state
  private builtRoomId = -1;
  private builtAssetsReady = false;
  private gates: GateEntry[] = [];
  private bushGroups: Array<{ group: THREE.Group; x: number; y: number; r: number }> = [];
  private fountainCircle: THREE.Mesh | null = null;
  private roomMagicCircle: THREE.Mesh | null = null;
  private shopkeeperRig: AnimatedRig | null = null;

  // Player visuals
  private heroRig: AnimatedRig | null = null;
  private currentHeroId: HeroId | null = null;
  private heroRigHasModel = false;
  private heroYaw = 0;
  private rangeRing: THREE.Mesh;
  private targetLockRing: THREE.Mesh;
  private redBuffRing: THREE.Mesh;
  private blueBuffRing: THREE.Mesh;
  private soulBuffRing: THREE.Mesh;
  private crescentDome: THREE.Mesh;
  private sunfireRing: THREE.Mesh;
  private exorcismMesh: THREE.Mesh;
  private recallPillar: THREE.Mesh;
  private recallCircle: THREE.Mesh;
  private poisonAuraGroup: THREE.Group;
  private orbitWisps: THREE.Mesh[] = [];

  // Dynamic entities
  private enemyMap = new Map<number, EnemyVisualEntry>();
  private projMeshes = new Map<number, THREE.Group>();
  private coinMeshes = new Map<number, THREE.Mesh>();
  private zoneMeshes = new Map<number, THREE.Group>();
  private trapMeshes = new Map<number, THREE.Group>();

  // Boss & Turret beams
  private turretRangeRing: THREE.Mesh;
  private turretBeam: THREE.Mesh;
  private bossBeamOuter: THREE.Mesh;
  private bossBeamCore: THREE.Mesh;

  // Transient frame VFX pools (rebuilt cheaply each frame)
  private slashGroup = new THREE.Group();
  private whipGroup = new THREE.Group();
  private ringGroup = new THREE.Group();
  private particleMesh: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();

  // Shared geometries & materials
  private coinGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.1, 12);
  private poolPlaneGeo = new THREE.PlaneGeometry(1, 1, 14, 14);
  private bubbleGeo = new THREE.SphereGeometry(0.22, 12, 10);
  private rippleGeo = new THREE.RingGeometry(0.14, 0.22, 18);
  private moteGeo = new THREE.OctahedronGeometry(0.09, 0);
  private coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 1.5,
    metalness: 0.85,
    roughness: 0.2
  });

  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.webgl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.webgl.setSize(W, H, false);
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = THREE.PCFSoftShadowMap;
    this.webgl.toneMapping = THREE.ACESFilmicToneMapping;
    this.webgl.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060b14);
    this.scene.fog = new THREE.FogExp2(0x060b14, 0.011);

    this.camera = new THREE.PerspectiveCamera(42, W / H, 0.5, 160);
    this.camera.position.set(0, 27.5, 25.5);
    this.camera.lookAt(0, 0, 1.2);

    // UnrealBloom post-processing for blazing MOBA spell glow!
    this.composer = new EffectComposer(this.webgl);
    this.composer.setSize(W, H);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), 0.52, 0.44, 0.74);
    this.composer.addPass(this.bloomPass);

    // Procedural HDR Rift Studio Environment Map (PMREM IBL -> metallic armor, weapons & crystals gleam!)
    this.buildRiftEnvironmentMap();

    // Cinematic 3-Point Rift Lighting Rig (Key sun + Hemisphere sky/ground + Cool Rim Backlight!)
    this.hemiLight = new THREE.HemisphereLight(0xbfe3ff, 0x1e2c3d, 1.15);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.dirLight.position.set(14, 28, 16);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 4;
    this.dirLight.shadow.camera.far = 75;
    const d = 24;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0006;
    this.scene.add(this.dirLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 1.25);
    this.rimLight.position.set(-16, 17, -20);
    this.scene.add(this.rimLight);

    this.roomAccentLight = new THREE.PointLight(0x00aeef, 2.8, 34);
    this.roomAccentLight.position.set(0, 6.5, 0);
    this.scene.add(this.roomAccentLight);

    this.playerLight = new THREE.PointLight(0x7ce8ff, 3.2, 16);
    this.scene.add(this.playerLight);

    // 70 Floating 3D Ambient Atmosphere Motes (fireflies, volcanic cinders, arcane sparkles, void spores)
    this.ambientMesh = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false
      }),
      AMBIENT_MOTES
    );
    this.ambientMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < AMBIENT_MOTES; i++) {
      this.ambientSeeds.push({
        x: ((i * 73.13) % ARENA_W) - ARENA_W / 2,
        y: 0.6 + ((i * 19.7) % 6.2),
        z: ((i * 47.29) % ARENA_H) - ARENA_H / 2,
        sp: 0.45 + (i % 7) * 0.14,
        ph: i * 1.17,
        sc: 0.55 + (i % 5) * 0.22
      });
    }
    this.scene.add(this.ambientMesh);

    this.scene.add(this.roomGroup);
    this.scene.add(this.entityGroup);
    this.scene.add(this.vfxGroup);
    this.vfxGroup.add(this.slashGroup, this.whipGroup, this.ringGroup);

    // Persistent Player Aura & Skill Meshes
    this.rangeRing = makeFlatRing(1, 0xc8aa6e, 0.16);
    this.targetLockRing = makeFlatRing(1.0, 0x7ce8ff, 0.9);
    this.targetLockRing.visible = false;
    this.redBuffRing = makeFlatRing(1.25, 0xef4444, 0.85);
    this.blueBuffRing = makeFlatRing(1.48, 0x38bdf8, 0.85);
    this.soulBuffRing = makeFlatRing(1.72, 0xf97316, 0.9);
    this.sunfireRing = makeFlatRing(135 * SCALE, 0xf97316, 0.45);
    this.vfxGroup.add(this.rangeRing, this.targetLockRing, this.redBuffRing, this.blueBuffRing, this.soulBuffRing, this.sunfireRing);

    this.crescentDome = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.08, 10, 36),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false
      })
    );
    this.crescentDome.rotation.x = Math.PI / 2;
    this.crescentDome.visible = false;
    this.vfxGroup.add(this.crescentDome);

    this.exorcismMesh = this.makeMagicDecal('circle_exorcism', 190 * SCALE * 2.15, 0xff9a4d);
    this.exorcismMesh.visible = false;
    this.vfxGroup.add(this.exorcismMesh);

    this.recallPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 16, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.recallPillar.visible = false;
    this.recallCircle = this.makeMagicDecal('circle_fountain', 3.4, 0x7ce8ff);
    this.recallCircle.visible = false;
    this.vfxGroup.add(this.recallPillar, this.recallCircle);

    // Rising toxic fume wisps around hero when poisoned/slowed by ground hazards
    this.poisonAuraGroup = new THREE.Group();
    this.poisonAuraGroup.visible = false;
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: assets3d.getFumeTexture(),
          color: i % 2 === 0 ? 0x84cc16 : 0x22c55e,
          transparent: true,
          opacity: 0.48,
          depthWrite: false
        })
      );
      sp.name = `pfume_${i}`;
      this.poisonAuraGroup.add(sp);
    }
    this.vfxGroup.add(this.poisonAuraGroup);

    for (let i = 0; i < 2; i++) {
      const wisp = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x7ce8ff })
      );
      wisp.visible = false;
      this.orbitWisps.push(wisp);
      this.vfxGroup.add(wisp);
    }

    // Turret aggro ring + lock-on laser
    this.turretRangeRing = makeFlatRing(285 * SCALE, 0xf43f5e, 0.55);
    this.turretRangeRing.visible = false;
    this.turretBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 1, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3b7a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
    );
    this.turretBeam.visible = false;
    this.vfxGroup.add(this.turretRangeRing, this.turretBeam);

    // Boss Phase II Void Gaze Sweeping Laser
    this.bossBeamOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 28, 12),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.bossBeamCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 28, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    this.bossBeamOuter.visible = false;
    this.bossBeamCore.visible = false;
    this.vfxGroup.add(this.bossBeamOuter, this.bossBeamCore);

    // Pooled InstancedMesh for glowing 3D particles (up to 450 simultaneous sparks!)
    this.particleMesh = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
      MAX_PARTICLES
    );
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.count = 0;
    this.vfxGroup.add(this.particleMesh);
  }

  /** Synthesizes a procedural HDR studio reflection environment via PMREMGenerator for rich PBR metallic reflections! */
  private buildRiftEnvironmentMap(): void {
    const pmrem = new THREE.PMREMGenerator(this.webgl);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0c1a2e);

    const panels: Array<{ pos: [number, number, number]; scale: [number, number, number]; color: number }> = [
      { pos: [0, 12, 0], scale: [18, 1, 18], color: 0x9be7ff }, // Cool azure sky bounce
      { pos: [14, 6, 10], scale: [6, 8, 6], color: 0xffd79b }, // Warm sunlit key highlight
      { pos: [-14, 5, -10], scale: [8, 8, 8], color: 0x38bdf8 }, // Hextech cyan rim panel
      { pos: [0, -8, 0], scale: [20, 1, 20], color: 0x1e293b }, // Ground stone bounce
      { pos: [-12, 4, 12], scale: [5, 5, 5], color: 0xff8c42 }, // Torchlight amber reflection
      { pos: [12, 7, -12], scale: [6, 6, 6], color: 0xa855f7 } // Arcane violet fill
    ];
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    for (const p of panels) {
      const m = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ color: p.color }));
      m.position.set(...p.pos);
      m.scale.set(...p.scale);
      envScene.add(m);
    }
    this.envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.88;
    boxGeo.dispose();
    pmrem.dispose();
  }

  private makeMagicDecal(texKey: 'circle_fountain' | 'circle_exorcism', diameter: number, tintHex: number): THREE.Mesh {
    const tex = assets3d.textures.get(texKey);
    const mat = new THREE.MeshBasicMaterial({
      map: tex ?? null,
      color: tintHex,
      transparent: true,
      opacity: tex ? 0.95 : 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(diameter, diameter), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.06;
    return m;
  }

  private rebuildRoom(engine: GameEngine): void {
    // Clear previous room meshes & torch lights
    while (this.roomGroup.children.length > 0) {
      this.roomGroup.remove(this.roomGroup.children[0]);
    }
    for (const tl of this.torchLights) this.scene.remove(tl);
    this.torchLights = [];
    this.torchHalos = [];
    this.gates = [];
    this.bushGroups = [];
    this.fountainCircle = null;
    this.roomMagicCircle = null;
    this.shopkeeperRig = null;

    const room = engine.currentRoom;
    this.builtRoomId = room.id;
    this.builtAssetsReady = assets3d.loaded;

    // 1. PBR Normal-Mapped & Roughness-Mapped Rift Arena Floor (stone bricks catch real specular torchlight!)
    const floorTex = assets3d.textures.get('floor_rift');
    const roomFloorTint: Record<Room['type'], number> = {
      start: 0xb8f2ff,
      lane: 0xdedbd7,
      jungle_red: 0xfcb4b4,
      jungle_blue: 0xa8d1ff,
      krugs: 0xd6dbe3,
      turret: 0xfdb4c0,
      drake: 0xfec78c,
      boss: 0xdfc4ff
    };
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex ?? null,
      normalMap: assets3d.floorNormalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: assets3d.floorRoughnessMap,
      color: floorTex ? roomFloorTint[room.type] : 0x1b2b34,
      roughness: 0.82,
      metalness: 0.12
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_W + 4, ARENA_H + 4), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.roomGroup.add(floor);

    // Room-specific cinematic 3-point lighting, fog & floating atmosphere mote palette!
    const roomMood: Record<
      Room['type'],
      { accent: number; rim: number; fog: number; mote: number; key: number; accentInt: number }
    > = {
      start: { accent: 0x00aeef, rim: 0x7ce8ff, fog: 0x071322, mote: 0x7ce8ff, key: 0xfff5e0, accentInt: 2.8 },
      lane: { accent: 0xfbbf24, rim: 0x60a5fa, fog: 0x08101c, mote: 0xfde68a, key: 0xfff1d6, accentInt: 2.3 },
      jungle_red: { accent: 0xef4444, rim: 0xf97316, fog: 0x14090a, mote: 0xfb923c, key: 0xffdec2, accentInt: 3.1 },
      jungle_blue: { accent: 0x38bdf8, rim: 0x60a5fa, fog: 0x061024, mote: 0x7dd3fc, key: 0xdbeafe, accentInt: 3.1 },
      krugs: { accent: 0xd97706, rim: 0x94a3b8, fog: 0x0b0f17, mote: 0xfcd34d, key: 0xfef3c7, accentInt: 2.4 },
      turret: { accent: 0xe11d48, rim: 0xf43f5e, fog: 0x120810, mote: 0xfda4af, key: 0xffe4e6, accentInt: 3.2 },
      drake: { accent: 0xf97316, rim: 0xfacc15, fog: 0x170b06, mote: 0xfb923c, key: 0xffd8b0, accentInt: 4.2 },
      boss: { accent: 0xa855f7, rim: 0xe879f9, fog: 0x0e0618, mote: 0xd8b4fe, key: 0xe9d5ff, accentInt: 4.5 }
    };
    const mood = roomMood[room.type];
    this.roomAccentLight.color.setHex(mood.accent);
    this.roomAccentLight.intensity = mood.accentInt;
    this.rimLight.color.setHex(mood.rim);
    this.dirLight.color.setHex(mood.key);
    this.scene.background = new THREE.Color(mood.fog);
    (this.scene.fog as THREE.FogExp2).color.setHex(mood.fog);
    (this.ambientMesh.material as THREE.MeshBasicMaterial).color.setHex(mood.mote);

    // 2. Perimeter 3D KayKit Stone Walls, Doorways, Pillars & Flickering Torches!
    this.buildDungeonPerimeter(room, engine);

    // 3. Room Centerpiece Decals & Props
    if (room.type === 'start') {
      this.fountainCircle = this.makeMagicDecal('circle_fountain', FOUNTAIN.r * SCALE * 2.35, 0x7ce8ff);
      this.fountainCircle.position.set(toX(FOUNTAIN.x), 0.05, toZ(FOUNTAIN.y));
      this.roomGroup.add(this.fountainCircle);

      // Animated 3D Shopkeeper + Gold Chest!
      this.shopkeeperRig = buildShopkeeperRig();
      this.shopkeeperRig.root.position.set(toX(SHOPKEEPER.x), 0, toZ(SHOPKEEPER.y));
      this.shopkeeperRig.root.rotation.y = 0.55;
      this.roomGroup.add(this.shopkeeperRig.root);

      const chest = assets3d.getStaticProp('chest_gold');
      if (chest) {
        chest.scale.setScalar(0.95);
        chest.position.set(toX(SHOPKEEPER.x) - 1.9, 0, toZ(SHOPKEEPER.y) + 0.4);
        chest.rotation.y = 0.7;
        this.roomGroup.add(chest);
      }
    } else if (room.type === 'drake') {
      this.roomMagicCircle = this.makeMagicDecal('circle_exorcism', 14.5, 0xf97316);
      this.roomMagicCircle.position.set(0, 0.05, -1.0);
      this.roomGroup.add(this.roomMagicCircle);
    } else if (room.type === 'boss') {
      this.roomMagicCircle = this.makeMagicDecal('circle_fountain', 17.5, 0xc084fc);
      this.roomMagicCircle.position.set(0, 0.05, -1.2);
      this.roomGroup.add(this.roomMagicCircle);
    }

    // 4. 3D Rocks (KayKit rubble_large) & Lush 3D LoL Bushes!
    for (const o of room.obstacles) {
      const wx = toX(o.x);
      const wz = toZ(o.y);
      const wr = o.r * SCALE;
      if (o.kind === 'rock') {
        const rubble = assets3d.getStaticProp('rubble_large');
        if (rubble) {
          rubble.scale.setScalar(wr * 0.36);
          rubble.position.set(wx, 0, wz);
          rubble.rotation.y = o.variant * 2.1;
          this.roomGroup.add(rubble);
        } else {
          const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(wr, 0),
            new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9, flatShading: true })
          );
          rock.position.set(wx, wr * 0.65, wz);
          rock.castShadow = true;
          rock.receiveShadow = true;
          this.roomGroup.add(rock);
        }
      } else {
        const bush = createBushMesh(wr);
        bush.position.set(wx, 0, wz);
        this.roomGroup.add(bush);
        this.bushGroups.push({ group: bush, x: o.x, y: o.y, r: o.r });
      }
    }
  }

  private buildDungeonPerimeter(room: Room, engine: GameEngine): void {
    const halfW = (INNER.right - INNER.left) * SCALE * 0.5 + 0.55;
    const halfH = (INNER.bottom - INNER.top) * SCALE * 0.5 + 0.55;
    const segLen = 4.0;

    const placeWallSegment = (x: number, z: number, rotY: number, isDoor: boolean, dir?: Dir) => {
      if (isDoor && dir) {
        const door = assets3d.getStaticProp('wall_doorway');
        if (door) {
          door.position.set(x, 0, z);
          door.rotation.y = rotY;
          door.scale.set(1.1, 1.05, 1.1);
          this.roomGroup.add(door);
        }
        // Sliding glowing energy gate bars + neighbor portal glow
        const barsGroup = new THREE.Group();
        barsGroup.position.set(x, 0, z);
        barsGroup.rotation.y = rotY;
        const barMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, toneMapped: false });
        for (let i = -2; i <= 2; i++) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6), barMat);
          bar.position.set(i * 0.62, 1.4, 0);
          barsGroup.add(bar);
        }
        this.roomGroup.add(barsGroup);

        const [dx, dy] = DIR_VEC[dir];
        const nb = engine.rooms.find((r) => r.gx === room.gx + dx && r.gy === room.gy + dy);
        const portalColor = nb?.type === 'boss' ? 0xc084fc : nb?.type === 'drake' ? 0xf97316 : nb?.cleared ? 0x4ade80 : 0x00aeef;
        const portalGlow = new THREE.Mesh(
          new THREE.PlaneGeometry(DOOR_HALF * SCALE * 1.9, 1.8),
          new THREE.MeshBasicMaterial({
            color: portalColor,
            transparent: true,
            opacity: 0.48,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false
          })
        );
        portalGlow.rotation.x = -Math.PI / 2;
        portalGlow.position.set(
          dir === 'w' ? x + 1.1 : dir === 'e' ? x - 1.1 : x,
          0.08,
          dir === 'n' ? z + 1.1 : dir === 's' ? z - 1.1 : z
        );
        if (dir === 'e' || dir === 'w') portalGlow.rotation.z = Math.PI / 2;
        this.roomGroup.add(portalGlow);

        this.gates.push({ dir, barsGroup, portalGlow });
      } else {
        const w = assets3d.getStaticProp('wall');
        if (w) {
          w.position.set(x, 0, z);
          w.rotation.y = rotY;
          w.scale.set(1.0, 0.9, 1.0);
          this.roomGroup.add(w);
        } else {
          const box = new THREE.Mesh(
            new THREE.BoxGeometry(segLen, 3.2, 0.9),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
          );
          box.position.set(x, 1.6, z);
          box.rotation.y = rotY;
          this.roomGroup.add(box);
        }
      }
    };

    // North & South walls (9 segments across 36m; center segment = door if present)
    for (let i = -4; i <= 4; i++) {
      const x = i * segLen;
      placeWallSegment(x, -halfH, 0, i === 0 && room.doors.n, 'n');
      // Keep south wall slightly lower visually so camera never gets obstructed!
      if (i === 0 && room.doors.s) {
        placeWallSegment(x, halfH, Math.PI, true, 's');
      } else {
        const curb = new THREE.Mesh(
          new THREE.BoxGeometry(segLen, 0.75, 0.85),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
        );
        curb.position.set(x, 0.38, halfH);
        this.roomGroup.add(curb);
      }
    }

    // West & East walls (5 segments across 20m; center segment = door if present)
    for (let j = -2; j <= 2; j++) {
      const z = j * segLen;
      placeWallSegment(-halfW, z, Math.PI / 2, j === 0 && room.doors.w, 'w');
      placeWallSegment(halfW, z, -Math.PI / 2, j === 0 && room.doors.e, 'e');
    }

    // 4 Corner Pillars + Flickering 3D Wall Torches + Cloud9 Blue / Crimson Banners!
    const corners = [
      [-halfW + 0.6, -halfH + 0.6],
      [halfW - 0.6, -halfH + 0.6],
      [-halfW + 0.6, halfH - 0.6],
      [halfW - 0.6, halfH - 0.6]
    ];
    for (const [cx, cz] of corners) {
      const p = assets3d.getStaticProp('pillar');
      if (p) {
        p.position.set(cx, 0, cz);
        p.scale.setScalar(0.9);
        this.roomGroup.add(p);
      }
      const torch = assets3d.getStaticProp('torch_lit');
      if (torch) {
        torch.position.set(cx * 0.92, 2.3, cz * 0.92);
        torch.scale.setScalar(1.3);
        this.roomGroup.add(torch);
      }
      const torchHex = room.type === 'boss' ? 0xc084fc : room.type === 'jungle_blue' ? 0x38bdf8 : 0xff9a3c;
      const tl = new THREE.PointLight(torchHex, 2.8, 17);
      tl.position.set(cx * 0.88, 3.2, cz * 0.88);
      this.scene.add(tl);
      this.torchLights.push(tl);

      // Soft additive volumetric glow halo dancing over each wall torch!
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: assets3d.getGlowHaloTexture(),
          color: torchHex,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      halo.position.set(cx * 0.91, 3.15, cz * 0.91);
      halo.scale.set(2.8, 2.8, 1);
      this.roomGroup.add(halo);
      this.torchHalos.push(halo);
    }

    // Outer Rift Forest Trees framing the stone walls so the arena sits in a living dark-fantasy jungle!
    const treeTint =
      room.type === 'boss'
        ? 0x3b0764
        : room.type === 'drake' || room.type === 'jungle_red'
          ? 0x451a03
          : room.type === 'jungle_blue'
            ? 0x0c4a6e
            : 0x14532d;
    const treeSpots: Array<[number, number, number]> = [
      [-halfW - 2.6, -halfH - 1.4, 0.95],
      [-halfW * 0.55, -halfH - 2.6, 1.15],
      [halfW * 0.55, -halfH - 2.5, 1.05],
      [halfW + 2.6, -halfH - 1.5, 0.92],
      [-halfW - 2.9, -2.5, 0.88],
      [halfW + 2.9, -2.2, 0.92],
      [-halfW - 2.8, 4.2, 0.82],
      [halfW + 2.8, 4.4, 0.85]
    ];
    for (let ti = 0; ti < treeSpots.length; ti++) {
      const [tx, tz, ts] = treeSpots[ti];
      const tree = createRiftTreeMesh(ts, treeTint);
      tree.position.set(tx, -0.2, tz);
      tree.rotation.y = ti * 1.45;
      this.roomGroup.add(tree);
    }

    // Banners on north wall
    const bannerKey = room.type === 'start' || room.type === 'jungle_blue' ? 'banner_blue' : 'banner_red';
    for (const bx of [-8, 8]) {
      const b = assets3d.getStaticProp(bannerKey);
      if (b) {
        b.position.set(bx, 1.5, -halfH + 0.55);
        b.scale.setScalar(1.1);
        this.roomGroup.add(b);
      }
    }
  }

  private ensureHeroRig(heroId: HeroId): void {
    const modelReady = assets3d.models.has(heroId === 'lancer' ? 'Knight' : heroId === 'archer' ? 'Rogue' : 'Rogue_Hooded');
    if (this.heroRig && this.currentHeroId === heroId && this.heroRigHasModel === modelReady) return;
    if (this.heroRig) this.entityGroup.remove(this.heroRig.root);
    this.heroRig = buildHeroRig(heroId);
    this.currentHeroId = heroId;
    this.heroRigHasModel = modelReady;
    this.entityGroup.add(this.heroRig.root);
  }

  render(engine: GameEngine, dt: number, overlayCtx: CanvasRenderingContext2D | null): void {
    if (this.disposed) return;

    // Rebuild room if room changed or GLB assets just finished loading
    if (this.builtRoomId !== engine.currentRoomId || this.builtAssetsReady !== assets3d.loaded) {
      this.rebuildRoom(engine);
      // Also force hero & enemy rigs to upgrade from fallback -> GLB once loaded
      for (const entry of this.enemyMap.values()) this.entityGroup.remove(entry.rig.root);
      this.enemyMap.clear();
    }
    this.ensureHeroRig(engine.player.heroId);

    const t = engine.globalTime;

    // Update Room animations (sliding gates, magic circles, shopkeeper, flickering torches)
    for (const g of this.gates) {
      const targetY = engine.roomLocked ? 0 : -3.2;
      g.barsGroup.position.y += (targetY - g.barsGroup.position.y) * Math.min(1, dt * 10);
      g.portalGlow.visible = !engine.roomLocked;
      if (!engine.roomLocked) {
        (g.portalGlow.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(t * 5) * 0.16;
      }
    }
    if (this.fountainCircle) this.fountainCircle.rotation.z = t * 0.35;
    if (this.roomMagicCircle) this.roomMagicCircle.rotation.z = -t * 0.28;
    if (this.shopkeeperRig) {
      this.shopkeeperRig.update(dt);
      this.shopkeeperRig.play(['Idle']);
    }
    for (let i = 0; i < this.torchLights.length; i++) {
      const flick = Math.sin(t * 11 + i * 1.9) * 0.35 + Math.cos(t * 17 + i * 3.1) * 0.15;
      this.torchLights[i].intensity = 2.8 + flick;
      const halo = this.torchHalos[i];
      if (halo) {
        const hs = 2.65 + flick * 0.55;
        halo.scale.set(hs, hs, 1);
      }
    }

    // Animate 70 floating 3D ambient Rift atmosphere motes (fireflies, cinders, arcane sparkles, void spores)
    for (let i = 0; i < AMBIENT_MOTES; i++) {
      const s = this.ambientSeeds[i];
      const y = ((s.y + t * s.sp * 0.45) % 6.8) + 0.35;
      const x = s.x + Math.sin(t * s.sp + s.ph) * 0.85;
      const z = s.z + Math.cos(t * s.sp * 0.8 + s.ph) * 0.85;
      const pulse = s.sc * (0.65 + Math.sin(t * 3.2 + s.ph) * 0.35);
      this.dummy.position.set(x, y, z);
      this.dummy.scale.setScalar(pulse);
      this.dummy.rotation.set(t + s.ph, t * 1.3, 0);
      this.dummy.updateMatrix();
      this.ambientMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.ambientMesh.instanceMatrix.needsUpdate = true;

    // Update Player 3D Rig & Skeletal Animations!
    this.updatePlayer3D(engine, dt);

    // Update Enemies & Bosses 3D Rigs!
    this.updateEnemies3D(engine, dt);

    // Update 3D Projectiles, Coins, Zones, Ground Traps & Transient Skill VFX!
    this.updateProjectiles3D(engine);
    this.updateCoins3D(engine, t);
    this.updateZones3D(engine, t);
    this.updateTraps3D(engine, t);
    this.updateTransientVfx3D(engine);
    this.updateParticles3D(engine);

    // Smooth MOBA 3D Camera Tracking + Screen Shake
    const px = toX(engine.player.x);
    const pz = toZ(engine.player.y);
    const shakeX = engine.screenShake > 0.2 ? (Math.random() - 0.5) * engine.screenShake * 0.08 : 0;
    const shakeZ = engine.screenShake > 0.2 ? (Math.random() - 0.5) * engine.screenShake * 0.08 : 0;
    const camTargetX = px * 0.3 + shakeX;
    const camTargetZ = pz * 0.3 + 24.8 + shakeZ;
    this.camera.position.x += (camTargetX - this.camera.position.x) * Math.min(1, dt * 7);
    this.camera.position.z += (camTargetZ - this.camera.position.z) * Math.min(1, dt * 7);
    this.camera.position.y = 26.8;
    this.camera.lookAt(this.camera.position.x * 0.8, 0, this.camera.position.z - 23.6);

    // Render 3D Scene with UnrealBloom!
    this.composer.render();

    // Render crisp projected 2D overlay (HP bars, Brand pips, floating numbers, doorway labels)
    if (overlayCtx) {
      this.renderProjectedOverlay(overlayCtx, engine);
    }
  }

  private updatePlayer3D(engine: GameEngine, dt: number): void {
    const p = engine.player;
    const rig = this.heroRig!;
    const px = toX(p.x);
    const pz = toZ(p.y);

    rig.root.position.set(px, 0, pz);
    rig.root.scale.setScalar(p.stats.sizeMult);
    this.playerLight.position.set(px, 3.0, pz);

    // Smooth 360° 3D rotation facing attack aim (during combat) or movement direction
    const moving = Math.hypot(p.vx, p.vy) > 15;
    const desiredAngle = p.attackSwingTimer > 0 || p.skillAnimTimer > 0 ? p.aimAngle : moving ? p.moveAngle : p.aimAngle;
    // Convert 2D screen angle (atan2(dy, dx)) to Three.js Y yaw (where +Z is forward for KayKit!)
    const targetYaw = Math.atan2(Math.cos(desiredAngle), Math.sin(desiredAngle));
    const diff = normAngle(targetYaw - this.heroYaw);
    this.heroYaw += diff * Math.min(1, dt * 16);
    rig.root.rotation.y = this.heroYaw;

    // Skeletal Animation State Machine!
    if (engine.phase === 'victory') {
      rig.play(['Cheer', 'Idle']);
    } else if (engine.phase === 'defeat') {
      rig.play(['Death_A'], { loop: false });
    } else if (p.skillAnim === 'r') {
      const clips =
        p.heroId === 'lancer'
          ? ['2H_Melee_Attack_Spin', '1H_Melee_Attack_Slice_Horizontal']
          : p.heroId === 'archer'
            ? ['Spellcast_Raise', '2H_Ranged_Shoot']
            : ['Spellcast_Long', 'Spellcast_Raise'];
      rig.play(clips, { loop: false, timeScale: 1.35, fade: 0.06 });
    } else if (p.skillAnim === 'q') {
      const clips =
        p.heroId === 'lancer'
          ? ['Jump_Full_Short', '2H_Melee_Attack_Stab']
          : p.heroId === 'archer'
            ? ['Dodge_Forward']
            : ['Spellcast_Shoot'];
      rig.play(clips, { loop: false, timeScale: 1.5, fade: 0.06 });
    } else if (p.skillAnim === 'flash' || p.dashTimer > 0) {
      rig.play(['Dodge_Forward'], { loop: false, timeScale: 1.6, fade: 0.05 });
    } else if (p.attackSwingTimer > 0) {
      const clips =
        p.heroId === 'lancer'
          ? p.attackCount % 3 === 0
            ? ['2H_Melee_Attack_Spin', '1H_Melee_Attack_Slice_Horizontal']
            : ['1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Chop']
          : p.heroId === 'archer'
            ? ['2H_Ranged_Shoot', '1H_Ranged_Shoot']
            : ['Spellcast_Shoot', '1H_Melee_Attack_Slice_Diagonal'];
      rig.play(clips, { loop: false, timeScale: Math.max(1.5, p.stats.attackSpeed * 1.45), fade: 0.05 });
    } else if (moving) {
      rig.play(['Running_A', 'Walking_A'], { timeScale: Math.max(1.0, p.stats.moveSpeed / 260) });
    } else {
      rig.play(['Idle']);
    }

    rig.update(dt);
    rig.setHitFlash(p.hitFlash);
    rig.setOpacity(p.inBush ? 0.52 : 1.0);

    // Animate hero orbiting flair (Chenlan's floating talismans, Roak's ember runes, Varro's crest)
    const flair = rig.root.getObjectByName('hero_flair');
    if (flair) {
      if (p.heroId === 'archer' || p.heroId === 'exorcist') {
        flair.rotation.y = engine.globalTime * 2.1;
      } else {
        flair.position.y = Math.sin(engine.globalTime * 4) * 0.08;
      }
    }

    // Crisp 3D Ground Lock-On Ring under the currently auto-targeted enemy!
    const locked = p.autoTargetId !== null ? engine.enemies.find((e) => e.id === p.autoTargetId) : undefined;
    if (locked) {
      this.targetLockRing.visible = true;
      this.targetLockRing.position.set(toX(locked.x), 0.1, toZ(locked.y));
      const pulse = 1 + Math.sin(engine.globalTime * 12) * 0.08;
      this.targetLockRing.scale.setScalar((locked.r * SCALE + 0.45) * pulse);
      this.targetLockRing.rotation.z = engine.globalTime * 3.2;
    } else {
      this.targetLockRing.visible = false;
    }

    // Subtle bush translucency when standing inside it
    for (const b of this.bushGroups) {
      const inside = Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 12;
      b.group.scale.y = inside ? 0.72 : 1.0 + Math.sin(engine.globalTime * 2.4 + b.x) * 0.04;
    }

    // Ground range ring, Buff Rings, Crescent Guard Dome, Sunfire, Exorcism Field, Recall Pillar, Orbiting Wisps
    this.rangeRing.position.set(px, 0.04, pz);
    this.rangeRing.scale.setScalar(p.stats.range * SCALE);

    this.redBuffRing.visible = p.buffs.red;
    this.redBuffRing.position.set(px, 0.07, pz);
    this.redBuffRing.rotation.z = engine.globalTime * 2.2;

    this.blueBuffRing.visible = p.buffs.blue;
    this.blueBuffRing.position.set(px, 0.08, pz);
    this.blueBuffRing.rotation.z = -engine.globalTime * 2.0;

    this.soulBuffRing.visible = p.buffs.soul;
    this.soulBuffRing.position.set(px, 0.09, pz);
    this.soulBuffRing.rotation.z = engine.globalTime * 1.5;

    this.sunfireRing.visible = p.effects.has('sunfire');
    this.sunfireRing.position.set(px, 0.07, pz);
    this.sunfireRing.rotation.z = engine.globalTime * 1.2;

    this.crescentDome.visible = p.crescentGuardTimer > 0;
    if (this.crescentDome.visible) {
      this.crescentDome.position.set(px, 0.95 + Math.sin(engine.globalTime * 6) * 0.15, pz);
      this.crescentDome.rotation.z = engine.globalTime * 3.5;
    }

    this.exorcismMesh.visible = p.exorcismTimer > 0;
    if (this.exorcismMesh.visible) {
      this.exorcismMesh.position.set(px, 0.09, pz);
      this.exorcismMesh.rotation.z = engine.globalTime * 1.1;
    }

    this.recallPillar.visible = p.recallTimer > 0;
    this.recallCircle.visible = p.recallTimer > 0;
    if (p.recallTimer > 0) {
      this.recallPillar.position.set(px, 8, pz);
      this.recallCircle.position.set(px, 0.1, pz);
      this.recallCircle.rotation.z = engine.globalTime * 3.0;
    }

    const showWisps = p.effects.has('orbit_orbs');
    for (let i = 0; i < 2; i++) {
      const wisp = this.orbitWisps[i];
      wisp.visible = showWisps;
      if (showWisps) {
        const a = p.orbitAngle + i * Math.PI;
        wisp.position.set(px + Math.cos(a) * (68 * SCALE), 1.35 + Math.sin(engine.globalTime * 6 + i) * 0.25, pz + Math.sin(a) * (68 * SCALE));
      }
    }

    // Rising toxic miasma around hero feet whenever slowed/poisoned by acid pools
    const poisoned = p.slowTimer > 0;
    this.poisonAuraGroup.visible = poisoned;
    if (poisoned) {
      this.poisonAuraGroup.position.set(px, 0, pz);
      for (let i = 0; i < 4; i++) {
        const sp = this.poisonAuraGroup.getObjectByName(`pfume_${i}`) as THREE.Sprite | undefined;
        if (!sp) continue;
        const cyc = (engine.globalTime * 1.35 + i * 0.25) % 1;
        const ang = engine.globalTime * 2.2 + i * 1.57;
        sp.position.set(Math.cos(ang) * 0.65, 0.25 + cyc * 1.9, Math.sin(ang) * 0.65);
        const s = 0.65 + cyc * 0.95;
        sp.scale.set(s, s, 1);
        (sp.material as THREE.SpriteMaterial).opacity = Math.sin(cyc * Math.PI) * 0.52;
      }
    }
  }

  private updateEnemies3D(engine: GameEngine, dt: number): void {
    const alive = new Set<number>();
    let activeTurret: EnemyEntity | null = null;
    let activeBossBeam: EnemyEntity | null = null;
    const t = engine.globalTime;

    for (const e of engine.enemies) {
      alive.add(e.id);
      let entry = this.enemyMap.get(e.id);
      if (!entry) {
        const built = buildEnemyVisual(e.kind);
        entry = { rig: built.rig, kind: e.kind, customType: built.customType };
        this.enemyMap.set(e.id, entry);
        this.entityGroup.add(entry.rig.root);
      }

      const ex = toX(e.x);
      const ez = toZ(e.y);
      entry.rig.root.position.set(ex, 0, ez);

      const angleToPlayer = Math.atan2(engine.player.x - e.x, engine.player.y - e.y);
      if (e.kind !== 'turret') {
        entry.rig.root.rotation.y = angleToPlayer;
      }

      // Custom sculpted & Quaternius GLB animated monsters!
      if (entry.customType === 'turret') {
        activeTurret = e;
        const crystal = entry.rig.root.getObjectByName('turret_crystal');
        if (crystal) {
          crystal.rotation.y = t * 2.2;
          crystal.position.y = 5.1 + Math.sin(t * 3.5) * 0.22;
        }
      } else if (entry.customType === 'drake_glb') {
        const body = entry.rig.root.getObjectByName('drake_glb_body');
        if (body) body.position.y = 1.05 + Math.sin(t * 4.5) * 0.32;
        if (e.attackAnimTimer > 0) {
          entry.rig.play(['Dragon_Attack2', 'Dragon_Attack'], { loop: false, timeScale: 1.4, fade: 0.08 });
        } else {
          entry.rig.play(['Dragon_Flying'], { timeScale: 1.15 });
        }
        entry.rig.update(dt);
      } else if (entry.customType === 'raptor_glb') {
        if (e.asleep) {
          entry.rig.play(['Velociraptor_Idle']);
        } else if (e.attackAnimTimer > 0) {
          entry.rig.play(['Velociraptor_Attack'], { loop: false, timeScale: 1.65, fade: 0.06 });
        } else {
          entry.rig.play(['Velociraptor_Run', 'Velociraptor_Walk'], { timeScale: Math.max(1.1, e.speed / 110) });
        }
        entry.rig.update(dt);
      } else if (entry.customType === 'spider_glb') {
        if (e.attackAnimTimer > 0) {
          entry.rig.play(['Spider_Attack', 'Spider_Jump'], { loop: false, timeScale: 1.6, fade: 0.06 });
        } else {
          entry.rig.play(['Spider_Walk', 'Spider_Idle'], { timeScale: Math.max(1.25, e.speed / 100) });
        }
        entry.rig.update(dt);
      } else if (entry.customType === 'drake') {
        const body = entry.rig.root.getObjectByName('drake_body');
        if (body) body.position.y = 2.4 + Math.sin(t * 5.2) * 0.35;
        const wl = entry.rig.root.getObjectByName('wing_l');
        const wr = entry.rig.root.getObjectByName('wing_r');
        const flap = Math.sin(t * 9.5) * 0.65;
        if (wl) wl.rotation.z = flap;
        if (wr) wr.rotation.z = -flap;
      } else if (entry.customType === 'boss') {
        if (e.beamTimer > 0) activeBossBeam = e;
        const neck = entry.rig.root.getObjectByName('boss_neck');
        if (neck) {
          neck.rotation.z = Math.sin(t * (e.bossPhase === 2 ? 4.2 : 2.1)) * 0.08;
        }
        const halo = entry.rig.root.getObjectByName('boss_halo');
        if (halo) halo.rotation.z = t * (e.bossPhase === 2 ? 3.2 : 1.4);
        for (let k = 0; k < 6; k++) {
          const tent = entry.rig.root.getObjectByName(`boss_tentacle_${k}`);
          if (tent) {
            tent.rotation.z = Math.sin(t * (e.bossPhase === 2 ? 5.5 : 3.0) + k * 1.1) * 0.28;
            tent.rotation.x = Math.cos(t * 2.6 + k * 0.9) * 0.22;
          }
        }
      } else if (entry.customType === 'krug') {
        entry.rig.root.position.y = Math.abs(Math.sin(e.walkPhase)) * 0.24;
      } else if (entry.customType === 'red_brute' || entry.customType === 'blue_sentinel') {
        const body = entry.rig.root.getObjectByName('monster_body');
        if (body) {
          body.position.y = e.asleep ? -0.35 : Math.abs(Math.sin(e.walkPhase * 0.7)) * 0.22;
        }
        const halo = entry.rig.root.getObjectByName('sentinel_halo');
        if (halo) halo.rotation.z = t * 1.8;
        const al = entry.rig.root.getObjectByName('arm_l');
        const ar = entry.rig.root.getObjectByName('arm_r');
        const swing = e.attackAnimTimer > 0 ? Math.sin(e.attackAnimTimer * 18) * 1.1 : Math.sin(e.walkPhase) * 0.45;
        if (al) al.rotation.x = swing;
        if (ar) ar.rotation.x = -swing;
      } else if (entry.customType === 'raptor') {
        const body = entry.rig.root.getObjectByName('monster_body');
        if (body) body.position.y = 0.85 + Math.abs(Math.sin(e.walkPhase * 1.4)) * 0.35;
        const wl = entry.rig.root.getObjectByName('wing_l');
        const wr = entry.rig.root.getObjectByName('wing_r');
        const flap = Math.sin(t * 15 + e.id) * 0.75;
        if (wl) wl.rotation.z = flap;
        if (wr) wr.rotation.z = -flap;
      } else if (entry.customType === 'wolf') {
        const body = entry.rig.root.getObjectByName('monster_body');
        if (body) body.position.y = 0.72 + Math.abs(Math.sin(e.walkPhase * 1.5)) * 0.32;
        const tl = entry.rig.root.getObjectByName('tail_l');
        const tr = entry.rig.root.getObjectByName('tail_r');
        const wag = Math.sin(t * 12 + e.id) * 0.45;
        if (tl) tl.rotation.y = wag;
        if (tr) tr.rotation.y = -wag;
      } else {
        // KayKit rigged skeleton / barbarian animations!
        if (e.asleep) {
          entry.rig.play(['Sit_Floor_Idle', 'Idle']);
        } else if (e.stunTimer > 0) {
          entry.rig.play(['Hit_A', 'Idle'], { loop: false });
        } else if (e.attackAnimTimer > 0) {
          const atkClips = e.kind === 'minion_caster' ? ['Spellcast_Shoot'] : ['1H_Melee_Attack_Chop', '2H_Melee_Attack_Chop'];
          entry.rig.play(atkClips, { loop: false, timeScale: 1.5, fade: 0.06 });
        } else if (e.speed > 0) {
          entry.rig.play(e.speed >= 140 ? ['Running_A', 'Walking_A'] : ['Walking_A', 'Running_A'], {
            timeScale: Math.max(0.9, e.speed / 95)
          });
        } else {
          entry.rig.play(['Idle']);
        }
        entry.rig.update(dt);
      }

      entry.rig.setHitFlash(e.hitFlash);
    }

    // Remove dead enemy rigs
    for (const [id, entry] of this.enemyMap.entries()) {
      if (!alive.has(id)) {
        this.entityGroup.remove(entry.rig.root);
        this.enemyMap.delete(id);
      }
    }

    // Update Turret Range & Lock-On Beam
    if (activeTurret) {
      const tx = toX(activeTurret.x);
      const tz = toZ(activeTurret.y);
      this.turretRangeRing.visible = true;
      this.turretRangeRing.position.set(tx, 0.08, tz);
      (this.turretRangeRing.material as THREE.MeshBasicMaterial).opacity = activeTurret.turretLocked ? 0.8 : 0.28;

      if (activeTurret.turretLocked) {
        this.turretBeam.visible = true;
        positionCylinderBetween(
          this.turretBeam,
          new THREE.Vector3(tx, 5.1, tz),
          new THREE.Vector3(toX(engine.player.x), 1.3, toZ(engine.player.y))
        );
      } else {
        this.turretBeam.visible = false;
      }
    } else {
      this.turretRangeRing.visible = false;
      this.turretBeam.visible = false;
    }

    // Update Boss Phase II Sweeping Void Gaze Laser!
    if (activeBossBeam) {
      const bx = toX(activeBossBeam.x);
      const bz = toZ(activeBossBeam.y);
      const ex = bx + Math.cos(activeBossBeam.beamAngle) * 28;
      const ez = bz + Math.sin(activeBossBeam.beamAngle) * 28;
      const p1 = new THREE.Vector3(bx, 3.6, bz);
      const p2 = new THREE.Vector3(ex, 1.2, ez);
      this.bossBeamOuter.visible = true;
      this.bossBeamCore.visible = true;
      positionCylinderBetween(this.bossBeamOuter, p1, p2);
      positionCylinderBetween(this.bossBeamCore, p1, p2);
    } else {
      this.bossBeamOuter.visible = false;
      this.bossBeamCore.visible = false;
    }
  }

  private updateProjectiles3D(engine: GameEngine): void {
    const alive = new Set<number>();
    for (const proj of engine.projectiles) {
      alive.add(proj.id);
      let mesh = this.projMeshes.get(proj.id);
      if (!mesh) {
        mesh = new THREE.Group();
        const col = new THREE.Color(proj.color);
        // Glowing comet-flare halo sprite behind every projectile for high-impact MOBA readability
        const flare = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: assets3d.getGlowHaloTexture(),
            color: col,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        flare.scale.set(proj.kind === 'arrow' ? 1.15 : 1.75, proj.kind === 'arrow' ? 1.15 : 1.75, 1);
        mesh.add(flare);

        if (proj.kind === 'arrow') {
          const shaft = new THREE.Mesh(
            new THREE.ConeGeometry(0.14, 1.45, 6),
            new THREE.MeshBasicMaterial({ color: 0xe0f7ff, toneMapped: false })
          );
          shaft.rotation.x = Math.PI / 2;
          mesh.add(shaft);
          // Elongated glowing energy arrow ribbon tail
          const tail = new THREE.Mesh(
            new THREE.ConeGeometry(0.19, 2.2, 5),
            new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: 0.65,
              blending: THREE.AdditiveBlending,
              toneMapped: false
            })
          );
          tail.rotation.x = -Math.PI / 2;
          tail.position.z = -1.25;
          mesh.add(tail);
        } else if (proj.kind === 'turret_shot') {
          const lance = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.42, 0),
            new THREE.MeshBasicMaterial({ color: 0xf5d0fe, toneMapped: false })
          );
          lance.scale.set(0.65, 0.65, 2.2);
          mesh.add(lance);
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.52, 0.06, 6, 16),
            new THREE.MeshBasicMaterial({ color: 0xe879f9, toneMapped: false })
          );
          mesh.add(ring);
          const tail = new THREE.Mesh(
            new THREE.ConeGeometry(0.32, 2.6, 6),
            new THREE.MeshBasicMaterial({
              color: 0xd946ef,
              transparent: true,
              opacity: 0.7,
              blending: THREE.AdditiveBlending,
              toneMapped: false
            })
          );
          tail.rotation.x = -Math.PI / 2;
          tail.position.z = -1.45;
          mesh.add(tail);
        } else if (proj.kind === 'fireball' || proj.kind === 'siege_shell') {
          const core = new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.34, 1),
            new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false })
          );
          mesh.add(core);
          const shell = new THREE.Mesh(
            new THREE.ConeGeometry(0.42, 1.85, 8),
            new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: 0.82,
              blending: THREE.AdditiveBlending,
              toneMapped: false
            })
          );
          shell.rotation.x = -Math.PI / 2;
          shell.position.z = -0.82;
          mesh.add(shell);
        } else {
          // Swirling arcane / acid bolt with spinning outer rune ring + glowing comet tail!
          const orb = new THREE.Mesh(
            new THREE.SphereGeometry(Math.max(0.24, proj.r * SCALE * 1.08), 10, 10),
            new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
          );
          mesh.add(orb);
          const halo = new THREE.Mesh(
            new THREE.TorusGeometry(Math.max(0.36, proj.r * SCALE * 1.48), 0.06, 6, 16),
            new THREE.MeshBasicMaterial({ color: col, toneMapped: false })
          );
          halo.rotation.x = Math.PI / 2;
          mesh.add(halo);
          const tail = new THREE.Mesh(
            new THREE.ConeGeometry(Math.max(0.22, proj.r * SCALE * 0.9), 1.65, 6),
            new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: 0.6,
              blending: THREE.AdditiveBlending,
              toneMapped: false
            })
          );
          tail.rotation.x = -Math.PI / 2;
          tail.position.z = -0.85;
          mesh.add(tail);
        }
        this.projMeshes.set(proj.id, mesh);
        this.vfxGroup.add(mesh);
      }
      mesh.position.set(toX(proj.x), 1.35, toZ(proj.y));
      mesh.rotation.y = Math.atan2(proj.vx, proj.vy);
      mesh.rotation.z += 0.14;
    }

    for (const [id, mesh] of this.projMeshes.entries()) {
      if (!alive.has(id)) {
        this.vfxGroup.remove(mesh);
        this.projMeshes.delete(id);
      }
    }
  }

  private updateCoins3D(engine: GameEngine, t: number): void {
    const alive = new Set<number>();
    for (const c of engine.coins) {
      alive.add(c.id);
      let m = this.coinMeshes.get(c.id);
      if (!m) {
        m = new THREE.Mesh(this.coinGeo, this.coinMat);
        m.rotation.x = Math.PI / 2;
        this.coinMeshes.set(c.id, m);
        this.vfxGroup.add(m);
      }
      m.position.set(toX(c.x), 0.55 + Math.sin(t * 7 + c.id) * 0.14, toZ(c.y));
      m.rotation.z = t * 4.5 + c.id;
    }
    for (const [id, m] of this.coinMeshes.entries()) {
      if (!alive.has(id)) {
        this.vfxGroup.remove(m);
        this.coinMeshes.delete(id);
      }
    }
  }

  private updateZones3D(engine: GameEngine, t: number): void {
    const alive = new Set<number>();
    for (const z of engine.zones) {
      alive.add(z.id);
      let g = this.zoneMeshes.get(z.id);
      const wr = z.r * SCALE;
      if (!g) {
        g = new THREE.Group();
        if (z.kind === 'rift_line') {
          const lenW = (z.length ?? 360) * SCALE;
          const widW = (z.width ?? 56) * SCALE;
          const strip = new THREE.Mesh(
            new THREE.PlaneGeometry(lenW, widW),
            new THREE.MeshBasicMaterial({
              color: z.color,
              transparent: true,
              opacity: 0.25,
              blending: THREE.AdditiveBlending,
              side: THREE.DoubleSide,
              depthWrite: false
            })
          );
          strip.rotation.x = -Math.PI / 2;
          strip.position.set(lenW / 2, 0.08, 0);
          strip.name = 'line_warn';
          g.add(strip);

          // 8 blazing crystal eruption pillars down the entire fissure!
          const pillars = new THREE.Group();
          pillars.name = 'line_pillars';
          pillars.visible = false;
          const pMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: new THREE.Color(z.color),
            emissiveIntensity: 3.0,
            roughness: 0.2
          });
          for (let k = 0; k < 8; k++) {
            const p = new THREE.Mesh(new THREE.ConeGeometry(widW * 0.42, 3.6 + (k % 2) * 0.9, 5), pMat);
            p.position.set((k + 0.5) * (lenW / 8), 1.6, 0);
            pillars.add(p);
          }
          g.add(pillars);
          g.rotation.y = -(z.angle ?? 0);
        } else {
          const texKey = z.kind === 'drake_fire' ? 'circle_exorcism' : 'circle_fountain';
          const decal = this.makeMagicDecal(texKey, wr * 2.15, new THREE.Color(z.color).getHex());
          decal.name = 'decal';
          g.add(decal);

          const fillDisc = new THREE.Mesh(
            new THREE.CircleGeometry(wr, 28),
            new THREE.MeshBasicMaterial({
              color: z.color,
              transparent: true,
              opacity: 0.28,
              blending: THREE.AdditiveBlending,
              depthWrite: false
            })
          );
          fillDisc.name = 'fill';
          fillDisc.rotation.x = -Math.PI / 2;
          fillDisc.position.y = 0.08;
          g.add(fillDisc);

          if (z.kind === 'rupture_spikes') {
            // Cho'Gath Q: 7 sharp crystalline 3D spikes + shattered-earth crater + 8 flying parabolic stone debris chunks!
            const spikes = new THREE.Group();
            spikes.name = 'rupture_cluster';
            spikes.position.y = -3.2;
            spikes.visible = false;
            const spikeMat = new THREE.MeshStandardMaterial({
              color: 0x1e1b2e,
              bumpMap: assets3d.getSurfaceBump('granite'),
              bumpScale: 0.18,
              emissive: new THREE.Color(z.color),
              emissiveIntensity: 2.3,
              roughness: 0.22,
              metalness: 0.55
            });
            const centerSpike = new THREE.Mesh(new THREE.ConeGeometry(wr * 0.28, 4.1, 6), spikeMat);
            centerSpike.position.y = 2.0;
            spikes.add(centerSpike);
            for (let s = 0; s < 6; s++) {
              const a = (s * Math.PI * 2) / 6;
              const sp = new THREE.Mesh(new THREE.ConeGeometry(wr * 0.21, 3.0 + (s % 2) * 0.55, 6), spikeMat);
              sp.position.set(Math.cos(a) * wr * 0.58, 1.45, Math.sin(a) * wr * 0.58);
              sp.rotation.z = -Math.cos(a) * 0.28;
              sp.rotation.x = Math.sin(a) * 0.28;
              spikes.add(sp);
            }
            g.add(spikes);

            // 8 flying shattered rock chunks launched out of the crater on eruption!
            const debrisGroup = new THREE.Group();
            debrisGroup.name = 'rupture_debris';
            debrisGroup.visible = false;
            const rockMat = new THREE.MeshStandardMaterial({
              color: 0x334155,
              emissive: new THREE.Color(z.color),
              emissiveIntensity: 0.45,
              roughness: 0.85,
              flatShading: true
            });
            for (let d = 0; d < 8; d++) {
              const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 + (d % 3) * 0.08, 0), rockMat);
              chunk.name = `debris_${d}`;
              debrisGroup.add(chunk);
            }
            g.add(debrisGroup);
          } else if (z.kind === 'meteor') {
            const meteor = new THREE.Mesh(
              new THREE.DodecahedronGeometry(0.9, 0),
              new THREE.MeshBasicMaterial({ color: 0xe879f9, toneMapped: false })
            );
            meteor.name = 'falling';
            g.add(meteor);
          } else if (z.kind === 'arrow_rain') {
            const rain = new THREE.Group();
            rain.name = 'rain';
            const spearMat = new THREE.MeshBasicMaterial({ color: 0x7de3ff, toneMapped: false });
            for (let k = 0; k < 14; k++) {
              const a = (k * Math.PI * 2) / 14;
              const d = (k % 3) * (wr * 0.32) + 0.5;
              const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 2.2, 5), spearMat);
              spear.position.set(Math.cos(a) * d, 1 + (k % 4) * 2.5, Math.sin(a) * d);
              rain.add(spear);
            }
            g.add(rain);
          }
        }

        this.zoneMeshes.set(z.id, g);
        this.vfxGroup.add(g);
      }

      const progress = z.erupted ? 1 : 1 - Math.max(0, z.timer / z.maxTimer);
      g.position.set(toX(z.x), 0, toZ(z.y));

      if (z.kind === 'rift_line') {
        const warn = g.getObjectByName('line_warn') as THREE.Mesh | undefined;
        if (warn) {
          (warn.material as THREE.MeshBasicMaterial).opacity = z.erupted ? 0.65 : 0.18 + progress * 0.45;
        }
        const pillars = g.getObjectByName('line_pillars');
        if (pillars) {
          pillars.visible = Boolean(z.erupted);
          if (z.erupted) {
            const erFrac = Math.max(0, (z.eruptTimer ?? 0) / 0.42);
            pillars.scale.y = 0.25 + Math.sin(erFrac * Math.PI) * 1.15;
          }
        }
      } else {
        const decal = g.getObjectByName('decal');
        if (decal) decal.rotation.z = t * 2.6;
        const fill = g.getObjectByName('fill');
        if (fill) fill.scale.setScalar(Math.max(0.08, progress));

        const spikes = g.getObjectByName('rupture_cluster');
        if (spikes) {
          spikes.visible = Boolean(z.erupted);
          if (z.erupted) {
            const erFrac = Math.max(0, (z.eruptTimer ?? 0) / 0.52);
            // Shoot violently upward on eruption then retract cleanly!
            spikes.position.y = erFrac > 0.25 ? 0.05 : -2.6 * (1 - erFrac / 0.25);
          }
        }

        const debrisGroup = g.getObjectByName('rupture_debris');
        if (debrisGroup) {
          debrisGroup.visible = Boolean(z.erupted);
          if (z.erupted) {
            const erAge = 1 - Math.max(0, (z.eruptTimer ?? 0) / 0.52);
            for (let d = 0; d < 8; d++) {
              const chunk = debrisGroup.getObjectByName(`debris_${d}`);
              if (!chunk) continue;
              const a = (d * Math.PI * 2) / 8 + z.id * 0.7;
              const horiz = wr * (0.35 + erAge * 1.15);
              const height = Math.max(0.1, (3.2 + (d % 3) * 0.9) * erAge * (1 - erAge) * 4.0);
              chunk.position.set(Math.cos(a) * horiz, height, Math.sin(a) * horiz);
              chunk.rotation.set(erAge * 8 + d, erAge * 11, d);
              chunk.scale.setScalar(Math.max(0.05, 1 - erAge * 0.85));
            }
          }
        }

        const falling = g.getObjectByName('falling');
        if (falling) {
          falling.position.set((1 - progress) * 4.5, (1 - progress) * 14 + 0.6, -(1 - progress) * 3.5);
          falling.rotation.x += 0.15;
          falling.rotation.y += 0.2;
        }

        const rain = g.getObjectByName('rain');
        if (rain) rain.position.y = (1 - progress) * 10;
      }
    }

    for (const [id, g] of this.zoneMeshes.entries()) {
      if (!alive.has(id)) {
        this.vfxGroup.remove(g);
        this.zoneMeshes.delete(id);
      }
    }
  }

  /** Custom GLSL boiling/swirling organic liquid shader powered by Gemini hand-painted splash texture! */
  private createLiquidPoolMaterial(kind: 'acid_pool' | 'lava_pool', seed: number): THREE.ShaderMaterial {
    const tex = assets3d.textures.get('vfx_acid_pool') ?? null;
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTex: { value: tex },
        uHasTex: { value: tex ? 1.0 : 0.0 },
        uTime: { value: 0 },
        uSeed: { value: seed },
        uFade: { value: 1.0 },
        uAge: { value: 0.0 },
        uMode: { value: kind === 'lava_pool' ? 1.0 : 0.0 }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uSeed;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float d = length(uv - 0.5);
          float ripple = sin(d * 18.0 - uTime * 4.2 + uSeed) * 0.045 * smoothstep(0.45, 0.05, d);
          pos.z += ripple;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D uTex;
        uniform float uHasTex;
        uniform float uTime;
        uniform float uSeed;
        uniform float uFade;
        uniform float uAge;
        uniform float uMode;

        vec2 rot2(vec2 p, float a) {
          float c = cos(a);
          float s = sin(a);
          return mat2(c, -s, s, c) * p;
        }

        void main() {
          vec2 cUv = vUv - 0.5;
          float dist = length(cUv);
          if (dist > 0.495) discard;

          // Subtle domain-warped viscous churning (stronger inside, delicate wobble at splash droplets)
          float inner = smoothstep(0.46, 0.12, dist);
          vec2 warp = vec2(
            sin(vUv.y * 13.0 + uTime * 2.5 + uSeed) + cos(vUv.x * 9.0 - uTime * 1.9 + uSeed * 1.7) * 0.5,
            cos(vUv.x * 13.0 - uTime * 2.2 + uSeed * 1.3) + sin(vUv.y * 8.0 + uTime * 1.7) * 0.5
          ) * (0.0055 + inner * 0.011);

          vec2 uvMain = clamp(vUv + warp, 0.002, 0.998);
          vec2 uvSwirl = clamp(rot2(cUv, uTime * 0.28) + 0.5 - warp * 0.7, 0.002, 0.998);

          vec3 texMain = uHasTex > 0.5 ? texture2D(uTex, uvMain).rgb : vec3(0.0, smoothstep(0.42, 0.1, dist), 0.0);
          vec3 texSwirl = uHasTex > 0.5 ? texture2D(uTex, uvSwirl).rgb : texMain;

          float peak = max(texMain.r, max(texMain.g, texMain.b));
          float swirlPeak = max(texSwirl.r, max(texSwirl.g, texSwirl.b));

          // Preserve irregular painted splash edges & droplets while keeping dark abyssal center richly opaque
          float edgeMask = smoothstep(0.032, 0.16, peak);
          float coreFill = smoothstep(0.27, 0.14, dist) * smoothstep(0.012, 0.045, peak + 0.035);
          float radialGuard = 1.0 - smoothstep(0.44, 0.495, dist);
          float alpha = clamp(max(edgeMask, coreFill * 0.92), 0.0, 1.0) * radialGuard * uFade;
          if (alpha < 0.02) discard;

          // Animated boiling caustic veins sweeping through the liquid
          float waveA = sin(cUv.x * 22.0 + uTime * 3.1 + sin(cUv.y * 16.0 - uTime * 2.1 + uSeed));
          float waveB = cos(cUv.y * 20.0 - uTime * 2.7 + cos(cUv.x * 15.0 + uTime * 2.4 + uSeed));
          float caustic = pow(clamp(0.5 + 0.5 * waveA * waveB, 0.0, 1.0), 2.4) * inner;

          // Wet splash-in ring wave during first 0.35s on impact
          float splashWave = smoothstep(0.07, 0.0, abs(dist - uAge * 1.15)) * (1.0 - smoothstep(0.0, 0.38, uAge));

          float highlight = clamp(peak * 0.82 + swirlPeak * 0.28 + caustic * 0.42 + splashWave * 0.55, 0.0, 1.25);

          vec3 col;
          if (uMode < 0.5) {
            // Acid / Alchemical Venom: dark abyssal sludge -> lush toxic emerald -> bright lime caustics
            vec3 darkSludge = vec3(0.02, 0.15, 0.07);
            vec3 venomMid = vec3(0.10, 0.58, 0.14);
            vec3 neonLime = vec3(0.52, 0.96, 0.22);
            col = mix(darkSludge, venomMid, smoothstep(0.06, 0.48, highlight));
            col = mix(col, neonLime, smoothstep(0.52, 1.05, highlight));
            // Keep rich painterly texture variation from Gemini artwork!
            col = mix(col, texMain * vec3(0.88, 1.05, 0.85), 0.38);
            col += vec3(0.18, 0.42, 0.05) * (caustic * 0.55 + splashWave * 0.75);
          } else {
            // Molten Volcanic Lava: charred obsidian crust -> searing magma -> incandescent gold veins
            vec3 obsidian = vec3(0.11, 0.03, 0.02);
            vec3 magmaRed = vec3(0.92, 0.22, 0.03);
            vec3 moltenGold = vec3(1.0, 0.78, 0.18);
            col = mix(obsidian, magmaRed, smoothstep(0.08, 0.48, highlight));
            col = mix(col, moltenGold, smoothstep(0.56, 1.08, highlight));
            col += vec3(0.55, 0.24, 0.04) * (caustic * 0.6 + splashWave * 0.85);
          }

          // Cap brightness slightly so overlapping pools stay richly colorful and never wash out under Bloom
          col = min(col, vec3(1.18, 1.18, 1.05));
          gl_FragColor = vec4(col, alpha * 0.92);
        }
      `
    });
  }

  /** Renders persistent 3D Boiling Toxic Acid / Molten Lava Pools (GLSL shader + popping bubbles + rising fume clouds) & Armed Shadow Bear-Traps! */
  private updateTraps3D(engine: GameEngine, t: number): void {
    const alive = new Set<number>();
    for (const tr of engine.traps) {
      alive.add(tr.id);
      let g = this.trapMeshes.get(tr.id);
      const wr = tr.r * SCALE;

      if (!g) {
        g = new THREE.Group();
        if (tr.kind === 'snare_trap') {
          const ring = makeFlatRing(wr, 0xf43f5e, 0.85);
          ring.position.y = 0.09;
          g.add(ring);

          const jawMat = new THREE.MeshStandardMaterial({
            color: 0x334155,
            emissive: 0xbe123c,
            emissiveIntensity: 1.5,
            metalness: 0.75
          });
          for (const side of [-1, 1]) {
            const jaw = new THREE.Group();
            jaw.name = side < 0 ? 'jaw_l' : 'jaw_r';
            jaw.position.set(side * wr * 0.5, 0.12, 0);
            const arc = new THREE.Mesh(new THREE.TorusGeometry(wr * 0.55, 0.11, 6, 12, Math.PI), jawMat);
            arc.rotation.x = Math.PI / 2;
            arc.rotation.z = side < 0 ? Math.PI / 2 : -Math.PI / 2;
            jaw.add(arc);
            g.add(jaw);
          }
        } else {
          const isAcid = tr.kind === 'acid_pool';
          const poolMat = this.createLiquidPoolMaterial(tr.kind, (tr.id * 2.31) % 31.4);
          const poolMesh = new THREE.Mesh(this.poolPlaneGeo, poolMat);
          poolMesh.rotation.x = -Math.PI / 2;
          // Random yaw per puddle so overlapping pools have distinct organic silhouettes!
          poolMesh.rotation.z = (tr.id * 2.39996) % (Math.PI * 2);
          // Slightly oversized so irregular painted splash lobes hug the exact collision radius wr
          poolMesh.scale.set(wr * 2.68, wr * 2.68, 1);
          poolMesh.position.y = 0.055 + (tr.id % 5) * 0.004;
          poolMesh.name = 'liquid_pool';
          g.add(poolMesh);
          g.userData.poolMat = poolMat;
          g.userData.hasTex = assets3d.textures.has('vfx_acid_pool');

          // 7 glossy translucent 3D boiling bubbles + 7 expanding pop-ripple rings on the surface
          const bubMat = new THREE.MeshStandardMaterial({
            color: isAcid ? 0x15803d : 0xea580c,
            emissive: isAcid ? 0x84cc16 : 0xfacc15,
            emissiveIntensity: 0.85,
            roughness: 0.08,
            metalness: 0.18,
            transparent: true,
            opacity: 0.86
          });
          for (let b = 0; b < 7; b++) {
            const bub = new THREE.Mesh(this.bubbleGeo, bubMat);
            bub.name = `bubble_${b}`;
            g.add(bub);

            const rip = new THREE.Mesh(
              this.rippleGeo,
              new THREE.MeshBasicMaterial({
                color: isAcid ? 0xa3e635 : 0xfde047,
                transparent: true,
                opacity: 0,
                side: THREE.DoubleSide,
                depthWrite: false
              })
            );
            rip.rotation.x = -Math.PI / 2;
            rip.name = `ripple_${b}`;
            g.add(rip);
          }

          // 6 billowing rising 3D volumetric toxic gas / volcanic heat smoke billboards!
          const fumeTex = assets3d.getFumeTexture();
          for (let f = 0; f < 6; f++) {
            const sp = new THREE.Sprite(
              new THREE.SpriteMaterial({
                map: fumeTex,
                color: isAcid ? (f % 2 === 0 ? 0x4ade80 : 0x84cc16) : f % 2 === 0 ? 0xf97316 : 0x991b1b,
                transparent: true,
                opacity: 0.36,
                depthWrite: false
              })
            );
            sp.name = `fume_${f}`;
            g.add(sp);
          }

          // 5 tiny floating glowing venom droplets / volcanic ember sparks rising from the boil!
          const moteMat = new THREE.MeshBasicMaterial({
            color: isAcid ? 0xbef264 : 0xfef08a,
            transparent: true,
            opacity: 0.9,
            toneMapped: false
          });
          for (let m = 0; m < 5; m++) {
            const mote = new THREE.Mesh(this.moteGeo, moteMat);
            mote.name = `mote_${m}`;
            g.add(mote);
          }
        }
        this.trapMeshes.set(tr.id, g);
        this.vfxGroup.add(g);
      }

      g.position.set(toX(tr.x), 0, toZ(tr.y));
      const fade = Math.min(1, tr.life / 0.65);
      const age = Math.max(0, tr.maxLife - tr.life);

      if (tr.kind === 'snare_trap') {
        const jl = g.getObjectByName('jaw_l');
        const jr = g.getObjectByName('jaw_r');
        const snap = tr.triggered ? 1.15 : 0.1 + Math.sin(t * 6) * 0.06;
        if (jl) jl.rotation.z = -snap;
        if (jr) jr.rotation.z = snap;
      } else {
        // Elastic wet splatter entrance scale
        const enterT = Math.min(1, age / 0.24);
        const enterScale = enterT < 1 ? 0.35 + Math.sin(enterT * Math.PI * 0.62) * 0.72 : 1.0;
        g.scale.setScalar(enterScale * (0.45 + fade * 0.55));

        // Update custom GLSL liquid shader uniforms
        const poolMat = g.userData.poolMat as THREE.ShaderMaterial | undefined;
        if (poolMat) {
          if (!g.userData.hasTex && assets3d.textures.has('vfx_acid_pool')) {
            poolMat.uniforms.uTex.value = assets3d.textures.get('vfx_acid_pool')!;
            poolMat.uniforms.uHasTex.value = 1.0;
            g.userData.hasTex = true;
          }
          poolMat.uniforms.uTime.value = t;
          poolMat.uniforms.uFade.value = fade;
          poolMat.uniforms.uAge.value = age;
        }

        // Swelling translucent 3D bubbles that POP into expanding liquid surface ripples!
        for (let b = 0; b < 7; b++) {
          const bub = g.getObjectByName(`bubble_${b}`);
          const rip = g.getObjectByName(`ripple_${b}`) as THREE.Mesh | undefined;
          const speed = 0.82 + (b % 3) * 0.24;
          const cycle = (t * speed + b * 0.31 + tr.id * 0.19) % 1;
          const a = b * 1.9 + tr.id * 1.1;
          const dist = wr * (0.14 + ((b * 37) % 10) * 0.056);
          const bx = Math.cos(a) * dist;
          const bz = Math.sin(a) * dist;

          if (bub) {
            if (cycle < 0.78) {
              const grow = cycle / 0.78;
              const sc = Math.pow(grow, 0.65) * (0.65 + (b % 3) * 0.28);
              bub.visible = true;
              bub.position.set(bx, 0.04 + grow * 0.14, bz);
              bub.scale.set(sc * (1 + Math.sin(t * 14 + b) * 0.06), sc * 0.85, sc * (1 - Math.sin(t * 14 + b) * 0.06));
            } else {
              bub.visible = false;
            }
          }
          if (rip) {
            if (cycle >= 0.75) {
              const popT = (cycle - 0.75) / 0.25;
              rip.visible = true;
              rip.position.set(bx, 0.09, bz);
              rip.scale.setScalar(0.55 + popT * 2.15);
              (rip.material as THREE.MeshBasicMaterial).opacity = (1 - popT) * 0.78 * fade;
            } else {
              rip.visible = false;
            }
          }
        }

        // Rising volumetric toxic fume / heat-smoke billboards
        for (let f = 0; f < 6; f++) {
          const sp = g.getObjectByName(`fume_${f}`) as THREE.Sprite | undefined;
          if (!sp) continue;
          const cyc = (t * (0.48 + (f % 3) * 0.12) + f * 0.17 + tr.id * 0.13) % 1;
          const a = f * 1.05 + tr.id * 0.7 + cyc * 1.1;
          const dist = wr * (0.12 + (f % 3) * 0.22);
          sp.position.set(Math.cos(a) * dist, 0.2 + cyc * 2.35, Math.sin(a) * dist);
          const sc = (0.75 + cyc * 1.55) * (wr * 0.55);
          sp.scale.set(sc, sc * 0.9, 1);
          (sp.material as THREE.SpriteMaterial).opacity = Math.sin(cyc * Math.PI) * 0.42 * fade;
        }

        // Floating neon venom droplets / volcanic sparks popping upward
        for (let m = 0; m < 5; m++) {
          const mote = g.getObjectByName(`mote_${m}`);
          if (!mote) continue;
          const cyc = (t * (1.1 + (m % 2) * 0.35) + m * 0.23 + tr.id * 0.31) % 1;
          const a = m * 1.45 + tr.id * 2.1;
          const dist = wr * (0.18 + (m % 4) * 0.17);
          mote.position.set(Math.cos(a + cyc) * dist, 0.15 + cyc * 2.1, Math.sin(a + cyc) * dist);
          const sc = Math.sin(cyc * Math.PI) * 0.95;
          mote.scale.setScalar(sc);
          mote.rotation.y = t * 4 + m;
        }
      }
    }

    for (const [id, g] of this.trapMeshes.entries()) {
      if (!alive.has(id)) {
        const poolMat = g.userData.poolMat as THREE.ShaderMaterial | undefined;
        poolMat?.dispose();
        this.vfxGroup.remove(g);
        this.trapMeshes.delete(id);
      }
    }
  }

  private updateTransientVfx3D(engine: GameEngine): void {
    // Clear & rebuild transient slashes, whips, and expanding shockwave rings
    clearGroup(this.slashGroup);
    clearGroup(this.whipGroup);
    clearGroup(this.ringGroup);

    const slashTex = assets3d.textures.get('vfx_slash');

    for (const s of engine.slashes) {
      const a = Math.max(0, s.life / s.maxLife);
      const rWorld = s.r * SCALE;
      if (s.arc >= Math.PI * 1.9) {
        // 360° Crescent Guard Ultimate sweep — huge luminous spinning Gemini ring!
        const mesh = this.makeMagicDecal('circle_fountain', rWorld * 2.1, new THREE.Color(s.color).getHex());
        mesh.position.set(toX(s.x), 1.0, toZ(s.y));
        mesh.rotation.z = (1 - a) * 4.2;
        (mesh.material as THREE.MeshBasicMaterial).opacity = a;
        this.slashGroup.add(mesh);
      } else {
        // Double-layer AAA sweeping crescent: Gemini vfx_slash + razor-sharp white-hot 3D energy ribbon arc!
        const mat = new THREE.MeshBasicMaterial({
          map: slashTex ?? null,
          color: new THREE.Color(s.color),
          transparent: true,
          opacity: a,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false
        });
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(rWorld * 2.25, rWorld * 2.25), mat);
        plane.rotation.x = -Math.PI / 2;
        plane.rotation.z = -s.angle - Math.PI / 4 + (1 - a) * 0.65;
        plane.position.set(toX(s.x), 1.15, toZ(s.y));
        this.slashGroup.add(plane);

        const arcRibbon = new THREE.Mesh(
          new THREE.RingGeometry(rWorld * 0.74, rWorld * 0.96, 20, 1, -s.arc * 0.5, s.arc),
          new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: a * 0.72,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false,
            toneMapped: false
          })
        );
        arcRibbon.rotation.x = -Math.PI / 2;
        arcRibbon.rotation.z = -s.angle + (1 - a) * 0.55;
        arcRibbon.position.set(toX(s.x), 1.24, toZ(s.y));
        this.slashGroup.add(arcRibbon);
      }
    }

    for (const w of engine.whips) {
      const a = Math.max(0, w.life / w.maxLife);
      const p1 = new THREE.Vector3(toX(w.x1), 1.35, toZ(w.y1));
      const p2 = new THREE.Vector3(toX(w.x2), 1.35, toZ(w.y2));
      const mid = p1.clone().lerp(p2, 0.5);
      mid.x += (Math.random() - 0.5) * 0.7;
      mid.y += 0.35;
      mid.z += (Math.random() - 0.5) * 0.7;

      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(w.color),
        transparent: true,
        opacity: a,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      });
      const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 6), mat);
      const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 6), mat);
      positionCylinderBetween(seg1, p1, mid);
      positionCylinderBetween(seg2, mid, p2);
      this.whipGroup.add(seg1, seg2);
    }

    for (const r of engine.rings) {
      const a = Math.max(0, r.life / r.maxLife);
      const rw = Math.max(0.15, r.r * SCALE);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(0.05, rw - 0.38), rw, 36),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(r.color),
          transparent: true,
          opacity: a * 0.9,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(toX(r.x), 0.18 + (1 - a) * 0.35, toZ(r.y));
      this.ringGroup.add(ring);
    }
  }

  private updateParticles3D(engine: GameEngine): void {
    const count = Math.min(MAX_PARTICLES, engine.particles.length);
    this.particleMesh.count = count;
    for (let i = 0; i < count; i++) {
      const pt = engine.particles[i];
      const a = Math.max(0.05, pt.life / pt.maxLife);
      this.dummy.position.set(toX(pt.x), 0.6 + (1 - a) * 1.4, toZ(pt.y));
      const s = (pt.size / 3.5) * a * 1.25;
      this.dummy.scale.set(s, s, s);
      this.dummy.rotation.set(a * 4, a * 6, 0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.tmpColor.set(pt.color);
      this.particleMesh.setColorAt(i, this.tmpColor);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  /** Projects 3D world positions onto a crisp 2D canvas overlay for HP bars, Brand pips, Shop tag & floating damage! */
  private renderProjectedOverlay(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    ctx.clearRect(0, 0, W, H);
    const proj = new THREE.Vector3();
    const project = (wx: number, wy: number, wz: number) => {
      proj.set(wx, wy, wz).project(this.camera);
      return { x: (proj.x * 0.5 + 0.5) * W, y: (-proj.y * 0.5 + 0.5) * H };
    };

    // Shopkeeper & Open Door floating hints
    if (engine.currentRoom.type === 'start') {
      const sp = project(toX(SHOPKEEPER.x), 3.3, toZ(SHOPKEEPER.y));
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText('SHOP [B]', sp.x, sp.y);
      ctx.fillStyle = '#FDE047';
      ctx.fillText('SHOP [B]', sp.x, sp.y);
    }

    if (!engine.roomLocked) {
      const room = engine.currentRoom;
      const halfW = (INNER.right - INNER.left) * SCALE * 0.5;
      const halfH = (INNER.bottom - INNER.top) * SCALE * 0.5;
      for (const d of ['n', 's', 'e', 'w'] as Dir[]) {
        if (!room.doors[d]) continue;
        const [dx, dy] = DIR_VEC[d];
        const nb = engine.rooms.find((r) => r.gx === room.gx + dx && r.gy === room.gy + dy);
        if (!nb) continue;
        const info = ROOM_INFO[nb.type];
        const pos = project(
          d === 'w' ? -halfW + 1.2 : d === 'e' ? halfW - 1.2 : 0,
          1.4,
          d === 'n' ? -halfH + 1.2 : d === 's' ? halfH - 2.6 : 0
        );
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = 3;
        const label = nb.cleared ? `✓ ${info.icon}` : `${info.icon} ${info.title.en.split(' ')[0]}`;
        ctx.strokeText(label, pos.x, pos.y);
        ctx.fillStyle = nb.cleared ? '#4ADE80' : info.color;
        ctx.fillText(label, pos.x, pos.y);
      }
    }

    // Champion crisp overhead HP bar
    const p = engine.player;
    const pp = project(toX(p.x), 3.4 * p.stats.sizeMult, toZ(p.y));
    const pbw = 54;
    ctx.fillStyle = 'rgba(4, 10, 20, 0.88)';
    ctx.fillRect(pp.x - pbw / 2 - 1, pp.y - 1, pbw + 2, 7);
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(pp.x - pbw / 2, pp.y, pbw * Math.max(0, p.hp / p.stats.maxHp), 5);

    // Enemies HP bars, Sleeping Zzz, Stun & Roak Ember Brands
    for (const e of engine.enemies) {
      const topH = e.kind === 'boss_void' ? 6.8 : e.kind === 'turret' ? 6.0 : e.kind === 'drake' ? 4.4 : 2.7;
      const ep = project(toX(e.x), topH, toZ(e.y));

      if (e.kind !== 'boss_void' && e.kind !== 'drake' && e.hp < e.maxHp) {
        const bw = 42;
        ctx.fillStyle = 'rgba(4, 10, 20, 0.85)';
        ctx.fillRect(ep.x - bw / 2 - 1, ep.y - 1, bw + 2, 6);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(ep.x - bw / 2, ep.y, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
      if (e.asleep) {
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText('zZz', ep.x + 12, ep.y - 6);
      }
      if (e.stunTimer > 0) {
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FACC15';
        ctx.fillText('STUNNED', ep.x, ep.y - 8);
      }
      if (e.brands > 0) {
        for (let b = 0; b < e.brands; b++) {
          const bx = ep.x + (b - (e.brands - 1) / 2) * 11;
          ctx.fillStyle = '#FF9A4D';
          ctx.strokeStyle = '#7C2D12';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(bx, ep.y - 10, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Floating Damage, Crit, Gold & Skill Callouts
    for (const f of engine.floats) {
      const a = Math.min(1, (f.life / f.maxLife) * 1.4);
      const lift = (1 - f.life / f.maxLife) * 2.2;
      const fp = project(toX(f.x), 2.5 + lift, toZ(f.y));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `700 ${f.size}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(f.text, fp.x, fp.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, fp.x, fp.y);
      ctx.restore();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.envRT?.dispose();
    this.composer.dispose();
    this.webgl.dispose();
  }
}

function makeFlatRing(radius: number, colorHex: number, opacity: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(Math.max(0.05, radius - 0.14), radius, 48),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

function positionCylinderBetween(mesh: THREE.Mesh, p1: THREE.Vector3, p2: THREE.Vector3): void {
  const dir = p2.clone().sub(p1);
  const len = Math.max(0.01, dir.length());
  mesh.position.copy(p1).addScaledVector(dir, 0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}

function clearGroup(g: THREE.Group): void {
  while (g.children.length > 0) {
    const child = g.children[0] as THREE.Mesh;
    g.remove(child);
    if (child.geometry) child.geometry.dispose();
    if (child.material && !Array.isArray(child.material)) child.material.dispose();
  }
}

function normAngle(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}
