import { RefreshCw, Sparkles } from 'lucide-react';
import type { AugmentDef, Lang, PlayerStats, StatMods } from '../game/types';
import { AtlasIcon, AUGMENT_ICON_MAP, SKILL_ICON_MAP } from './AtlasIcon';

interface AugmentModalProps {
  lang: Lang;
  choices: AugmentDef[];
  rerollsLeft: number;
  stats: PlayerStats;
  onPick: (id: string) => void;
  onReroll: () => void;
}

function formatMods(mods: StatMods, zh: boolean): string {
  const parts: string[] = [];
  if (mods.ad) parts.push(`+${mods.ad} AD`);
  if (mods.ap) parts.push(`+${mods.ap} AP`);
  if (mods.maxHp) parts.push(`+${mods.maxHp} HP`);
  if (mods.regen) parts.push(`+${mods.regen} ${zh ? '回血/s' : 'HP/s'}`);
  if (mods.attackSpeedPct) parts.push(`+${Math.round(mods.attackSpeedPct * 100)}% AS`);
  if (mods.moveSpeedPct) parts.push(`+${Math.round(mods.moveSpeedPct * 100)}% ${zh ? '移速' : 'MS'}`);
  if (mods.moveSpeed) parts.push(`+${mods.moveSpeed} ${zh ? '移速' : 'MS'}`);
  if (mods.armor) parts.push(`+${mods.armor} ${zh ? '护甲' : 'ARM'}`);
  if (mods.crit) parts.push(`+${Math.round(mods.crit * 100)}% ${zh ? '暴击' : 'CRIT'}`);
  if (mods.critDmg) parts.push(`+${Math.round(mods.critDmg * 100)}% ${zh ? '暴伤' : 'CDMG'}`);
  if (mods.lifesteal) parts.push(`+${Math.round(mods.lifesteal * 100)}% ${zh ? '吸血' : 'LS'}`);
  if (mods.abilityHaste) parts.push(`+${mods.abilityHaste} ${zh ? '技能急速' : 'AH'}`);
  if (mods.range) parts.push(`+${mods.range} ${zh ? '射程' : 'RNG'}`);
  if (mods.goldGain) parts.push(`+${Math.round(mods.goldGain * 100)}% ${zh ? '金币' : 'GOLD'}`);
  if (mods.dmgAmp) parts.push(`+${Math.round(mods.dmgAmp * 100)}% ${zh ? '全伤害' : 'DMG'}`);
  return parts.join(' • ') || (zh ? '特殊强化' : 'SPECIAL');
}

export function AugmentModal({ lang, choices, rerollsLeft, stats, onPick, onReroll }: AugmentModalProps) {
  const zh = lang === 'zh';

  const tierText = (t: AugmentDef['tier']) => {
    if (t === 'prismatic') return zh ? '棱彩 · PRISMATIC' : 'PRISMATIC';
    if (t === 'gold') return zh ? '金阶 · GOLD' : 'GOLD';
    return zh ? '银阶 · SILVER' : 'SILVER';
  };

  return (
    <div className="overlay solid">
      <div className="brand-tag">
        <Sparkles size={13} />
        <span>{zh ? '房间清空 • 海克斯符文强化三选一' : 'ROOM CLEARED • SELECT A RUNE AUGMENT'}</span>
      </div>

      <h2 style={{ fontFamily: "'Cinzel', serif", fontSize: 28, fontWeight: 700, color: '#F0E6D2' }}>
        {zh ? '选择一个符文强化与属性加成' : 'CHOOSE YOUR RUNE AUGMENT'}
      </h2>

      <div className="aug-grid">
        {choices.map((aug, idx) => {
          const iconRef = AUGMENT_ICON_MAP[aug.id] ?? SKILL_ICON_MAP.auto;
          const border = aug.tier === 'prismatic' ? '#C084FC' : aug.tier === 'gold' ? '#F59E0B' : '#94A3B8';

          return (
            <button key={aug.id} className={`aug-card ${aug.tier}`} onClick={() => onPick(aug.id)} type="button">
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <span
                    style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '2px 9px',
                      borderRadius: 3,
                      background:
                        aug.tier === 'prismatic'
                          ? 'rgba(168,85,247,0.34)'
                          : aug.tier === 'gold'
                            ? 'rgba(245,158,11,0.28)'
                            : 'rgba(148,163,184,0.24)',
                      color: aug.tier === 'prismatic' ? '#F5D0FE' : aug.tier === 'gold' ? '#FDE68A' : '#E2E8F0'
                    }}
                  >
                    {tierText(aug.tier)}
                  </span>
                  <span className="hk-badge">[{idx + 1}]</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                  <AtlasIcon icon={iconRef} size={46} borderColor={border} rounded={8} />
                  <strong style={{ fontFamily: "'Cinzel', serif", fontSize: 18, color: '#FFFFFF' }}>
                    {aug.name[lang]}
                  </strong>
                </div>

                <p style={{ fontSize: 13, color: '#CBD5E1', lineHeight: 1.48 }}>{aug.desc[lang]}</p>
              </div>

              <div
                style={{
                  padding: '7px 10px',
                  borderRadius: 5,
                  background: 'rgba(0, 174, 239, 0.14)',
                  border: '1px solid rgba(124, 232, 255, 0.32)',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: '#7CE8FF'
                }}
              >
                {formatMods(aug.mods, zh)}
              </div>
            </button>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 16,
          width: '100%',
          maxWidth: 860,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap'
        }}
      >
        <div
          style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 12,
            color: '#94A3B8',
            display: 'flex',
            gap: 12
          }}
        >
          <span>AD {stats.ad}</span>
          <span>AP {stats.ap}</span>
          <span style={{ color: '#FACC15' }}>AS {stats.attackSpeed}</span>
          <span>HP {stats.maxHp}</span>
          <span>ARM {stats.armor}</span>
          <span>AH {stats.abilityHaste}</span>
        </div>

        <button
          className="btn-ghost"
          onClick={onReroll}
          disabled={rerollsLeft <= 0}
          style={{ opacity: rerollsLeft > 0 ? 1 : 0.45 }}
          type="button"
        >
          <RefreshCw size={14} />
          <span>{zh ? `免费刷新 [R] (${rerollsLeft})` : `REROLL [R] (${rerollsLeft})`}</span>
        </button>
      </div>
    </div>
  );
}
