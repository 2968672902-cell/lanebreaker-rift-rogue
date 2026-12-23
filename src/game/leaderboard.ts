import type { Grade, HeroId, LeaderboardEntry } from './types';

const STORAGE_KEY = 'lanebreaker_rift_leaderboard_v2';

export interface RunSummary {
  score: number;
  timeSeconds: number;
  victory: boolean;
  kills: number;
  cs: number;
  roomsCleared: number;
  totalRooms: number;
  goldEarned: number;
  level: number;
  damageDealt: number;
  damageTaken: number;
}

const DEFAULT_ENTRIES: LeaderboardEntry[] = [
  {
    id: 'lb-1',
    tag: 'C9X',
    heroId: 'archer',
    score: 24850,
    timeSeconds: 138.4,
    victory: true,
    grade: 'S+',
    seed: 'C9-BOOTH',
    createdAt: 1766000001000
  },
  {
    id: 'lb-2',
    tag: 'JUN',
    heroId: 'lancer',
    score: 21400,
    timeSeconds: 152.7,
    victory: true,
    grade: 'S',
    seed: 'C9-BOOTH',
    createdAt: 1766000002000
  },
  {
    id: 'lb-3',
    tag: 'SKY',
    heroId: 'exorcist',
    score: 19320,
    timeSeconds: 164.2,
    victory: true,
    grade: 'A',
    seed: 'C9-BOOTH',
    createdAt: 1766000003000
  },
  {
    id: 'lb-4',
    tag: 'JET',
    heroId: 'lancer',
    score: 16890,
    timeSeconds: 173.9,
    victory: true,
    grade: 'A',
    seed: 'RIFT-99',
    createdAt: 1766000004000
  }
];

export function computeGrade(summary: RunSummary): Grade {
  if (!summary.victory) {
    if (summary.roomsCleared >= 6) return 'B';
    return 'C';
  }
  let pts = 0;
  if (summary.timeSeconds <= 145) pts += 3;
  else if (summary.timeSeconds <= 165) pts += 2;
  else pts += 1;

  if (summary.roomsCleared >= summary.totalRooms - 1) pts += 3;
  else if (summary.roomsCleared >= 5) pts += 2;
  else pts += 1;

  if (summary.damageTaken <= 450) pts += 2;
  else if (summary.damageTaken <= 900) pts += 1;

  if (summary.score >= 22000) pts += 2;
  else if (summary.score >= 17500) pts += 1;

  if (pts >= 9) return 'S+';
  if (pts >= 7) return 'S';
  if (pts >= 5) return 'A';
  return 'B';
}

export function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (a.victory !== b.victory) return a.victory ? -1 : 1;
    if (b.score !== a.score) return b.score - a.score;
    return a.timeSeconds - b.timeSeconds;
  });
}

export function loadLeaderboard(): LeaderboardEntry[] {
  if (typeof window === 'undefined') return [...DEFAULT_ENTRIES];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...DEFAULT_ENTRIES];
    const parsed = JSON.parse(raw) as LeaderboardEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return [...DEFAULT_ENTRIES];
    return sortLeaderboard(parsed);
  } catch {
    return [...DEFAULT_ENTRIES];
  }
}

export function saveLeaderboardEntry(entry: Omit<LeaderboardEntry, 'id' | 'createdAt'>): LeaderboardEntry[] {
  const current = loadLeaderboard();
  const cleanTag =
    entry.tag
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 3) || 'PLY';

  const next: LeaderboardEntry = {
    ...entry,
    tag: cleanTag,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now()
  };

  const merged = sortLeaderboard([...current, next]).slice(0, 25);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // Ignore private browsing quota errors
    }
  }
  return merged;
}

export function formatTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatClock(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function exportScoreCardPng(
  tag: string,
  heroName: string,
  heroId: HeroId,
  grade: Grade,
  summary: RunSummary,
  seed: string,
  augmentNames: string[],
  itemNames: string[]
): void {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 920;
  canvas.height = 520;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, 920, 520);
  bg.addColorStop(0, '#07101C');
  bg.addColorStop(0.55, '#0D1E32');
  bg.addColorStop(1, '#141226');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 920, 520);

  ctx.strokeStyle = 'rgba(200, 170, 110, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 888, 488);
  ctx.strokeStyle = 'rgba(0, 174, 239, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 24, 872, 472);

  ctx.fillStyle = '#00AEEF';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText('CLOUD9 × JETBRAINS // LANEBREAKER RIFT ROGUELIKE', 46, 60);

  ctx.fillStyle = summary.victory ? '#F0E6D2' : '#FDA4AF';
  ctx.font = '700 42px "Cinzel", serif';
  ctx.fillText(summary.victory ? 'VICTORY — VOID CONQUERED' : 'DEFEAT — RUN COMPLETE', 46, 112);

  // Grade medallion
  ctx.fillStyle = grade === 'S+' ? 'rgba(245, 158, 11, 0.25)' : 'rgba(0, 174, 239, 0.18)';
  ctx.fillRect(748, 42, 126, 116);
  ctx.strokeStyle = '#C8AA6E';
  ctx.lineWidth = 2;
  ctx.strokeRect(748, 42, 126, 116);
  ctx.fillStyle = '#C8AA6E';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('GRADE', 811, 68);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 54px "Cinzel", serif';
  ctx.fillText(grade, 811, 134);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText(
    `TAG: ${tag.toUpperCase()}  •  HERO: ${heroName} (${heroId.toUpperCase()}) LV.${summary.level}  •  SEED: ${seed}`,
    46,
    152
  );

  const cards = [
    { label: 'SCORE', value: summary.score.toLocaleString() },
    { label: 'CLEAR TIME', value: formatTime(summary.timeSeconds) },
    { label: 'ROOMS / CS', value: `${summary.roomsCleared}/${summary.totalRooms - 1} • ${summary.cs}` },
    { label: 'GOLD EARNED', value: `${summary.goldEarned}g` }
  ];

  cards.forEach((c, i) => {
    const x = 46 + i * 208;
    const y = 180;
    ctx.fillStyle = 'rgba(10, 20, 36, 0.85)';
    ctx.fillRect(x, y, 194, 88);
    ctx.strokeStyle = 'rgba(200, 170, 110, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, 194, 88);
    ctx.fillStyle = '#C8AA6E';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(c.label, x + 14, y + 28);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText(c.value, x + 14, y + 66);
  });

  ctx.fillStyle = '#C8AA6E';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText('RUNE AUGMENTS', 46, 310);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 15px "Inter", sans-serif';
  ctx.fillText(augmentNames.join('  •  ') || 'None', 46, 338);

  ctx.fillStyle = '#C8AA6E';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText('FINAL BUILD ITEMS', 46, 390);
  ctx.fillStyle = '#7CE8FF';
  ctx.font = '600 15px "Inter", sans-serif';
  ctx.fillText(itemNames.join('  •  ') || 'None', 46, 418);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText("LANEBREAKER • Built with JetBrains WebStorm • Sky's The Limit Hackathon", 46, 476);

  const link = document.createElement('a');
  link.download = `lanebreaker-${tag.toLowerCase()}-${grade}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
