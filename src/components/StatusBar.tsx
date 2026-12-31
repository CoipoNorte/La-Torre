import type { GameApi } from '../hooks/useGame';

export function MiniStatusBar({ game, onOpenStats, onOpenMenu }: { game: GameApi; onOpenStats: () => void; onOpenMenu: () => void }) {
  const run = game.run;
  if (!run) return null;

  const hpPct = run.stats.maxHp > 0 ? run.stats.hp / run.stats.maxHp : 1;
  let face = '😑';
  if (hpPct < 0.15) face = '💀';
  else if (run.hunger <= 10) face = '🥵';
  else if (run.energy <= 10) face = '😵';
  else if (hpPct < 0.3) face = '😰';
  else if (run.hunger >= 90) face = '🤢';
  else if (run.hunger <= 25) face = '😣';
  else if (run.energy <= 25) face = '😩';
  else if (run.sanity < 20) face = '🤪';
  else if (hpPct > 0.8 && run.hunger >= 40 && run.hunger <= 75 && run.energy >= 50) face = '😤';
  else if (hpPct > 0.5 && run.hunger >= 30 && run.energy >= 30) face = '😐';

  return (
    <div className="sticky top-0 z-40 border-b border-rune/30" style={{ background: 'linear-gradient(180deg,#12100a,#0a0805)' }}>
      <div className="flex items-center justify-between px-2.5 py-1.5 mx-auto" style={{ maxWidth: 620 }}>
        <div className="flex items-center gap-2">
          <button onClick={onOpenStats} className="text-2xl leading-none" title="Estado">{face}</button>
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2 text-[11px] font-type">
              <span className="text-red-400">♥{run.stats.hp}<span className="text-red-900">/{run.stats.maxHp}</span></span>
              <span className="text-blue-300">◆{run.stats.mp}<span className="text-blue-900">/{run.stats.maxMp}</span></span>
              <span className="text-amber-300">🪙{run.gold}</span>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-type">
              <span className="text-amber-300">Nv{run.level}</span>
              <span className={run.hunger < 30 ? 'text-red-400' : run.hunger > 80 ? 'text-amber-400' : 'text-amber-600'}>▣{run.hunger}</span>
              <span className={run.energy < 25 ? 'text-red-400' : 'text-cyan-600'}>◈{run.energy}</span>
              <span className={run.sanity < 30 ? 'text-red-400' : 'text-purple-300'}>🧠{run.sanity}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={onOpenStats} className="w-8 h-8 rounded-sm btn-stone flex items-center justify-center text-sm" title="Estadísticas">📜</button>
          <button onClick={onOpenMenu} className="w-8 h-8 rounded-sm btn-stone flex items-center justify-center text-sm" title="Menú">☰</button>
        </div>
      </div>
    </div>
  );
}
