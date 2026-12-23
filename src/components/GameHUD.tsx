import { useEffect, useRef } from 'react';
import { MAX_ITEMS } from '../game/constants';
import { HEROES } from '../game/data/heroes';
import { getItem } from '../game/data/items';
import { ROOM_INFO } from '../game/data/rooms';
import type { HudSnapshot } from '../game/engine';
import { formatClock } from '../game/leaderboard';
import { DIR_VEC } from '../game/mapgen';
import { getSprite } from '../game/sprites';
import type { Dir, Lang } from '../game/types';
import { AtlasIcon, AUGMENT_ICON_MAP, getHeroSkillIcon, ITEM_ICON_MAP, SKILL_ICON_MAP } from './AtlasIcon';

interface GameHUDProps {
  hud: HudSnapshot;
  lang: Lang;
  spriteVersion: number;
  onCastQ: () => void;
  onCastR: () => void;
  onCastFlash: () => void;
  onShopOrRecall: () => void;
}

export function GameHUD({ hud, lang, spriteVersion, onCastQ, onCastR, onCastFlash, onShopOrRecall }: GameHUDProps) {
  const zh = lang === 'zh';
  const hero = HEROES[hud.heroId];
  const portraitRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = portraitRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    const sp = getSprite(hero.sprite);
    if (sp) {
      const scale = Math.min(c.width / sp.w, c.height / sp.h);
      const w = sp.w * scale;
      const h = sp.h * scale;
      ctx.drawImage(sp.canvas, (c.width - w) / 2, (c.height - h) / 2, w, h);
    }
  }, [hero.sprite, spriteVersion]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpNext)) * 100));
  const majorPct = hud.majorMaxHp > 0 ? Math.max(0, Math.min(100, (hud.majorHp / hud.majorMaxHp) * 100)) : 0;

  // Compute SVG Isaac-style Minimap with corridor connections!
  const discovered = hud.rooms.filter((r) => r.discovered);
  const minX = Math.min(...discovered.map((r) => r.gx));
  const maxX = Math.max(...discovered.map((r) => r.gx));
  const minY = Math.min(...discovered.map((r) => r.gy));
  const maxY = Math.max(...discovered.map((r) => r.gy));
  const cellW = 28;
  const cellH = 21;
  const mapW = (maxX - minX + 1) * cellW + 8;
  const mapH = (maxY - minY + 1) * cellH + 8;

  return (
    <div className="hud-root">
      {/* Crimson Blood Vignette flash when taking heavy enemy damage! */}
      {hud.damageVignette > 0.02 && (
        <div
          className="hit-vignette"
          style={{ opacity: Math.min(0.88, hud.damageVignette * 0.9) }}
        />
      )}
      {/* TOP BAR */}
      <div className="hud-top">
        <div className="hud-panel" style={{ minWidth: 235 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div>
              <div style={{ fontFamily: "'Cinzel', serif", fontSize: 15, fontWeight: 700, color: '#F0E6D2' }}>
                {hud.roomTitle[lang]}
              </div>
              <div style={{ fontSize: 11, color: '#94A3B8' }}>{hud.roomObjective[lang]}</div>
            </div>
            <div className={`clock-val ${hud.timeRemaining <= 30 ? 'urgent' : ''}`}>
              {formatClock(hud.timeRemaining)}
            </div>
          </div>
          <div
            style={{
              marginTop: 5,
              display: 'flex',
              gap: 12,
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 11,
              color: '#cbd5e1'
            }}
          >
            <span>
              {zh ? '得分' : 'SCORE'} <strong style={{ color: '#7CE8FF' }}>{hud.score.toLocaleString()}</strong>
            </span>
            <span>
              CS <strong style={{ color: '#FACC15' }}>{hud.cs}</strong>
            </span>
            <span>
              {zh ? '房间' : 'ROOMS'} <strong>{hud.roomsCleared}/{hud.totalCombatRooms}</strong>
            </span>
          </div>
        </div>

        {/* Major Boss / Drake / Turret / Buff Elite HP Bar */}
        {hud.majorName && hud.majorMaxHp > 0 && (
          <div className="major-bar-wrap">
            <div
              style={{
                fontFamily: "'Cinzel', serif",
                fontSize: 13,
                fontWeight: 700,
                color: hud.majorPhase === 2 ? '#FDA4AF' : '#F0E6D2',
                letterSpacing: '0.06em'
              }}
            >
              {hud.majorName[lang]}
              {hud.majorPhase === 2 ? (zh ? ' · 二阶段狂暴' : ' — PHASE II') : ''}
            </div>
            <div className="major-bar-outer">
              <div className="major-bar-fill" style={{ width: `${majorPct}%` }} />
            </div>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#e2e8f0' }}>
              {Math.ceil(hud.majorHp)} / {hud.majorMaxHp}
            </div>
          </div>
        )}

        {/* Isaac-Style SVG Minimap with Connected Corridors */}
        <div className="minimap-box">
          <div
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 9.5,
              color: '#C8AA6E',
              marginBottom: 4,
              display: 'flex',
              justifyContent: 'space-between',
              gap: 10
            }}
          >
            <span>{zh ? '峡谷小地图' : 'RIFT MAP'}</span>
            <span>{hud.seed}</span>
          </div>

          <svg width={mapW} height={mapH} style={{ display: 'block' }}>
            {/* Draw corridor connectors between discovered rooms */}
            {discovered.map((r) =>
              (['e', 's'] as Dir[]).map((d) => {
                if (!r.doors[d]) return null;
                const [dx, dy] = DIR_VEC[d];
                const nb = discovered.find((o) => o.gx === r.gx + dx && o.gy === r.gy + dy);
                if (!nb) return null;
                const x1 = (r.gx - minX) * cellW + cellW / 2 + 4;
                const y1 = (r.gy - minY) * cellH + cellH / 2 + 4;
                const x2 = (nb.gx - minX) * cellW + cellW / 2 + 4;
                const y2 = (nb.gy - minY) * cellH + cellH / 2 + 4;
                return (
                  <line
                    key={`${r.id}-${d}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#C8AA6E"
                    strokeOpacity={0.55}
                    strokeWidth={3}
                  />
                );
              })
            )}
            {/* Draw discovered room nodes */}
            {discovered.map((r) => {
              const info = ROOM_INFO[r.type];
              const isCur = r.id === hud.currentRoomId;
              const rx = (r.gx - minX) * cellW + 7;
              const ry = (r.gy - minY) * cellH + 6;
              const fill = isCur ? '#00AEEF' : r.cleared ? '#166534' : '#1E293B';
              const stroke = isCur
                ? '#FFFFFF'
                : r.type === 'boss'
                  ? '#C084FC'
                  : r.type === 'drake'
                    ? '#FB923C'
                    : r.cleared
                      ? '#4ADE80'
                      : '#64748B';
              return (
                <g key={r.id}>
                  <rect x={rx} y={ry} width={22} height={15} rx={3} fill={fill} stroke={stroke} strokeWidth={1.5} />
                  <text
                    x={rx + 11}
                    y={ry + 11}
                    textAnchor="middle"
                    fill={isCur ? '#FFFFFF' : info.color}
                    fontSize={9.5}
                    fontWeight={700}
                  >
                    {info.icon}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Transient Room / Objective Banner */}
      {hud.bannerTimer > 0 && hud.bannerText.en && (
        <div className="room-banner">
          <div style={{ fontFamily: "'Cinzel', serif", fontSize: 20, fontWeight: 700, color: '#F0E6D2', letterSpacing: '0.06em' }}>
            {hud.bannerText[lang]}
          </div>
        </div>
      )}

      {/* BOTTOM HEXTECH MOBA SKILL, BUFF, AUGMENT & ITEM DOCK */}
      <div className="moba-dock">
        <div className="moba-core">
          {/* Champion Portrait Medallion + Buff Badges */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <div className="champ-badge" style={{ color: hero.color }}>
              <canvas ref={portraitRef} width={52} height={52} style={{ width: 50, height: 50, borderRadius: '50%' }} />
              <span className="champ-lv">{hud.level}</span>
            </div>
            <div style={{ display: 'flex', gap: 4, minHeight: 13 }}>
              {hud.buffs.red && (
                <span title={zh ? '红 Buff（灼烧+回血）' : 'Red Buff'} style={{ fontSize: 10, color: '#EF4444' }}>
                  ●
                </span>
              )}
              {hud.buffs.blue && (
                <span title={zh ? '蓝 Buff（急速+移速）' : 'Blue Buff'} style={{ fontSize: 10, color: '#38BDF8' }}>
                  ●
                </span>
              )}
              {hud.buffs.soul && (
                <span title={zh ? '炼狱龙魂（+15%全伤害）' : 'Inferno Soul'} style={{ fontSize: 10, color: '#F97316' }}>
                  ♨
                </span>
              )}
              {hud.hasReviveLeft && (
                <span title={zh ? '复活甲就绪' : 'Guardian Revive Ready'} style={{ fontSize: 10, color: '#FDE047' }}>
                  ✝
                </span>
              )}
              {hud.inBush && (
                <span style={{ fontSize: 9, fontFamily: "'JetBrains Mono', monospace", color: '#4ADE80', fontWeight: 700 }}>
                  {zh ? '隐匿' : 'BUSH'}
                </span>
              )}
            </div>
          </div>

          {/* Gemini Painted Skills Q, R, Flash, Recall + Segmented HP/XP Bars */}
          <div className="skill-bar-col">
            <div className="skill-row">
              <button
                className={`skill-btn ${hud.qCd > 0 ? 'cd' : ''}`}
                onClick={onCastQ}
                type="button"
                title={`${hero.q.name[lang]} — ${hero.q.desc[lang]}`}
              >
                <AtlasIcon icon={getHeroSkillIcon(hud.heroId, 'q')} size={48} borderColor="transparent" rounded={4} />
                <span className="skill-key">Q</span>
                {hud.qCd > 0 && <div className="cd-overlay">{hud.qCd.toFixed(1)}</div>}
              </button>

              <button
                className={`skill-btn ${hud.rCd > 0 ? 'cd' : ''}`}
                style={{ borderColor: '#C084FC' }}
                onClick={onCastR}
                type="button"
                title={`${hero.r.name[lang]} — ${hero.r.desc[lang]}`}
              >
                <AtlasIcon icon={getHeroSkillIcon(hud.heroId, 'r')} size={48} borderColor="transparent" rounded={4} />
                <span className="skill-key">R</span>
                {hud.rCd > 0 && <div className="cd-overlay">{hud.rCd.toFixed(1)}</div>}
              </button>

              <button
                className={`skill-btn ${hud.flashCd > 0 ? 'cd' : ''}`}
                style={{ borderColor: '#FACC15' }}
                onClick={onCastFlash}
                type="button"
                title={zh ? '闪现 [SPACE]' : 'Flash [SPACE]'}
              >
                <AtlasIcon icon={SKILL_ICON_MAP.flash} size={48} borderColor="transparent" rounded={4} />
                <span className="skill-key">SPC</span>
                {hud.flashCd > 0 && <div className="cd-overlay">{hud.flashCd.toFixed(1)}</div>}
              </button>

              <button
                className={`skill-btn ${hud.roomLocked ? 'cd' : ''}`}
                style={{ borderColor: '#38BDF8' }}
                onClick={onShopOrRecall}
                type="button"
                title={zh ? '回城 / 打开装备商店 [B]' : 'Recall / Open Shop [B]'}
              >
                <AtlasIcon icon={SKILL_ICON_MAP.recall} size={48} borderColor="transparent" rounded={4} />
                <span className="skill-key">{hud.inFountain || hud.nearShop ? 'SHOP' : 'B'}</span>
              </button>
            </div>

            <div className="hp-bar-track">
              <div className="hp-bar-fill" style={{ width: `${hpPct}%` }} />
              <div className="hp-bar-label">
                {hud.hp} / {hud.maxHp}
              </div>
            </div>
            <div className="xp-bar-track">
              <div className="xp-bar-fill" style={{ width: `${xpPct}%` }} />
            </div>
          </div>

          {/* 6-Slot Painted Item Inventory & Gold */}
          <div>
            <div className="inv-grid">
              {Array.from({ length: MAX_ITEMS }).map((_, idx) => {
                const id = hud.items[idx];
                const it = id ? getItem(id) : null;
                const ref = id ? ITEM_ICON_MAP[id] : undefined;
                return (
                  <div
                    key={idx}
                    className="inv-slot"
                    style={it ? { borderColor: it.color } : undefined}
                    title={it ? `${it.name[lang]} — ${it.desc[lang]}` : undefined}
                  >
                    {ref ? <AtlasIcon icon={ref} size={32} borderColor="transparent" rounded={4} /> : null}
                  </div>
                );
              })}
            </div>
            <div className="gold-pill">{hud.gold}g</div>
          </div>

          {/* Compact Combat Stats + Painted Augment Chips */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 10.5,
              color: '#94A3B8',
              minWidth: 118
            }}
          >
            <div>
              AD <strong style={{ color: '#F8FAFC' }}>{hud.stats.ad}</strong> · AP{' '}
              <strong style={{ color: '#C084FC' }}>{hud.stats.ap}</strong>
            </div>
            <div>
              AS <strong style={{ color: '#FACC15' }}>{hud.stats.attackSpeed}</strong> · CRT{' '}
              <strong style={{ color: '#FB7185' }}>{Math.round(hud.stats.crit * 100)}%</strong>
            </div>
            <div>
              ARM <strong style={{ color: '#38BDF8' }}>{hud.stats.armor}</strong> · AH{' '}
              <strong style={{ color: '#7CE8FF' }}>{hud.stats.abilityHaste}</strong>
            </div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
              {hud.augments.slice(-4).map((a) => {
                const ref = AUGMENT_ICON_MAP[a.id] ?? SKILL_ICON_MAP.auto;
                const border = a.tier === 'prismatic' ? '#C084FC' : a.tier === 'gold' ? '#F59E0B' : '#94A3B8';
                return (
                  <div key={a.id} title={`${a.name[lang]}: ${a.desc[lang]}`}>
                    <AtlasIcon icon={ref} size={22} borderColor={border} rounded={4} />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
