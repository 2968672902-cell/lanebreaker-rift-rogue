import { Play, RefreshCw, Sparkles, Trophy } from 'lucide-react';
import { generateRandomSeed, getDailyEventSeed } from '../game/rng';
import type { Lang } from '../game/types';

interface TitleScreenProps {
  lang: Lang;
  seed: string;
  onSeedChange: (seed: string) => void;
  onPlay: () => void;
  onLeaderboard: () => void;
}

export function TitleScreen({ lang, seed, onSeedChange, onPlay, onLeaderboard }: TitleScreenProps) {
  const zh = lang === 'zh';

  return (
    <div className="overlay">
      <div className="brand-tag">
        <Sparkles size={13} />
        <span>CLOUD9 × JETBRAINS // EVENT MINI-GAME</span>
      </div>

      <h1 className="title-logo">LANEBREAKER</h1>
      <div
        style={{
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 13,
          letterSpacing: '0.22em',
          color: '#7CE8FF',
          fontWeight: 700,
          marginTop: 2
        }}
      >
        {zh ? '3 分钟峡谷肉鸽 · 补兵 · 刷野 · 推塔 · 斩龙' : '3-MINUTE RIFT ROGUELIKE • LANE • JUNGLE • TURRET • BOSS'}
      </div>

      <p className="title-sub">
        {zh
          ? '以撒式 8 房间峡谷地图 × 土豆兄弟自动攻击与金币吸附 × 24 种符文强化三选一 × 18 件装备合成商店。3 分钟内一路推塔打龙、击败虚空巨兽！'
          : 'Isaac-style 8-room Rift dungeon meets Brotato auto-combat, 24 Rune Augments, and an 18-item MOBA recipe shop. Push through lanes, jungle buffs, turret, and drake to slay the Void Leviathan under 3:00!'}
      </p>

      <div className="key-strip">
        <div className="key-pill">
          <kbd>WASD</kbd>
          <span>{zh ? '走位' : 'Move'}</span>
        </div>
        <div className="key-pill">
          <kbd>AUTO</kbd>
          <span>{zh ? '自动普攻' : 'Auto-Attack'}</span>
        </div>
        <div className="key-pill">
          <kbd>Q</kbd>
          <span>{zh ? '英雄技能' : 'Skill'}</span>
        </div>
        <div className="key-pill">
          <kbd>R</kbd>
          <span>{zh ? '终极技能' : 'Ultimate'}</span>
        </div>
        <div className="key-pill">
          <kbd>SPACE</kbd>
          <span>{zh ? '闪现' : 'Flash'}</span>
        </div>
        <div className="key-pill">
          <kbd>B</kbd>
          <span>{zh ? '回城 / 商店' : 'Recall / Shop'}</span>
        </div>
      </div>

      <div className="cta-row">
        <button className="btn-gold" onClick={onPlay} type="button">
          <Play size={18} fill="currentColor" />
          <span>{zh ? '进入峡谷 (选英雄)' : 'ENTER THE RIFT'}</span>
        </button>
        <button className="btn-ghost" onClick={onLeaderboard} type="button">
          <Trophy size={16} color="#FACC15" />
          <span>{zh ? '展台速通榜' : 'LEADERBOARD'}</span>
        </button>
      </div>

      <div className="seed-row">
        <span>{zh ? '地图种子 SEED:' : 'FLOOR SEED:'}</span>
        <input
          className="seed-input"
          value={seed}
          maxLength={12}
          onChange={(e) => onSeedChange(e.target.value.toUpperCase())}
          aria-label="Floor Seed"
        />
        <button className="mini-btn" onClick={() => onSeedChange(getDailyEventSeed())} type="button">
          {zh ? '今日赛种' : 'DAILY'}
        </button>
        <button className="mini-btn" onClick={() => onSeedChange(generateRandomSeed())} type="button" title="Random">
          <RefreshCw size={12} />
        </button>
      </div>
    </div>
  );
}
