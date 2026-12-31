import type { ReactNode } from 'react';
import type { GameApi } from '../hooks/useGame';

function group<T extends { id: string }>(arr: T[]): { item: T; count: number; firstIdx: number }[] {
  const m = new Map<string, { item: T; count: number; firstIdx: number }>();
  arr.forEach((it, i) => {
    const e = m.get(it.id);
    if (e) e.count++;
    else m.set(it.id, { item: it, count: 1, firstIdx: i });
  });
  return [...m.values()];
}

export function Backpack({ game, inCombat }: { game: GameApi; inCombat: boolean }) {
  const run = game.run;
  if (!run) return null;

  const useConsumable = (kind: 'potion' | 'food' | 'beverage', idx: number) => {
    if (inCombat) game.doCombatAction('useItem', { itemKind: kind, itemIdx: idx });
    else game.useOutsideItem(kind, idx);
  };

  const Section = ({ label, empty, children }: { label: string; empty: string; children?: ReactNode }) => (
    <div className="mb-4">
      <div className="label mb-2">{label}</div>
      {children || <p className="text-bone/30 font-type text-xs">{empty}</p>}
    </div>
  );

  const gPotions = group(run.potions);
  const gFoods = group(run.foods);
  const gBeverages = group(run.beverages);

  return (
    <div>
      {inCombat && <p className="text-[11px] font-type text-amber-300/70 mb-3">⚠ Usar un objeto consume tu turno.</p>}
      <Section label={`🧪 Pociones (${gPotions.length}/10 tipos)`} empty="Sin pociones.">
        {gPotions.map(g => (
          <button key={g.item.id} onClick={() => useConsumable('potion', g.firstIdx)}
            className="w-full text-left panel rounded-sm p-2.5 mb-1.5 active:scale-[.98] flex justify-between items-center">
            <div>
              <p className="font-display text-sm">{g.item.name} {g.count > 1 && <span className="text-amber-300/70">×{g.count}</span>}</p>
              <p className="text-[10px] font-type text-green-300">{g.item.effectDesc}</p>
            </div>
            <span className="text-[10px] font-display text-amber-300">USAR</span>
          </button>
        ))}
      </Section>
      <div className="divider-rune mb-3" />
      <Section label={`🍖 Comida (${gFoods.length}/10 tipos)`} empty="Sin comida.">
        {gFoods.map(g => (
          <button key={g.item.id} onClick={() => useConsumable('food', g.firstIdx)}
            className="w-full text-left panel rounded-sm p-2.5 mb-1.5 active:scale-[.98] flex justify-between items-center">
            <div>
              <p className="font-display text-sm">{g.item.name} {g.count > 1 && <span className="text-amber-300/70">×{g.count}</span>}</p>
              <div className="flex gap-2 text-[10px] font-type mt-0.5">
                <span className="text-amber-300">+{g.item.hunger}▣</span>
                <span className="text-cyan-300">+{g.item.energy}◈</span>
                {g.item.hpHeal && <span className="text-green-300">+{g.item.hpHeal}♥</span>}
                {g.item.mpHeal && <span className="text-blue-300">+{g.item.mpHeal}◆</span>}
              </div>
            </div>
            <span className="text-[10px] font-display text-amber-300">COMER</span>
          </button>
        ))}
      </Section>
      <div className="divider-rune mb-3" />
      <Section label={`🥤 Bebestibles (${gBeverages.length}/10 tipos)`} empty="Sin bebidas.">
        {gBeverages.map(g => (
          <button key={g.item.id} onClick={() => useConsumable('beverage', g.firstIdx)}
            className="w-full text-left panel rounded-sm p-2.5 mb-1.5 active:scale-[.98] flex justify-between items-center">
            <div>
              <p className="font-display text-sm">{g.item.name} {g.count > 1 && <span className="text-cyan-300/70">×{g.count}</span>}</p>
              <p className="text-[10px] font-type text-cyan-300">{g.item.effectDesc}</p>
            </div>
            <span className="text-[10px] font-display text-amber-300">BEBER</span>
          </button>
        ))}
      </Section>
    </div>
  );
}
