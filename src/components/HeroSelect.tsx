import { useEffect, useRef } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { HERO_ORDER, HEROES } from '../game/data/heroes';
import { getSprite, type SpriteKey } from '../game/sprites';
import type { HeroId, Lang } from '../game/types';
import { AtlasIcon, getHeroSkillIcon, SKILL_ICON_MAP } from './AtlasIcon';

interface HeroSelectProps {
  lang: Lang;
  selected: HeroId;
  seed: string;
  spriteVersion: number;
  onSelect: (id: HeroId) => void;
  onDeploy: () => void;
  onBack: () => void;
}

function SpriteThumb({ spriteKey, fallbackColor, letter, version }: { spriteKey: SpriteKey; fallbackColor: string; letter: string; version: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    const sp = getSprite(spriteKey);
    if (sp) {
      const scale = Math.min(c.width / sp.w, c.height / sp.h);
      const w = sp.w * scale;
      const h = sp.h * scale;
      ctx.drawImage(sp.canvas, (c.width - w) / 2, (c.height - h) / 2, w, h);
    } else {
      ctx.fillStyle = fallbackColor;
      ctx.beginPath();
      ctx.arc(c.width / 2, c.height / 2, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#07101C';
      ctx.font = '700 20px "Cinzel", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(letter, c.width / 2, c.height / 2);
    }
  }, [spriteKey, fallbackColor, letter, version]);

  return (
    <div className="hero-portrait">
      <canvas ref={ref} width={54} height={54} />
    </div>
  );
}

export function HeroSelect({ lang, selected, seed, spriteVersion, onSelect, onDeploy, onBack }: HeroSelectProps) {
  const zh = lang === 'zh';

  return (
    <div className="overlay solid">
      <div className="brand-tag">
        <span>{zh ? `选择出战英雄 • 种子 ${seed}` : `CHAMPION SELECT • SEED ${seed}`}</span>
      </div>
      <h2 style={{ fontFamily: "'Cinzel', serif", fontSize: 27, fontWeight: 700, color: '#F0E6D2' }}>
        {zh ? '锁定你的英雄（2× 极速攻速 · 500 金币泉水起手）' : 'LOCK IN YOUR CHAMPION (2× HIGH-TEMPO COMBAT • 500g)'}
      </h2>

      <div className="hero-grid">
        {HERO_ORDER.map((id, idx) => {
          const h = HEROES[id];
          return (
            <button
              key={id}
              className={`hero-card ${selected === id ? 'active' : ''}`}
              onClick={() => onSelect(id)}
              onDoubleClick={() => {
                onSelect(id);
                onDeploy();
              }}
              type="button"
            >
              <div className="hero-portrait-row">
                <SpriteThumb spriteKey={h.sprite} fallbackColor={h.color} letter={h.name.en[0]} version={spriteVersion} />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontFamily: "'Cinzel', serif", fontSize: 18, color: h.color }}>{h.name[lang]}</strong>
                    <span className="hk-badge">[{idx + 1}]</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#F0E6D2', fontWeight: 600 }}>{h.title[lang]}</div>
                  <div style={{ fontSize: 11, color: '#94A3B8' }}>{h.role[lang]}</div>
                </div>
              </div>

              <div className="skill-card">
                <AtlasIcon icon={SKILL_ICON_MAP.auto} size={34} borderColor="#38BDF8" />
                <div style={{ flex: 1 }}>
                  <div className="skill-head">
                    <span>{zh ? '自动普攻 / 被动' : 'Auto-Attack'}</span>
                    <span className="hk-badge">AUTO</span>
                  </div>
                  <div style={{ color: '#cbd5e1' }}>{h.passive[lang]}</div>
                </div>
              </div>

              <div className="skill-card">
                <AtlasIcon icon={getHeroSkillIcon(id, 'q')} size={34} borderColor="#C8AA6E" />
                <div style={{ flex: 1 }}>
                  <div className="skill-head">
                    <span>{h.q.name[lang]}</span>
                    <span className="hk-badge">Q · {h.q.cooldown}s</span>
                  </div>
                  <div style={{ color: '#cbd5e1' }}>{h.q.desc[lang]}</div>
                </div>
              </div>

              <div className="skill-card">
                <AtlasIcon icon={getHeroSkillIcon(id, 'r')} size={34} borderColor="#C084FC" />
                <div style={{ flex: 1 }}>
                  <div className="skill-head">
                    <span>{h.r.name[lang]}</span>
                    <span className="hk-badge">R · {h.r.cooldown}s</span>
                  </div>
                  <div style={{ color: '#cbd5e1' }}>{h.r.desc[lang]}</div>
                </div>
              </div>

              <div
                style={{
                  marginTop: 'auto',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: 4,
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 10.5,
                  color: '#cbd5e1',
                  paddingTop: 4
                }}
              >
                <span>HP {h.base.maxHp}</span>
                <span>AD {h.base.ad}</span>
                <span style={{ color: '#FACC15' }}>AS {h.base.attackSpeed}</span>
                <span>ARM {h.base.armor}</span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="cta-row" style={{ marginTop: 15 }}>
        <button className="btn-ghost" onClick={onBack} type="button">
          <ArrowLeft size={16} />
          <span>{zh ? '返回' : 'BACK'}</span>
        </button>
        <button className="btn-gold" onClick={onDeploy} type="button">
          <Play size={17} fill="currentColor" />
          <span>{zh ? '锁定英雄，进入泉水 (ENTER)' : 'LOCK IN & START (ENTER)'}</span>
        </button>
      </div>
    </div>
  );
}
