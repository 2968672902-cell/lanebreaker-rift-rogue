import { useCallback, useEffect, useRef, useState } from 'react';
import { Globe, Home, Volume2, VolumeX } from 'lucide-react';
import { AugmentModal } from './components/AugmentModal';
import { GameHUD } from './components/GameHUD';
import { HeroSelect } from './components/HeroSelect';
import { LeaderboardModal } from './components/LeaderboardModal';
import { LoadingScreen } from './components/LoadingScreen';
import { ResultScreen } from './components/ResultScreen';
import { ShopModal } from './components/ShopModal';
import { TitleScreen } from './components/TitleScreen';
import { sfx } from './game/audio';
import { H, W } from './game/constants';
import { GameEngine, type HudSnapshot, type InputState } from './game/engine';
import { loadLeaderboard, saveLeaderboardEntry } from './game/leaderboard';
import { assets3d } from './game/models3d';
import { Renderer3D } from './game/renderer3d';
import { getDailyEventSeed } from './game/rng';
import { loadAllSprites } from './game/sprites';
import type { Grade, HeroId, Lang, LeaderboardEntry } from './game/types';

type Screen = 'title' | 'hero_select' | 'loading' | 'game';

export default function App() {
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine>(new GameEngine('lancer', 'C9-ATTRACT', true));
  const keysRef = useRef<Set<string>>(new Set());
  const queuedQ = useRef(false);
  const queuedR = useRef(false);
  const queuedFlash = useRef(false);

  const [screen, setScreen] = useState<Screen>('title');
  const [lang, setLang] = useState<Lang>('en');
  const [muted, setMuted] = useState(false);
  const [seed, setSeed] = useState(() => getDailyEventSeed());
  const [selectedHero, setSelectedHero] = useState<HeroId>('lancer');
  const [spriteVersion, setSpriteVersion] = useState(0);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadLeaderboard());
  const [hud, setHud] = useState<HudSnapshot>(() => engineRef.current.getHudSnapshot());

  // Load KayKit 3D GLBs + Gemini 3D VFX textures + Gemini 2D champion portraits in parallel!
  useEffect(() => {
    void loadAllSprites(() => setSpriteVersion((v) => v + 1));
    void assets3d.loadAll();
  }, []);

  const beginLoading = useCallback((heroId: HeroId, runSeed: string) => {
    const clean = runSeed.trim().toUpperCase() || getDailyEventSeed();
    setSeed(clean);
    setSelectedHero(heroId);
    keysRef.current.clear();
    setShowLeaderboard(false);
    setScreen('loading');
  }, []);

  const startGame = useCallback((heroId: HeroId, runSeed: string) => {
    const clean = runSeed.trim().toUpperCase() || getDailyEventSeed();
    setSeed(clean);
    keysRef.current.clear();
    queuedQ.current = false;
    queuedR.current = false;
    queuedFlash.current = false;
    engineRef.current.initRun(heroId, clean, false);
    setHud(engineRef.current.getHudSnapshot());
    setScreen('game');
    setShowLeaderboard(false);
  }, []);

  const goHome = useCallback(() => {
    keysRef.current.clear();
    engineRef.current.initRun('lancer', 'C9-ATTRACT', true);
    setHud(engineRef.current.getHudSnapshot());
    setScreen('title');
    setShowLeaderboard(false);
  }, []);

  const syncHud = useCallback(() => {
    setHud(engineRef.current.getHudSnapshot());
  }, []);

  // Main 60 FPS Three.js 3D + Projected 2D Overlay Loop
  useEffect(() => {
    const webglCanvas = webglCanvasRef.current;
    if (!webglCanvas) return;
    const renderer3d = new Renderer3D(webglCanvas);

    let raf = 0;
    let last = performance.now();
    let hudTick = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const k = keysRef.current;
      const input: InputState = {
        up: k.has('KeyW') || k.has('ArrowUp'),
        down: k.has('KeyS') || k.has('ArrowDown'),
        left: k.has('KeyA') || k.has('ArrowLeft'),
        right: k.has('KeyD') || k.has('ArrowRight'),
        qPressed: queuedQ.current || k.has('KeyQ'),
        rPressed: queuedR.current || k.has('KeyR'),
        flashPressed: queuedFlash.current || k.has('Space') || k.has('KeyF')
      };
      queuedQ.current = false;
      queuedR.current = false;
      queuedFlash.current = false;

      engineRef.current.update(dt, input);

      const overlayCtx = overlayCanvasRef.current?.getContext('2d') ?? null;
      renderer3d.render(engineRef.current, dt, overlayCtx);

      hudTick += dt;
      if (hudTick >= 0.05) {
        hudTick = 0;
        setHud(engineRef.current.getHudSnapshot());
      }
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(raf);
      renderer3d.dispose();
    };
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (showLeaderboard && e.code === 'Escape') {
        setShowLeaderboard(false);
        return;
      }

      if (screen === 'hero_select') {
        if (e.code === 'Digit1') setSelectedHero('lancer');
        else if (e.code === 'Digit2') setSelectedHero('archer');
        else if (e.code === 'Digit3') setSelectedHero('exorcist');
        else if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          beginLoading(selectedHero, seed);
        } else if (e.code === 'Escape') {
          goHome();
        }
        return;
      }

      if (screen === 'game') {
        const eng = engineRef.current;
        if (eng.phase === 'augment') {
          if (e.code === 'Digit1' && eng.draftChoices[0]) {
            eng.selectAugment(eng.draftChoices[0].id);
            syncHud();
          } else if (e.code === 'Digit2' && eng.draftChoices[1]) {
            eng.selectAugment(eng.draftChoices[1].id);
            syncHud();
          } else if (e.code === 'Digit3' && eng.draftChoices[2]) {
            eng.selectAugment(eng.draftChoices[2].id);
            syncHud();
          } else if (e.code === 'KeyR') {
            eng.rerollAugments();
            syncHud();
          }
          return;
        }

        if (eng.phase === 'shop') {
          if (e.code === 'KeyB' || e.code === 'KeyP' || e.code === 'Escape') {
            eng.phase = 'playing';
            syncHud();
          }
          return;
        }

        if (eng.phase === 'playing') {
          if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
            e.preventDefault();
          }
          if (e.code === 'KeyB' || e.code === 'KeyP') {
            eng.toggleShopOrRecall();
            syncHud();
            return;
          }
          keysRef.current.add(e.code);
          if (e.code === 'KeyQ') queuedQ.current = true;
          if (e.code === 'KeyR') queuedR.current = true;
          if (e.code === 'Space' || e.code === 'KeyF') queuedFlash.current = true;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.code);
    const onBlur = () => keysRef.current.clear();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [screen, showLeaderboard, selectedHero, seed, beginLoading, goHome, syncHud]);

  const handleSaveScore = (tag: string, grade: Grade) => {
    const snap = engineRef.current.getHudSnapshot();
    setLeaderboard(
      saveLeaderboardEntry({
        tag,
        heroId: snap.heroId,
        score: snap.score,
        timeSeconds: snap.elapsedSeconds,
        victory: snap.phase === 'victory',
        grade,
        seed: snap.seed
      })
    );
  };

  return (
    <div className="app-shell">
      <div className="top-utility">
        {screen !== 'title' && (
          <button className="util-btn" onClick={goHome} type="button">
            <Home size={13} />
            <span>{lang === 'zh' ? '主页' : 'HOME'}</span>
          </button>
        )}
        <button className="util-btn" onClick={() => setLang((l) => (l === 'en' ? 'zh' : 'en'))} type="button">
          <Globe size={13} />
          <span>{lang === 'en' ? 'EN / 中文' : '中文 / EN'}</span>
        </button>
        <button
          className="util-btn"
          onClick={() => setMuted(sfx.toggleMute())}
          type="button"
        >
          {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          <span>{muted ? 'MUTE' : 'SFX'}</span>
        </button>
      </div>

      <div className="arena-frame">
        <canvas ref={webglCanvasRef} width={W} height={H} className="game-canvas" />
        <canvas ref={overlayCanvasRef} width={W} height={H} className="overlay-canvas" />

        {screen === 'title' && (
          <TitleScreen
            lang={lang}
            seed={seed}
            onSeedChange={setSeed}
            onPlay={() => setScreen('hero_select')}
            onLeaderboard={() => setShowLeaderboard(true)}
          />
        )}

        {screen === 'hero_select' && (
          <HeroSelect
            lang={lang}
            selected={selectedHero}
            seed={seed}
            spriteVersion={spriteVersion}
            onSelect={setSelectedHero}
            onDeploy={() => beginLoading(selectedHero, seed)}
            onBack={goHome}
          />
        )}

        {screen === 'loading' && (
          <LoadingScreen
            heroId={selectedHero}
            lang={lang}
            seed={seed}
            spriteVersion={spriteVersion}
            onComplete={() => startGame(selectedHero, seed)}
          />
        )}

        {screen === 'game' && (hud.phase === 'playing' || hud.phase === 'shop') && (
          <GameHUD
            hud={hud}
            lang={lang}
            spriteVersion={spriteVersion}
            onCastQ={() => {
              queuedQ.current = true;
            }}
            onCastR={() => {
              queuedR.current = true;
            }}
            onCastFlash={() => {
              queuedFlash.current = true;
            }}
            onShopOrRecall={() => {
              engineRef.current.toggleShopOrRecall();
              syncHud();
            }}
          />
        )}

        {screen === 'game' && hud.phase === 'augment' && (
          <AugmentModal
            lang={lang}
            choices={hud.draftChoices}
            rerollsLeft={hud.rerollsLeft}
            stats={hud.stats}
            onPick={(id) => {
              engineRef.current.selectAugment(id);
              syncHud();
            }}
            onReroll={() => {
              engineRef.current.rerollAugments();
              syncHud();
            }}
          />
        )}

        {screen === 'game' && hud.phase === 'shop' && (
          <ShopModal
            lang={lang}
            gold={hud.gold}
            inventory={hud.items}
            onBuy={(id) => {
              engineRef.current.buyItem(id);
              syncHud();
            }}
            onSell={(idx) => {
              engineRef.current.sellItem(idx);
              syncHud();
            }}
            onClose={() => {
              engineRef.current.phase = 'playing';
              syncHud();
            }}
          />
        )}

        {screen === 'game' && (hud.phase === 'victory' || hud.phase === 'defeat') && (
          <ResultScreen
            hud={hud}
            lang={lang}
            onSaveScore={handleSaveScore}
            onPlayAgain={() => startGame(selectedHero, seed)}
            onSwitchHero={() => setScreen('hero_select')}
            onLeaderboard={() => setShowLeaderboard(true)}
          />
        )}

        {showLeaderboard && (
          <LeaderboardModal lang={lang} entries={leaderboard} onClose={() => setShowLeaderboard(false)} />
        )}
      </div>
    </div>
  );
}
