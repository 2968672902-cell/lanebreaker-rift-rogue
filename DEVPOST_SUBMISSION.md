# Devpost Submission Package — Category 3: Event Mini-Game

## Project Name
**LANEBREAKER — 3-Minute 3D Rift Roguelike**

## Tagline (Elevator Pitch)
A sub-3-minute 3D WebGL Rift roguelike built for Cloud9 event booths—fusing Binding of Isaac dungeon crawling, Brotato auto-combat, and MOBA macro.

## Track / Category
**Category 3: Event Mini-Game**

## Built With (Devpost Tags)
`typescript`, `react`, `three.js`, `webgl`, `glsl`, `vite`, `vitest`, `webstorm`, `jetbrains`, `gemini`, `html5`, `web-audio-api`

---

## Project Story (Copy & Paste into Devpost)

### Inspiration
Live esports booths at events like LCS, VCT, and GDC need mini-games that hook fans within 3 seconds, wrap up in **under 3 minutes** so queues keep moving, and spark immediate "one more run" leaderboard competition. As MOBA and roguelike fans, we wanted to distill the unmistakable thrill of a 35-minute Summoner's Rift match—shopping at the Fountain, contesting Red/Blue Buffs, ambushing from stealth Bushes, sieging the Outer Turret, claiming Dragon Soul, and battling a 2-phase Void Boss—into an explosive **≤ 3-minute 3D browser roguelike** with pure keyboard controls and 100% original IP.

### What it does
**LANEBREAKER** drops players into an 8-room procedural 3D Rift dungeon with a strict **3:00 countdown**:
- **3 Original Champions**: **VARRO** (Royal Lancer Vanguard), **CHENLAN** (Spirit Talisman Archer), and **ROAK** (Ember Chain Exorcist), each with Brotato-style auto-targeting attacks, magnetic gold pickup, a Signature Skill (`Q`), a kill-refunding Ultimate (`R`), and a `SPACE`/`F` **Flash** blink.
- **Classic Vintage MOBA Loading Screen**: Nostalgic split Rift-vs-Void loading screen with champion splash card, summoner spell icons, uneven green loading bar (`0% → 100%`), `PING: 18 ms`, metallic `VS` emblem, 4 objective boss cards, and rotating tips (instant skip via click/`SPACE`).
- **Real-Time 3D PBR Graphics & Custom GLSL Shaders**: Built with `Three.js` + `UnrealBloomPass` + procedural `PMREMGenerator` HDR IBL reflections, Sobel-derived stone floor normal/roughness maps, 25 CC0 skeletal/sculpted 3D models (KayKit & Quaternius), and custom GLSL domain-warped boiling acid & molten lava pool shaders with popping 3D bubbles, surface ripples, rising toxic fumes, and shattering ground-spike eruptions.
- **MOBA Macro & Roguelike Progression**: Press `B` in cleared rooms to **Recall** to the Fountain Shopkeeper and combine components across **18 recipe items**, draft from **24 Rune Augments** (Silver / Gold / Prismatic) after each room clear, earn generous room-clear gold bounties, and face an aggressive 2-phase **19,500 HP Void Leviathan Boss**.
- **Event Booth Ready**: Live 3D Attract Mode, deterministic Event Seeds, local 3-letter arcade leaderboard, one-click **PNG Broadcast Score Card Export**, and instant **EN / 中文** toggle.

### How we built it
We decoupled the deterministic 60Hz game simulation (`src/game/engine.ts`, seeded PRNG `rng.ts`, procedural dungeon generator `mapgen.ts`, and recipe/stat calculator `stats.ts`) completely from the Three.js WebGL PBR renderer (`renderer3d.ts`, `models3d.ts`) and React Hextech HUD (`src/components/`). Every room, trap, boss phase, and stat interaction is validated via unit tests in Vitest (`12/12` passing) and bundled into a zero-install browser experience (~49.7 MB total including 25 3D GLB models and Gemini-painted textures/icon atlases).

### How we used JetBrains Tools
- **JetBrains WebStorm / IntelliJ IDEA** served as our primary TypeScript + GLSL + React development environment.
- Committed **`.idea/runConfigurations/`** (`Dev Server (Vite)`, `Unit Tests (Vitest)`, `Production Build`) provide one-click reproducible workflows for running the 3D dev server, executing the decoupled Vitest simulation test suite, and running strict `tsc --noEmit && vite build` verification.
- WebStorm's TypeScript type-narrowing inspections, refactoring tools, and integrated Vitest runner let us iterate rapidly on combat balance, custom GLSL shader uniforms, and 3D skeletal animation state machines without regressions.

### Challenges we ran into
- **WebGL Bloom Over-Exposure & Organic Ground Hazards**: Naive additive circular meshes blew out to white when overlapping. We solved this by painting an irregular organic splash texture with Gemini and writing a custom GLSL domain-warped fragment shader (`createLiquidPoolMaterial`) that preserves dark viscous depth, animates boiling caustic veins, and prevents bloom white-out.
- **100% Original IP & Asset Compliance**: Ensuring zero Riot Games official names, models, art, or audio while delivering unmistakable MOBA tactical feel—achieved by combining original champion lore, CC0 KayKit/Quaternius 3D models, Gemini-generated textures, and procedural Web Audio SFX.
- **Pacing a Complete MOBA Arc into ≤ 3 Minutes**: Balancing 2× auto-attack tempo, room-clear gold bounties (`+320g–+560g`), and a threatening 19,500 HP 2-phase final boss so a full run feels intense and complete inside 180 seconds.

### About the Builder
Designed and built by a **Level 388** veteran MOBA player who peaked at **Grandmaster (267 LP, 52% win rate across 456 Solo/Duo games)** and earned the **Arena God (`斗魂竞技场之神`)** augment mastery title. Decades-deep instincts for kiting rhythm, Flash dodging, objective snowballing, and Prismatic/Gold/Silver augment synergies drove us to distill that unmistakable Rift thrill into a **100% original-IP**, sub-3-minute 3D event-booth roguelike.

### Licensing & Originality Compliance
- Code, GLSL shaders & Web Audio SFX: **MIT License** (`LICENSE`).
- 3D GLB models: **KayKit** & **Quaternius** (**CC0 1.0 Public Domain**).
- Painted textures, icon atlases & loading backdrop: **Original AI-generated assets** created with Gemini.

---

## ≤ 3-Minute Demo Video Script (2:30 Target)

- **0:00–0:20 — Hook & Booth Attract Mode**: Open `LANEBREAKER` title screen showing live 3D auto-combat in the background, Event Seed, and EN/中文 toggle. Click **ENTER RIFT**.
- **0:20–0:40 — Champion Select & Vintage Loading Screen**: Preview VARRO / CHENLAN / ROAK with painted skill icons. Lock in **VARRO** and show the nostalgic **Classic Vintage MOBA Loading Screen** (`PING: 18 ms`, green loading bar, metallic `VS`, 4 boss cards).
- **0:40–1:10 — Fountain Shopping & 3D Combat**: Buy a starter component at the 3D Shopkeeper (`B`), walk into **Minion Lane**, showcase auto-attacking, `Q` spear charge, `R` ultimate, `SPACE` Flash, PBR floor stone reflections, comet-trail projectiles, and the **custom GLSL boiling green acid puddle** with popping bubbles & fumes.
- **1:10–1:45 — Jungle Camps, Traps & Rune Augments**: Clear the room (`+320g` bounty) → pick a **Prismatic/Gold Rune Augment** → enter **Crimson Camp / Jungle Crossroads** → showcase animated CC0 `Velociraptor` Raptors, `Red Bramblebrute` erupting Cho'Gath-style 3D crystal spikes + shattered stone debris, Recall (`B`) to combine a Legendary item.
- **1:45–2:15 — Inferno Drake & Void Leviathan Boss**: Show the flying animated 3D `Dragon.glb` Inferno Drake, then enter **Void Nest** to battle the **Void Leviathan Boss** (Phase I spikes/acid → Phase II Enrage sweeping Void Gaze laser!).
- **2:15–2:30 — Victory Score Card & JetBrains Workflow**: Show Grade (`S/S+`), Leaderboard, one-click **PNG Score Card Export**, and a quick flash of `.idea/runConfigurations/` + `12/12` Vitest tests passing.
