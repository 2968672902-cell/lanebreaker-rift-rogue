import { useEffect, useRef, useState } from 'react';
import { HEROES } from '../game/data/heroes';
import { getSprite, type SpriteKey } from '../game/sprites';
import type { HeroId, Lang } from '../game/types';
import { AtlasIcon, SKILL_ICON_MAP } from './AtlasIcon';

interface LoadingScreenProps {
  heroId: HeroId;
  lang: Lang;
  seed: string;
  spriteVersion: number;
  onComplete: () => void;
}

const TIPS: Array<{ en: string; zh: string }> = [
  {
    en: 'DID YOU KNOW? Stepping into tall grass Bushes conceals you from distant minions and monsters!',
    zh: '峡谷小贴士：钻进草丛可以躲避远处小兵和野怪的视野，用来拉扯和反打！'
  },
  {
    en: 'DID YOU KNOW? Watch the ground! Erupting Rupture Spikes knock you up, and bubbling Acid Pools deal heavy damage over time.',
    zh: '峡谷小贴士：注意脚下预警！破土虚空尖刺会击飞禁锢，冒泡药剂潭踩上去会持续狂扣血！'
  },
  {
    en: 'DID YOU KNOW? Press B in any cleared room to Recall back to Fountain and combine cheap components into Legendaries!',
    zh: '峡谷小贴士：在任何已清空的房间按 B 都能快速回城，小件会自动折价合成传说成装！'
  },
  {
    en: 'DID YOU KNOW? Slay the Cinder Bramblebrute (Red), Arcane Crest Golem (Blue), and Inferno Drake before challenging the Void Leviathan!',
    zh: '峡谷小贴士：先拿红蓝 Buff 和炼狱龙魂，再去推外塔打虚空巨兽会轻松得多！'
  }
];

interface FoeCard {
  sprite: SpriteKey;
  en: string;
  zh: string;
  tag: string;
  accent: string;
}

const FOE_CARDS: FoeCard[] = [
  { sprite: 'jungle_red', en: 'BRAMBLEBRUTE', zh: '绯红荆棘树怪', tag: 'RED BUFF', accent: '#EF4444' },
  { sprite: 'minion_siege', en: 'SIEGE CANNON', zh: '攻城重炮车', tag: 'LANE WAVE', accent: '#E11D48' },
  { sprite: 'drake', en: 'INFERNO DRAKE', zh: '炼狱亚龙', tag: 'DRAGON SOUL', accent: '#F97316' },
  { sprite: 'boss_void', en: 'VOID LEVIATHAN', zh: '虚空纳什巨兽', tag: 'FINAL BOSS', accent: '#C084FC' }
];

function CardArtwork({ spriteKey, accent, version }: { spriteKey: SpriteKey; accent: string; version: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);

    const grad = ctx.createRadialGradient(c.width / 2, c.height * 0.42, 10, c.width / 2, c.height * 0.5, c.width * 0.72);
    grad.addColorStop(0, `${accent}44`);
    grad.addColorStop(1, '#050B14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, c.width, c.height);

    const sp = getSprite(spriteKey);
    if (sp) {
      const scale = Math.min((c.width * 0.88) / sp.w, (c.height * 0.86) / sp.h);
      const w = sp.w * scale;
      const h = sp.h * scale;
      ctx.drawImage(sp.canvas, (c.width - w) / 2, (c.height - h) / 2, w, h);
    }
  }, [spriteKey, accent, version]);

  return <canvas ref={ref} width={160} height={140} style={{ width: '100%', height: '100%', display: 'block' }} />;
}

export function LoadingScreen({ heroId, lang, seed, spriteVersion, onComplete }: LoadingScreenProps) {
  const zh = lang === 'zh';
  const hero = HEROES[heroId];
  const [pct, setPct] = useState(0);
  const [tipIdx] = useState(() => Math.floor(Math.random() * TIPS.length));
  const doneRef = useRef(false);

  useEffect(() => {
    const start = performance.now();
    const duration = 2350;
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Classic uneven MOBA loading curve (jumps at 28%, 64%, 92%, 100%)
      const eased = t < 0.25 ? t * 1.4 : t < 0.7 ? 0.35 + (t - 0.25) * 1.15 : 0.87 + (t - 0.7) * 0.44;
      const val = Math.min(100, Math.round(eased * 100));
      setPct(val);

      if (t >= 1) {
        if (!doneRef.current) {
          doneRef.current = true;
          window.setTimeout(onComplete, 260);
        }
        return;
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        if (!doneRef.current) {
          doneRef.current = true;
          onComplete();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [onComplete]);

  const base = import.meta.env.BASE_URL;
  const foePcts = [
    Math.min(100, Math.round(pct * 1.12)),
    Math.min(100, Math.round(pct * 0.96 + 4)),
    Math.min(100, Math.round(pct * 1.05)),
    Math.min(100, Math.round(pct * 0.92 + 8))
  ];

  return (
    <div
      className="vintage-loading"
      style={{
        backgroundImage: `linear-gradient(180deg, rgba(4, 10, 20, 0.72), rgba(4, 9, 18, 0.88)), url(${base}ui/loading_bg.jpg)`
      }}
      onClick={() => {
        if (!doneRef.current) {
          doneRef.current = true;
          onComplete();
        }
      }}
    >
      {/* Top Classic Header */}
      <div className="vl-header">
        <span style={{ color: '#7CE8FF' }}>CLOUD9 × JETBRAINS // RIFT PROTOCOL</span>
        <span style={{ color: '#C8AA6E' }}>SEED: {seed}</span>
        <span style={{ color: '#4ADE80' }}>PING: 18 ms</span>
      </div>

      {/* TOP ROW: Player's Vintage Champion Splash Card */}
      <div className="vl-hero-row">
        <div className="vl-card player-card">
          <div className="vl-card-art">
            <CardArtwork spriteKey={hero.sprite} accent={hero.color} version={spriteVersion} />
            <div className="vl-summoners">
              <AtlasIcon icon={SKILL_ICON_MAP.flash} size={24} borderColor="#C8AA6E" rounded={3} />
              <AtlasIcon icon={SKILL_ICON_MAP.recall} size={24} borderColor="#C8AA6E" rounded={3} />
            </div>
          </div>
          <div className="vl-card-meta">
            <div className="vl-champ-name" style={{ color: hero.color }}>
              {hero.name[lang]}
            </div>
            <div className="vl-champ-title">{hero.title[lang]}</div>
            <div className="vl-progress-row">
              <div className="vl-progress-bar">
                <div className="vl-progress-fill" style={{ width: `${pct}%` }} />
              </div>
              <span className="vl-pct">{pct}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* CENTER CLASSIC METALLIC VS CREST */}
      <div className="vl-vs-divider">
        <div className="vl-vs-line" />
        <div className="vl-vs-badge">VS</div>
        <div className="vl-vs-line" />
      </div>

      {/* BOTTOM ROW: 4 Rift Boss / Camp Vertical Cards */}
      <div className="vl-foes-row">
        {FOE_CARDS.map((foe, idx) => (
          <div key={foe.en} className="vl-card foe-card" style={{ borderColor: `${foe.accent}99` }}>
            <div className="vl-card-art foe-art">
              <CardArtwork spriteKey={foe.sprite} accent={foe.accent} version={spriteVersion} />
              <span className="vl-foe-tag" style={{ borderColor: foe.accent, color: foe.accent }}>
                {foe.tag}
              </span>
            </div>
            <div className="vl-card-meta compact">
              <div className="vl-foe-name">{zh ? foe.zh : foe.en}</div>
              <div className="vl-progress-row">
                <div className="vl-progress-bar foe">
                  <div className="vl-progress-fill foe" style={{ width: `${foePcts[idx]}%`, background: foe.accent }} />
                </div>
                <span className="vl-pct">{foePcts[idx]}%</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Classic Vintage Footer Tip */}
      <div className="vl-footer">
        <div className="vl-tip">{TIPS[tipIdx][lang]}</div>
        <div className="vl-skip">{zh ? '[点击屏幕或按 SPACE 立即跳过加载]' : '[CLICK OR PRESS SPACE TO SKIP]'}</div>
      </div>
    </div>
  );
}
