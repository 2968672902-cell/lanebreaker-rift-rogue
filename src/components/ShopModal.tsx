import { Coins, ShoppingBag, X } from 'lucide-react';
import { MAX_ITEMS } from '../game/constants';
import { canAfford, getItem, ITEMS, quotePurchase } from '../game/data/items';
import type { ItemDef, Lang, StatMods } from '../game/types';
import { AtlasIcon, ITEM_ICON_MAP } from './AtlasIcon';

interface ShopModalProps {
  lang: Lang;
  gold: number;
  inventory: string[];
  onBuy: (itemId: string) => void;
  onSell: (slotIndex: number) => void;
  onClose: () => void;
}

function summarizeMods(mods: StatMods): string {
  const out: string[] = [];
  if (mods.ad) out.push(`+${mods.ad} AD`);
  if (mods.ap) out.push(`+${mods.ap} AP`);
  if (mods.maxHp) out.push(`+${mods.maxHp} HP`);
  if (mods.armor) out.push(`+${mods.armor} ARM`);
  if (mods.attackSpeedPct) out.push(`+${Math.round(mods.attackSpeedPct * 100)}% AS`);
  if (mods.crit) out.push(`+${Math.round(mods.crit * 100)}% CRT`);
  if (mods.critDmg) out.push(`+${Math.round(mods.critDmg * 100)}% CDMG`);
  if (mods.lifesteal) out.push(`+${Math.round(mods.lifesteal * 100)}% LS`);
  if (mods.moveSpeed) out.push(`+${mods.moveSpeed} MS`);
  if (mods.abilityHaste) out.push(`+${mods.abilityHaste} AH`);
  return out.join(' · ');
}

export function ShopModal({ lang, gold, inventory, onBuy, onSell, onClose }: ShopModalProps) {
  const zh = lang === 'zh';
  const components = ITEMS.filter((i) => i.kind === 'component' || i.kind === 'consumable');
  const legendaries = ITEMS.filter((i) => i.kind === 'legendary');

  const renderCard = (item: ItemDef) => {
    const q = quotePurchase(item, inventory);
    const affordable = canAfford(item, inventory, gold);
    const discounted = q.cost < item.cost;
    const iconRef = ITEM_ICON_MAP[item.id] ?? ITEM_ICON_MAP.edge;

    return (
      <button
        key={item.id}
        className="shop-item"
        disabled={!affordable}
        onClick={() => onBuy(item.id)}
        type="button"
      >
        <AtlasIcon icon={iconRef} size={42} borderColor={item.color} rounded={6} />

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <span style={{ fontWeight: 700, fontSize: 12.5, color: item.color }}>{item.name[lang]}</span>
            <span
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 12,
                fontWeight: 700,
                color: affordable ? '#FACC15' : '#94A3B8'
              }}
            >
              {discounted && (
                <span style={{ textDecoration: 'line-through', opacity: 0.55, marginRight: 4 }}>{item.cost}g</span>
              )}
              {q.cost}g
            </span>
          </div>

          <div style={{ fontSize: 10.5, color: '#CBD5E1', lineHeight: 1.3 }}>{item.desc[lang]}</div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: '#7CE8FF' }}>
              {summarizeMods(item.mods)}
            </span>
            {item.recipe.length > 0 && (
              <span style={{ display: 'inline-flex', gap: 3, alignItems: 'center' }}>
                {item.recipe.map((cid, rIdx) => {
                  const owned = inventory.includes(cid);
                  return (
                    <span
                      key={`${cid}-${rIdx}`}
                      style={{
                        fontSize: 9.5,
                        fontFamily: "'JetBrains Mono', monospace",
                        padding: '0 4px',
                        borderRadius: 3,
                        border: `1px solid ${owned ? '#4ADE80' : 'rgba(200,170,110,0.4)'}`,
                        color: owned ? '#4ADE80' : '#C8AA6E'
                      }}
                    >
                      {getItem(cid)?.name[lang].slice(0, 4)}
                    </span>
                  );
                })}
              </span>
            )}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="overlay solid" style={{ zIndex: 42 }}>
      <div className="shop-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShoppingBag size={20} color="#C8AA6E" />
            <h2 style={{ fontFamily: "'Cinzel', serif", fontSize: 21, color: '#F0E6D2' }}>
              {zh ? '峡谷装备商店（小件自动折价合成大件）' : 'RIFT ITEM SHOP (COMPONENTS DISCOUNT LEGENDARIES)'}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 12px',
                borderRadius: 6,
                background: 'rgba(250, 204, 21, 0.14)',
                border: '1px solid rgba(250, 204, 21, 0.5)',
                fontFamily: "'JetBrains Mono', monospace",
                fontWeight: 700,
                color: '#FACC15'
              }}
            >
              <Coins size={14} />
              <span>{gold}g</span>
            </div>
            <button className="btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }} onClick={onClose} type="button">
              <X size={15} />
              <span>{zh ? '关闭 [B/ESC]' : 'CLOSE [B]'}</span>
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '7px 10px',
            borderRadius: 7,
            background: 'rgba(10, 19, 34, 0.9)',
            border: '1px solid rgba(200, 170, 110, 0.28)'
          }}
        >
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#C8AA6E' }}>
            {zh ? `装备栏 (${inventory.length}/${MAX_ITEMS}) 点击出售 70%:` : `INVENTORY (${inventory.length}/${MAX_ITEMS}) click to sell 70%:`}
          </span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {Array.from({ length: MAX_ITEMS }).map((_, idx) => {
              const id = inventory[idx];
              const it = id ? getItem(id) : null;
              const ref = id ? ITEM_ICON_MAP[id] : undefined;
              return (
                <button
                  key={idx}
                  disabled={!it}
                  onClick={() => onSell(idx)}
                  type="button"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '3px 8px',
                    borderRadius: 5,
                    border: `1px solid ${it ? it.color : 'rgba(148,163,184,0.22)'}`,
                    background: 'rgba(6, 13, 24, 0.92)',
                    color: it ? it.color : '#475569',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: it ? 'pointer' : 'default'
                  }}
                >
                  {ref && <AtlasIcon icon={ref} size={20} borderColor="transparent" rounded={3} />}
                  <span>{it ? it.name[lang] : '—'}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#C8AA6E', marginBottom: 6 }}>
            {zh ? '基础小件 & 生命药水' : 'COMPONENTS & POTION'}
          </div>
          <div className="shop-grid">{components.map(renderCard)}</div>
        </div>

        <div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#FACC15', marginBottom: 6 }}>
            {zh ? '传说成装（已拥有小件自动抵扣金币）' : 'LEGENDARY ITEMS (AUTO-COMBINE FROM INVENTORY)'}
          </div>
          <div className="shop-grid">{legendaries.map(renderCard)}</div>
        </div>
      </div>
    </div>
  );
}
