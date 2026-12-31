import type { GameApi } from '../hooks/useGame';
import { Modal, StatBar } from './ui';
import { getHungerZone } from '../lib/formulas';
import { getConditionStatuses, getSanityZone, getSanctityZone, getGreedForClass } from '../game/status';
import { GREED_INFO } from '../data/historia';

export function StatsModal({ game, open, onClose }: { game: GameApi; open: boolean; onClose: () => void }) {
  const run = game.run;
  if (!run) return null;
  const cls = game.getClass(run.className);
  const stats = game.statsOf(run);
  const hungerZone = getHungerZone(run.hunger);
  const sanityZone = getSanityZone(run.sanity);
  const sanctityZone = getSanctityZone(run.sanctity);
  const conditions = getConditionStatuses(run);
  const greed = GREED_INFO[getGreedForClass(run.className)];

  return (
    <Modal open={open} onClose={onClose} title="Estadísticas">
      <div className="space-y-4">
        <div className="panel rounded-sm p-3">
          <div className="flex justify-between items-center mb-1.5">
            <span className="font-display font-bold text-amber-300">Nivel {run.level}{run.level >= 60 ? ' (MAX)' : ''}</span>
            <span className="font-type text-xs text-bone/50">{run.level < 60 ? `${run.exp}/${run.expToNext} EXP` : 'MAX'}</span>
          </div>
          {run.level < 60 && <StatBar value={run.exp} max={run.expToNext} color="bg-amber-500" />}
          <div className="font-type text-[10px] text-bone/40 mt-1">
            Clase: {cls?.name} · Piso {run.floor} · Día {run.day} · {greed.icon} Codicia {greed.label}
          </div>
        </div>

        <div className="divider-rune" />

        <div>
          <div className="flex justify-between items-center mb-1">
            <span className="text-red-400">♥ Sangre (HP)</span>
            <span className="text-sm font-extrabold">{run.stats.hp} / {run.stats.maxHp} <span className="text-white/20">(cap: {cls?.caps.hp})</span></span>
          </div>
          <StatBar value={run.stats.hp} max={run.stats.maxHp} color="bg-red-500" />
          <div className="mt-1"><StatBar value={run.stats.maxHp} max={cls?.caps.hp || 400} color="bg-red-500/30" height="h-1" /></div>
        </div>

        <div>
          <div className="flex justify-between items-center mb-1">
            <span className="text-blue-400">◆ Aliento (MP)</span>
            <span className="text-sm font-extrabold">{run.stats.mp} / {run.stats.maxMp} <span className="text-white/20">(cap: {cls?.caps.mp})</span></span>
          </div>
          <StatBar value={run.stats.mp} max={run.stats.maxMp} color="bg-blue-500" />
          <div className="mt-1"><StatBar value={run.stats.maxMp} max={cls?.caps.mp || 200} color="bg-blue-500/30" height="h-1" /></div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm font-type">
          <div className="panel rounded-sm p-2">🪙 Oro: <span className="text-amber-300 font-bold">{run.gold}</span></div>
          <div className="panel rounded-sm p-2">🕯️ <span className={sanctityZone.color}>Santidad: {run.sanctity}</span></div>
        </div>

        <div className="divider" />

        {([
          ['atk', '⚔ ATK', 'text-amber-400', 'bg-amber-500'],
          ['def', '● DEF', 'text-gray-400', 'bg-gray-400'],
          ['mag', '★ MAG', 'text-purple-300', 'bg-purple-700'],
          ['int', '◇ INT', 'text-cyan-400', 'bg-cyan-500'],
          ['spd', '» SPD', 'text-green-400', 'bg-green-500'],
          ['lck', '✦ LCK', 'text-amber-300', 'bg-amber-400'],
          ['mas', '∞ MAS', 'text-amber-300', 'bg-amber-600'],
        ] as const).map(([key, label, textColor, barColor]) => {
          const current = stats[key] || 0;
          const base = run.permStats[key] || 0;
          const cap = (cls?.caps as Record<string, number>)?.[key] || 100;
          const diff = current - base;
          return (
            <div key={key}>
              <div className="flex justify-between items-center mb-1">
                <span className={textColor}>{label}</span>
                <span className="text-sm font-extrabold">
                  {current}
                  {diff !== 0 && <span className={diff > 0 ? 'text-green-400' : 'text-red-400'}> ({diff > 0 ? '+' : ''}{diff})</span>}
                  <span className="text-white/20"> (cap: {key === 'mas' ? 100 : cap})</span>
                </span>
              </div>
              <StatBar value={current} max={key === 'mas' ? 100 : cap} color={barColor} />
              <div className="mt-0.5"><StatBar value={base} max={key === 'mas' ? 100 : cap} color={`${barColor}/30`} height="h-1" /></div>
            </div>
          );
        })}

        <div className="divider" />

        <div>
          <div className="flex justify-between items-center mb-1">
            <span>▣ Hambre</span>
            <span className={`text-sm font-extrabold ${hungerZone.color}`}>{run.hunger}/100 [{hungerZone.zone}]</span>
          </div>
          <StatBar value={run.hunger} max={100} color={run.hunger > 70 ? 'bg-amber-500' : run.hunger < 25 ? 'bg-red-500' : 'bg-green-500'} />
        </div>
        <div>
          <div className="flex justify-between items-center mb-1">
            <span>◈ Energía</span>
            <span className="text-sm font-extrabold">{run.energy}/100</span>
          </div>
          <StatBar value={run.energy} max={100} color="bg-cyan-500" />
        </div>
        <div>
          <div className="flex justify-between items-center mb-1">
            <span>🧠 Cordura</span>
            <span className={`text-sm font-extrabold ${sanityZone.color}`}>{run.sanity}/100 [{sanityZone.zone}]</span>
          </div>
          <StatBar value={run.sanity} max={100} color={run.sanity >= 70 ? 'bg-green-500' : run.sanity >= 40 ? 'bg-amber-500' : 'bg-red-500'} />
        </div>

        <div className="divider" />
        <div>
          <span className="label">Estados por condición</span>
          <div className="space-y-1.5 mt-2">
            {conditions.map(c => (
              <div key={c.id} className="flex justify-between gap-2 text-[11px] font-type">
                <span className={c.tone === 'good' ? 'text-green-300' : c.tone === 'bad' ? 'text-red-300' : 'text-bone/70'}>{c.name}</span>
                <span className="text-bone/35 text-right">{c.desc}</span>
              </div>
            ))}
          </div>
        </div>

        {run.buffs.length > 0 && (
          <>
            <div className="divider" />
            <div>
              <span className="label">Efectos Activos</span>
              <div className="flex flex-wrap gap-1 mt-2">
                {run.buffs.map((b, i) => (
                  <span key={i} className={`text-xs px-2 py-0.5 rounded-full font-bold ${b.value && b.value > 0 ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'}`}>
                    {b.name} ({b.turns}{b.unit === 'day' ? 'd' : 't'})
                  </span>
                ))}
              </div>
            </div>
          </>
        )}

        {run.relics.length > 0 && (
          <>
            <div className="divider" />
            <div>
              <span className="label">🏺 Reliquias</span>
              <div className="space-y-1 mt-2">
                {run.relics.map(r => (
                  <div key={r.id} className="text-xs font-type text-bone/60">{r.icon} <span className="font-bold text-bone/85">{r.name}</span> — {r.effectDesc}</div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
