import { Trophy, X } from 'lucide-react';
import { HEROES } from '../game/data/heroes';
import { formatTime } from '../game/leaderboard';
import type { Lang, LeaderboardEntry } from '../game/types';

interface LeaderboardModalProps {
  lang: Lang;
  entries: LeaderboardEntry[];
  onClose: () => void;
}

export function LeaderboardModal({ lang, entries, onClose }: LeaderboardModalProps) {
  const zh = lang === 'zh';

  return (
    <div className="overlay solid" style={{ zIndex: 50 }}>
      <div className="result-card" style={{ maxHeight: '88%', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Trophy size={20} color="#FACC15" />
            <h2 style={{ fontFamily: "'Cinzel', serif", fontSize: 24, color: '#F0E6D2' }}>
              {zh ? 'LANEBREAKER 展台速通榜' : 'LANEBREAKER BOOTH LEADERBOARD'}
            </h2>
          </div>
          <button className="btn-ghost" style={{ padding: '6px 10px' }} onClick={onClose} type="button">
            <X size={16} />
          </button>
        </div>

        <table className="lb-table">
          <thead>
            <tr>
              <th>#</th>
              <th>{zh ? '代号' : 'TAG'}</th>
              <th>{zh ? '英雄' : 'HERO'}</th>
              <th>{zh ? '评级' : 'GRADE'}</th>
              <th>{zh ? '得分' : 'SCORE'}</th>
              <th>{zh ? '用时' : 'TIME'}</th>
              <th>SEED</th>
            </tr>
          </thead>
          <tbody>
            {entries.slice(0, 10).map((e, i) => (
              <tr key={e.id}>
                <td style={{ fontFamily: "'JetBrains Mono', monospace", color: i < 3 ? '#FACC15' : '#94A3B8' }}>{i + 1}</td>
                <td style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, color: '#FFF' }}>{e.tag}</td>
                <td style={{ color: HEROES[e.heroId]?.color ?? '#7CE8FF', fontWeight: 600 }}>
                  {HEROES[e.heroId]?.name[lang] ?? e.heroId}
                </td>
                <td style={{ fontFamily: "'Cinzel', serif", fontWeight: 700, color: e.grade === 'S+' ? '#FACC15' : '#7CE8FF' }}>
                  {e.grade}
                </td>
                <td style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, color: '#7CE8FF' }}>
                  {e.score.toLocaleString()}
                </td>
                <td style={{ fontFamily: "'JetBrains Mono', monospace" }}>{formatTime(e.timeSeconds)}</td>
                <td style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#94A3B8' }}>{e.seed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
