# LANEBREAKER — 3D Rift Roguelike (≤ 3-Minute Event Mini-Game)

**Cloud9 × JetBrains: Sky's The Limit Hackathon — Category 3: Event Mini-Game**

**LANEBREAKER** fuses **Binding of Isaac 8-room dungeon crawling**, **Brotato auto-combat**, and **classic MOBA Rift macro** inside a **Three.js WebGL 3D** engine featuring **PBR metallic IBL reflections**, **Sobel-derived floor normal/roughness maps**, **custom GLSL boiling liquid hazard shaders**, **25 CC0 rigged/sculpted 3D models**, **Gemini-generated painted textures & icon atlases**, and a **classic vintage MOBA loading screen**.

---

## Highlights & Features

- **Real-Time 3D PBR Engine (`Three.js` + `UnrealBloomPass` + `PMREMGenerator` IBL)**:
  - 45° isometric MOBA camera with smooth tracking, impact hitstop, screen shake, crimson hit vignette, dynamic soft shadows, room-specific 3-point cinematic lighting, flickering wall-torch glow halos, outer dark-fantasy Rift pine forest framing, and 70 floating 3D atmosphere motes.
  - **Procedural PBR Surface Detail**: Tangent-space Sobel Normal + Roughness maps synthesized live from the Gemini stone floor texture (`floor_rift.jpg`) plus procedural `bark`, `granite`, and `chitin` bump maps on sculpted bosses.
  - **25 CC0 3D Skeletal & Sculpted Models (KayKit + Quaternius)**:
    - Rigged champions (`Knight`, `Rogue`, `Rogue_Hooded`) with `THREE.AnimationMixer` cross-fades and sculpted GLB weapons (`WeaponSpear.glb`, `WeaponBow.glb`, ornate Ember Lantern & Chain).
    - Animated CC0 monsters: flying **Inferno Drake** (`Dragon.glb`), sprinting **Crimson Razorbeak Raptors** (`Velociraptor.glb`), scuttling **Void Mites** (`Spider.glb`), triple-barrel **Siege Cannon Cart** (`SiegeCannon.glb`), **Arcane Outer Turret** (`ArcaneTurret.glb`), plus spline-sculpted **Red Bramblebrute**, **Blue Crest Golem**, **Murkwolves**, **Splitting Krugs**, and the 2-phase **Void Leviathan Boss**.
  - **AAA Custom GLSL Spell & Ground Trap VFX**:
    - **Boiling Toxic Acid & Molten Lava Puddles (`createLiquidPoolMaterial`)**: Custom GLSL domain-warped fluid shader powered by Gemini's hand-painted irregular splash texture (`vfx_acid_pool.jpg`), layered with 7 swelling-and-popping 3D translucent bubbles, expanding liquid ripples, and 6 rising volumetric toxic fume billboards.
    - **Rupture Spikes**: 7 glowing 3D crystal spikes erupting from ground telegraphs with 8 flying parabolic shattered-rock debris chunks and knock-up root.
    - **Shadow Snare Traps**, **Crackling Rift Fissure Pillars**, **double-layer white-hot weapon slashes**, and **comet-tail energy projectiles**.
- **Classic Vintage MOBA Loading Screen**: Split Rift-vs-Void Gemini backdrop (`loading_bg.jpg`), vertical champion card with summoner spell icons, uneven green loading bar (`0% → 100%`), `PING: 18 ms`, metallic `VS` emblem, 4 objective/boss cards, rotating Rift tips, and instant click/`SPACE` skip.
- **8-Room Procedural Rift Floor (≤ 3:00 Runs)**: Fountain & Shopkeeper, Minion Lane (3 escalating waves + Siege), Crimson Camp (Red Buff), Azure Camp (Blue Buff), Jungle Crossroads (Krugs, Raptors, Murkwolves), Outer Turret, Inferno Drake Pit (Dragon Soul), and Void Nest Final Boss.
- **Accessible Keyboard-Only Controls (Booth-Ready)**:
  - `WASD` / Arrow Keys: Move, kite around 3D rocks, conceal inside 22-blade swaying LoL-style stealth Bushes
  - `AUTO`: Automatic Brotato-style lock-on attacks & magnetic gold coin vacuum
  - `Q`: Signature Skill | `R`: Ultimate (cooldown refund on kills) | `SPACE`/`F`: **Flash** blink | `B`: **18-Item Recipe Shop** / **1.1s Recall**
  - `1`/`2`/`3`: Draft from **24 Rune Augments** (`R` free reroll)
- **Event Booth Mode**: Deterministic Event Seeds, Live 3D Attract Mode, 3-Letter Arcade Leaderboard, one-click **PNG Broadcast Score Card Export**, and instant **EN / 中文** toggle.

---

## Quick Start (JetBrains WebStorm / IntelliJ IDEA)

Pre-configured `.idea/runConfigurations/` included (`Dev Server (Vite)`, `Unit Tests (Vitest)`, `Production Build`):

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # Vitest unit tests (12/12 passing)
npm run build   # Strict TypeScript check + production bundle (~49.7 MB)
```

## Architecture & JetBrains Workflow

- **Simulation / Rendering Decoupling**: Deterministic game loop (`src/game/engine.ts`), seeded PRNG (`rng.ts`), map generator (`mapgen.ts`), and stat/recipe calculator (`stats.ts`) are completely decoupled from `Three.js` (`renderer3d.ts`, `models3d.ts`) and React HUD (`src/components/`), enabling fast sub-second Vitest verification inside JetBrains WebStorm / IntelliJ IDEA.
- **JetBrains Integration**: Uses WebStorm / IntelliJ IDEA run configurations (`.idea/runConfigurations/`) for one-click Vite dev server, Vitest test runner, and strict `tsc --noEmit && vite build` validation.

## About the Builder

Designed and engineered by a **Level 388** veteran MOBA player who peaked at **Grandmaster (267 LP, 52% WR over 456 Solo/Duo games)** and earned the **Arena God (`斗魂竞技场之神`)** augment mastery title. Those years of high-elo kiting, Flash spacing, objective timing, and augment synergy theorycrafting directly inspired **LANEBREAKER**'s fast 2× combat tempo, 24 Rune Augments, Fountain recipe shop, and 100% original-IP booth gameplay.

## Licensing & Compliance

- Source code, GLSL shaders & procedural SFX: [MIT License](./LICENSE) — 100% original champion/monster/item/augment names and artwork, compliant with Riot Games General Developer Policies.
- 3D Character, Dungeon & Monster GLB assets: [KayKit](https://github.com/KayKit-Game-Assets) and [Quaternius](https://quaternius.com) under **CC0 1.0 Universal (Public Domain)**.
- Arena floor, additive magic circles, slash/poison splash textures, icon atlases, loading backdrop & portraits: Original AI-generated assets powered by Gemini image generation.
