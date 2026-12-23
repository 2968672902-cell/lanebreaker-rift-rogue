import { useState } from 'react';
import { Download, RotateCcw, Trophy, Users } from 'lucide-react';
import { HEROES } from '../game/data/heroes';
import { getItem } from '../game/data/items';
import type { HudSnapshot } from '../game/engine';
import { computeGrade, exportScoreCardPng, formatTime, type RunSummary } from '../game/leaderboard';
import type { Grade, Lang } from '../game/types';

interface ResultScreenProps {
  hud: HudSnapshot;
  lang: Lang;
  onSaveScore: (tag: string, grade: Grade) => void;
  onPlayAgain: () => void;
  onSwitchHero: () => void;
  onLeaderboard: () => void;
}

export function ResultScreen({ hud, lang, onSaveScore, onPlayAgain, onSwitchHero, onLeaderboard }: ResultScreenProps) {
  const zh = lang === 'zh';
  const victory = hud.phase === 'victory';
  const hero = HEROES[hud.heroId];

  const summary: RunSummary = {
    score: hud.score,
    timeSeconds: hud.elapsedSeconds,
    victory,
    kills: hud.kills,
    cs: hud.cs,
    roomsCleared: hud.roomsCleared,
    totalRooms: hud.rooms.length,
    goldEarned: hud.goldEarned,
    level: hud.level,
    damageDealt: hud.damageDealt,
    damageTaken: hud.damageTaken
  };
  const grade = computeGrade(summary);

  const [tag, setTag] = useState('C9P');
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    if (saved) return;
    onSaveScore(tag, grade);
    setSaved(true);
  };

  const handleExport = () => {
    exportScoreCardPng(
      tag || 'PLY',
      hero.name.en,
      hero.id,
      grade,
      summary,
      hud.seed,
      hud.augments.map((a) => a.name.en),
      hud.items.map((id) => getItem(id)?.name.en ?? id)
    );
  };

  return (
    <div className="overlay solid" style={{ zIndex: 40 }}>
      <div className="result-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
          <div>
            <div className="brand-tag" style={{ marginBottom: 6 }}>
              <span>
                {hero.name[lang]} LV.{hud.level} • SEED {hud.seed}
              </span>
            </div>
            <h2
              style={{
                fontFamily: "'Cinzel', serif",
                fontSize: 32,
                fontWeight: 900,
                color: victory ? '#F0E6D2' : '#FDA4AF'
              }}
            >
              {victory
                ? zh
                  ? '胜利 · 虚空巨兽已伏诛！'
                  : 'VICTORY — VOID LEVIATHAN SLAIN!'
                : hud.timeRemaining <= 0
                  ? zh
                    ? '时间耗尽 · 3 分钟试炼结束'
                    : 'TIME UP — 3-MINUTE LIMIT REACHED'
                  : zh
                    ? '阵亡 · 再来一局重返峡谷！'
                    : 'DEFEAT — RUN IT BACK!'}
            </h2>
          </div>

          <div
            style={{
              minWidth: 82,
              padding: '8px 14px',
              borderRadius: 10,
              background: grade === 'S+' ? 'linear-gradient(135deg,#f59e0b,#f43f5e)' : 'rgba(0,174,239,0.22)',
              border: '1.5px solid #C8AA6E',
              textAlign: 'center'
            }}
          >
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: '#FDE68A' }}>GRADE</div>
            <div style={{ fontFamily: "'Cinzel', serif", fontSize: 36, fontWeight: 900, lineHeight: 1 }}>{grade}</div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginTop: 14 }}>
          {[
            { label: zh ? '最终得分' : 'FINAL SCORE', value: hud.score.toLocaleString(), color: '#7CE8FF' },
            { label: zh ? '通关用时' : 'RUN TIME', value: formatTime(hud.elapsedSeconds), color: '#F8FAFC' },
            { label: zh ? '房间 / 补刀' : 'ROOMS / CS', value: `${hud.roomsCleared}/${hud.totalCombatRooms} • ${hud.cs}`, color: '#FACC15' },
            { label: zh ? '总经济' : 'GOLD EARNED', value: `${hud.goldEarned}g`, color: '#FDE68A' }
          ].map((s) => (
            <div
              key={s.label}
              style={{
                padding: '10px 12px',
                borderRadius: 9,
                background: 'rgba(15, 25, 42, 0.9)',
                border: '1px solid rgba(200, 170, 110, 0.25)'
              }}
            >
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10.5, color: '#94A3B8' }}>{s.label}</div>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 20, fontWeight: 700, color: s.color, marginTop: 4 }}>
                {s.value}
              </div>
            </div>
          ))}
        </div>

        {/* Build & Augments Recap */}
        <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div style={{ padding: '9px 12px', borderRadius: 8, background: 'rgba(15, 25, 42, 0.78)', border: '1px solid rgba(148,163,184,0.2)' }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10.5, color: '#C8AA6E', marginBottom: 5 }}>
              {zh ? '符文强化' : 'RUNE AUGMENTS'}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 12 }}>
              {hud.augments.length === 0 ? (
                <span style={{ color: '#64748B' }}>—</span>
              ) : (
                hud.augments.map((a) => (
                  <span key={a.id} style={{ padding: '2px 7px', borderRadius: 5, background: 'rgba(0,174,239,0.18)', color: '#E2E8F0' }}>
                    {a.icon} {a.name[lang]}
                  </span>
                ))
              )}
            </div>
          </div>

          <div style={{ padding: '9px 12px', borderRadius: 8, background: 'rgba(15, 25, 42, 0.78)', border: '1px solid rgba(148,163,184,0.2)' }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10.5, color: '#C8AA6E', marginBottom: 5 }}>
              {zh ? '最终装备' : 'FINAL ITEMS'}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 12 }}>
              {hud.items.length === 0 ? (
                <span style={{ color: '#64748B' }}>—</span>
              ) : (
                hud.items.map((id, i) => {
                  const it = getItem(id);
                  return (
                    <span key={`${id}-${i}`} style={{ padding: '2px 7px', borderRadius: 5, background: 'rgba(200,170,110,0.16)', color: it?.color ?? '#F8FAFC' }}>
                      {it ? `${it.icon} ${it.name[lang]}` : id}
                    </span>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Arcade Tag & Export */}
        <div
          style={{
            marginTop: 14,
            padding: '10px 12px',
            borderRadius: 9,
            background: 'rgba(15, 25, 42, 0.9)',
            border: '1px solid rgba(200, 170, 110, 0.28)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: '#CBD5E1' }}>
              {zh ? '3 字母代号:' : '3-LETTER TAG:'}
            </span>
            <input
              className="seed-input"
              style={{ width: 70, textAlign: 'center', fontSize: 15, letterSpacing: '0.16em' }}
              maxLength={3}
              disabled={saved}
              value={tag}
              onChange={(e) => setTag(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              aria-label="3-letter tag"
            />
            <button className="btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }} onClick={handleSave} disabled={saved} type="button">
              <Trophy size={13} color="#FACC15" />
              <span>{saved ? (zh ? '已记录!' : 'SAVED!') : zh ? '保存成绩' : 'SAVE SCORE'}</span>
            </button>
          </div>

          <button className="btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }} onClick={handleExport} type="button">
            <Download size={13} />
            <span>{zh ? '导出战报卡片 PNG' : 'EXPORT PNG CARD'}</span>
          </button>
        </div>

        <div className="cta-row" style={{ marginTop: 16 }}>
          <button className="btn-gold" onClick={onPlayAgain} type="button">
            <RotateCcw size={16} />
            <span>{zh ? '再来一局' : 'PLAY AGAIN'}</span>
          </button>
          <button className="btn-ghost" onClick={onSwitchHero} type="button">
            <Users size={15} />
            <span>{zh ? '换英雄' : 'SWITCH HERO'}</span>
          </button>
          <button className="btn-ghost" onClick={onLeaderboard} type="button">
            <Trophy size={15} color="#FACC15" />
            <span>{zh ? '排行榜' : 'LEADERBOARD'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
