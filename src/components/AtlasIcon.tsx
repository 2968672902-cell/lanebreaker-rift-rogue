import type { CSSProperties } from 'react';
import type { HeroId } from '../game/types';

export type AtlasKind = 'skills' | 'items';

export interface AtlasRef {
  atlas: AtlasKind;
  col: 0 | 1 | 2;
  row: 0 | 1 | 2;
}

/** Exact 3x3 coordinates matching Gemini-generated public/ui/atlas_skills.jpg */
export const SKILL_ICON_MAP: Record<string, AtlasRef> = {
  lancer_q: { atlas: 'skills', col: 0, row: 0 },
  lancer_r: { atlas: 'skills', col: 1, row: 0 },
  archer_q: { atlas: 'skills', col: 2, row: 0 },
  archer_r: { atlas: 'skills', col: 0, row: 1 },
  exorcist_q: { atlas: 'skills', col: 1, row: 1 },
  exorcist_r: { atlas: 'skills', col: 2, row: 1 },
  flash: { atlas: 'skills', col: 0, row: 2 },
  recall: { atlas: 'skills', col: 1, row: 2 },
  auto: { atlas: 'skills', col: 2, row: 2 }
};

/** Exact 3x3 coordinates matching Gemini-generated public/ui/atlas_items.jpg */
export const ITEM_ICON_MAP: Record<string, AtlasRef> = {
  // Legendaries (1:1 exact painted art)
  edge: { atlas: 'items', col: 0, row: 0 },
  kraken: { atlas: 'items', col: 1, row: 0 },
  bloodreaper: { atlas: 'items', col: 2, row: 0 },
  sunfire: { atlas: 'items', col: 0, row: 1 },
  doomcrown: { atlas: 'items', col: 1, row: 1 },
  echo: { atlas: 'items', col: 2, row: 1 },
  swiftstride: { atlas: 'items', col: 0, row: 2 },
  seraph: { atlas: 'items', col: 1, row: 2 },
  trinity: { atlas: 'items', col: 2, row: 2 },
  // Components & Potion mapped cleanly to matching painted silhouettes
  long_sword: { atlas: 'skills', col: 2, row: 2 },
  dagger: { atlas: 'items', col: 1, row: 0 },
  ruby: { atlas: 'items', col: 0, row: 1 },
  tome: { atlas: 'items', col: 2, row: 1 },
  cloth: { atlas: 'items', col: 1, row: 2 },
  boots: { atlas: 'items', col: 0, row: 2 },
  kindle: { atlas: 'items', col: 2, row: 2 },
  cloak: { atlas: 'items', col: 0, row: 0 },
  potion: { atlas: 'items', col: 2, row: 0 }
};

export const AUGMENT_ICON_MAP: Record<string, AtlasRef> = {
  sharpened: { atlas: 'items', col: 0, row: 0 },
  swift: { atlas: 'items', col: 0, row: 2 },
  tough: { atlas: 'skills', col: 1, row: 0 },
  haste: { atlas: 'items', col: 2, row: 1 },
  goldrush: { atlas: 'items', col: 2, row: 2 },
  vamp: { atlas: 'items', col: 2, row: 0 },
  eagle: { atlas: 'skills', col: 0, row: 1 },
  regen: { atlas: 'skills', col: 1, row: 2 },
  firebrand: { atlas: 'skills', col: 2, row: 1 },
  chain_arc: { atlas: 'skills', col: 0, row: 2 },
  thorns: { atlas: 'items', col: 0, row: 1 },
  executioner: { atlas: 'items', col: 2, row: 0 },
  feast: { atlas: 'items', col: 0, row: 1 },
  spellblade: { atlas: 'items', col: 2, row: 2 },
  phase: { atlas: 'skills', col: 0, row: 2 },
  orbit: { atlas: 'skills', col: 1, row: 2 },
  infinity: { atlas: 'items', col: 0, row: 0 },
  rapid_fire: { atlas: 'items', col: 1, row: 0 },
  giant: { atlas: 'items', col: 1, row: 1 },
  ult_hunter: { atlas: 'skills', col: 1, row: 0 },
  meteor: { atlas: 'skills', col: 2, row: 1 },
  guardian: { atlas: 'items', col: 1, row: 2 },
  omnivamp: { atlas: 'items', col: 2, row: 0 },
  cleave: { atlas: 'skills', col: 0, row: 0 }
};

export function getHeroSkillIcon(heroId: HeroId, slot: 'q' | 'r'): AtlasRef {
  return SKILL_ICON_MAP[`${heroId}_${slot}`] ?? SKILL_ICON_MAP.auto;
}

interface AtlasIconProps {
  icon: AtlasRef;
  size: number;
  borderColor?: string;
  rounded?: number;
  style?: CSSProperties;
}

export function AtlasIcon({ icon, size, borderColor, rounded = 6, style }: AtlasIconProps) {
  const base = import.meta.env.BASE_URL;
  const url = `${base}ui/atlas_${icon.atlas}.jpg`;
  const posX = icon.col * 50;
  const posY = icon.row * 50;

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: rounded,
        backgroundImage: `url(${url})`,
        backgroundSize: '308% 308%',
        backgroundPosition: `${posX}% ${posY}%`,
        backgroundRepeat: 'no-repeat',
        border: borderColor ? `1.5px solid ${borderColor}` : '1px solid rgba(200, 170, 110, 0.5)',
        boxShadow: 'inset 0 0 8px rgba(0, 0, 0, 0.45)',
        flexShrink: 0,
        ...style
      }}
    />
  );
}
