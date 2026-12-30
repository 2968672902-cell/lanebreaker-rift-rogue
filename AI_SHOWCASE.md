# JetBrains WebStorm & AI Development Showcase — LANEBREAKER (Category 3)

This document details how we combined **JetBrains WebStorm** with **AI-assisted development (Google Gemini)** to design, build, test, and ship **LANEBREAKER**, a sub-3-minute 3D WebGL Rift roguelike built for the **Cloud9 × JetBrains: Sky's The Limit Hackathon (Category 3: Event Mini-Game)**.

---

## 1. Architecture & JetBrains WebStorm Workflow

Because a 3-minute esports booth game must feel rock-solid at 60 FPS while remaining easy to rebalance rapidly, we structured `LANEBREAKER` in **JetBrains WebStorm** with strict separation between deterministic simulation, 3D PBR rendering, and HUD overlays:

- **Deterministic 60Hz Core (`src/game/engine.ts`, `src/game/rng.ts`, `src/game/mapgen.ts`, `src/game/stats.ts`)**: Pure TypeScript game loop, Mulberry32 seeded Event Floor RNG, 8-room procedural Rift dungeon generator, 18-item MOBA recipe crafting engine, 24 Rune Augment effects, and enemy/boss AI state machines.
- **3D PBR + GLSL Renderer (`src/game/renderer3d.ts`, `src/game/models3d.ts`)**: Three.js `ACESFilmicToneMapping`, `UnrealBloomPass`, procedural `PMREMGenerator` HDR environment reflections, Sobel-derived normal/roughness floor maps, 25 CC0 skeletal/sculpted 3D GLB models (KayKit & Quaternius), and custom GLSL domain-warped liquid shaders (`createLiquidPoolMaterial`) for boiling acid puddles and molten lava hazards.
- **Hextech MOBA HUD (`src/components/`)**: Classic vintage MOBA loading screen (`LoadingScreen.tsx`), 3-champion selection, Fountain Shop modal, Rune Augment draft cards, live Rift minimap, 3-letter booth leaderboard, and one-click PNG Score Card export (`EN / 中文`).

### Reproducible `.idea/runConfigurations/`
We committed three one-click WebStorm run configurations directly into the repository so any teammate or judge opening the folder in JetBrains WebStorm / IntelliJ IDEA can launch, test, and build immediately:

| Run Configuration | File | Purpose |
|---|---|---|
| **Dev Server (Vite)** | `.idea/runConfigurations/Dev_Server__Vite_.xml` | Instant HMR on `http://localhost:5173` for live shader, 3D model, and combat-feel iteration |
| **Unit Tests (Vitest)** | `.idea/runConfigurations/Unit_Tests__Vitest_.xml` | Runs the decoupled 12-test Vitest simulation suite verifying seeded determinism, recipe crafting, room progression, and boss balance |
| **Production Build** | `.idea/runConfigurations/Production_Build.xml` | Executes strict `tsc --noEmit && vite build` verification before GitHub Pages deployment |

### Where JetBrains WebStorm Made the Biggest Difference
1. **Strict TypeScript Refactoring Across Simulation & Renderer**: When expanding our enemy roster from simple shapes to 25 animated CC0 3D models (`Dragon.glb`, `Velociraptor.glb`, `Spider.glb`, `SiegeCannon.glb`, `ArcaneTurret.glb`) and adding ground-hazard entities (erupting Cho'Gath-style crystal spikes and boiling GLSL acid pools), WebStorm's instant type-narrowing diagnostics caught discriminated-union exhaustiveness gaps across `engine.ts` and `renderer3d.ts` before runtime.
2. **Integrated Vitest Verification Loop**: Running `.idea/runConfigurations/Unit_Tests__Vitest_.xml` right inside the IDE after every balance pass (2× auto-attack tempo, `+320g–+560g` room-clear bounties, 19,500 HP 2-phase Void Leviathan Boss tuning) ensured deterministic Event Seeds and recipe combinations never regressed (`12/12` passing).
3. **Inline Code Inspections on Custom GLSL & State Code**: Navigating tightly coupled combat timers, projectile trails, and React HUD props with WebStorm's Go-to-Definition and Find Usages kept iteration speed high across a ~49.7 MB WebGL project.

---

## 2. How AI (Google Gemini) Accelerated Visual Polish & Iteration

We leveraged **Google Gemini** selectively where generative workflows pair cleanly with human-guided engineering in WebStorm:

- **100% Original Painted Game Art (Zero Riot IP)**: Used Gemini image generation to craft bespoke game assets that fit a MOBA event booth while staying 100% original—including the vintage Rift-vs-Void loading screen backdrop (`public/textures/loading_bg.jpg`), custom skill/item/augment icon atlases (`atlas_skills.jpg`, `atlas_items.jpg`), painted floor cobble tiles, and irregular organic acid-puddle textures (`vfx_acid_pool.jpg`) fed directly into our custom GLSL fragment shader.
- **Shader & Combat Feel Prototyping**: Iterated on domain-warped boiling caustic math (`createLiquidPoolMaterial`) to solve WebGL `UnrealBloomPass` white-out on overlapping additive acid pools, producing dark viscous pools with bright animated caustic veins, 3D popping bubbles, surface ripples, and rising toxic fumes.
- **Automated Visual QA & Demo Capture**: Validated live WebGL rendering, HUD legibility, and 60Hz combat pacing against production builds before shipping to GitHub Pages.

---

## 3. Verification & Live Links

- **Live Playable Build (GitHub Pages)**: https://2968672902-cell.github.io/lanebreaker-rift-rogue/
- **Public GitHub Repository**: https://github.com/2968672902-cell/lanebreaker-rift-rogue
- **≤ 3-Minute Demo Video (YouTube)**: https://youtu.be/m_lqH4jCA0k
- **License**: MIT License (code & shaders) + CC0 1.0 Public Domain (KayKit & Quaternius 3D models)
