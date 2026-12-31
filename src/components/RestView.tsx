import { useState } from 'react';
import type { GameApi } from '../hooks/useGame';
import { pick, REST_TEXTS } from '../data/narrative';
import { getHungerZone } from '../lib/formulas';
import { Backpack } from './Backpack';
import { TabButton } from './ui';

export function RestView({ game }: { game: GameApi }) {
  const run = game.run!;
  const [restTab, setRestTab] = useState(0);
  const [restText] = useState(() => pick(REST_TEXTS));
  const hungerZone = getHungerZone(run.hunger);
  const postCombatData = game.postCombatData;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto scroll-styled px-4 pt-3 pb-[150px] mx-auto w-full" style={{ maxWidth: 600 }}>
        <div className="panel rounded-sm p-3 mb-3 text-center">
          <span className="font-display text-xs tracking-widest text-amber-300/80">🔥 HOGUERA</span>
          <p className="font-type text-[11px] text-bone/45 italic mt-1 leading-relaxed">{restText}</p>
          <p className="font-type text-[10px] text-bone/35 mt-1">Cuerpo y cordura se recuperan. Pero ha pasado un día y la torre es más violenta.</p>
        </div>

        {restTab === 0 && (
          <div className="space-y-3 animate-fadeIn">
            <div className="panel rounded-sm p-3">
              <span className="label">Estado Actual</span>
              <div className="grid grid-cols-2 gap-2 mt-2 text-sm font-type">
                <div><span className="text-red-400">♥</span> {run.stats.hp}/{run.stats.maxHp}</div>
                <div><span className="text-blue-300">◆</span> {run.stats.mp}/{run.stats.maxMp}</div>
                <div><span className={run.hunger < 30 ? 'text-red-400' : 'text-amber-400'}>▣</span> {run.hunger} <span className="text-bone/40 text-xs">[{hungerZone.zone}]</span></div>
                <div><span className={run.energy < 25 ? 'text-red-400' : 'text-cyan-400'}>◈</span> {run.energy}</div>
                <div><span className="text-purple-300">🧠</span> {run.sanity}/100</div>
                <div><span className="text-amber-300">🪙</span> {run.gold}</div>
              </div>
            </div>
            <div className="panel rounded-sm p-3">
              <span className="label">Progreso</span>
              <div className="grid grid-cols-2 gap-2 mt-2 text-sm font-type">
                <div>Piso: <span className="font-bold text-bone">{run.floor}</span></div>
                <div>Día: <span className="font-bold text-bone">{run.day}</span></div>
                <div>Puntos: <span className="text-amber-400 font-bold">{run.score}</span></div>
                <div>Derrotas: <span className="text-red-400 font-bold">{run.kills}</span></div>
              </div>
            </div>
            {postCombatData && postCombatData.enemyName && (
              <div className="panel rounded-sm p-3">
                <span className="label">Último Combate</span>
                <p className="text-sm font-type mt-1">Enemigo: <span className="font-bold text-amber-300">{postCombatData.enemyName}</span></p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {Object.entries(postCombatData.statsGained).map(([k, v]) => (
                    <span key={k} className="text-[10px] font-type px-1.5 py-0.5 rounded-sm" style={{ background: 'rgba(40,90,40,0.3)', color: '#8aba8a' }}>
                      +{v} {k.toUpperCase()}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {restTab === 1 && (
          <div className="space-y-2 animate-fadeIn">
            <div className="flex justify-between items-center mb-3">
              <span className={`text-sm font-bold ${hungerZone.color}`}>Hambre: {run.hunger}/100 [{hungerZone.zone}]</span>
            </div>
            {run.foods.length === 0 ? (
              <p className="text-bone/40 text-center py-6 font-type text-sm">Sin comida.</p>
            ) : run.foods.map((f, i) => (
              <div key={i} className="p-3 rounded-xl bg-white/[.03] border border-white/[.08] flex justify-between items-center">
                <div>
                  <p className="font-bold text-sm">{f.name}</p>
                  <div className="flex gap-2 text-xs mt-1">
                    <span className="text-amber-400">+{f.hunger} hambre</span>
                    <span className="text-cyan-400">+{f.energy} energía</span>
                    {f.hpHeal && <span className="text-green-400">+{f.hpHeal} HP</span>}
                    {f.mpHeal && <span className="text-blue-400">+{f.mpHeal} MP</span>}
                  </div>
                  <p className={`text-xs mt-0.5 ${f.tier === 'legendaria' ? 'text-amber-300' : f.tier === 'excelente' ? 'text-amber-400' : f.tier === 'buena' ? 'text-green-300' : 'text-bone/40'}`}>
                    {f.effectDesc}
                  </p>
                  {run.hunger + f.hunger > 85 && <p className="text-xs text-amber-400 mt-0.5">⚠ Riesgo de sobrealimentación</p>}
                </div>
                <button onClick={() => game.useOutsideItem('food', i)} className="btn-blood px-3 py-2 text-xs rounded-sm">Comer</button>
              </div>
            ))}
          </div>
        )}

        {restTab === 2 && (
          <div className="space-y-2 animate-fadeIn">
            <p className="font-type text-[10px] text-bone/40 mb-2">Usa pociones, comida o bebidas sin gastar turno.</p>
            <Backpack game={game} inCombat={false} />
          </div>
        )}

        {restTab === 3 && (
          <div className="space-y-2 animate-fadeIn">
            <span className="label">Armas ({run.weapons.length}/5)</span>
            {run.weapons.map((w, i) => (
              <div key={i} className="panel rounded-sm p-3" style={i === run.equippedWeapon ? { borderColor: 'rgba(180,120,30,0.4)', borderWidth: 1 } : {}}>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-display font-bold text-sm text-bone/85">{w.name} {i === run.equippedWeapon && <span className="text-amber-400 text-[10px] font-type">(equipada)</span>}</p>
                    <div className="flex gap-2 text-xs mt-1">
                      <span className="text-amber-400">ATK +{w.atk}</span>
                      {w.mag > 0 && <span style={{ color: '#9070c0' }}>MAG +{w.mag}</span>}
                      {w.spd !== 0 && <span className={w.spd > 0 ? 'text-green-400' : 'text-red-400'}>SPD {w.spd > 0 ? '+' : ''}{w.spd}</span>}
                    </div>
                    {w.effectDesc && <p className={`text-xs mt-1 ${w.selfHarm ? 'text-red-400' : 'text-green-400'}`}>{w.selfHarm ? '⚠ ' : '✦ '}{w.effectDesc}</p>}
                  </div>
                  <div className="flex gap-1">
                    {i !== run.equippedWeapon && (
                      <button onClick={() => game.setRun({ ...run, equippedWeapon: i })} className="btn-blood px-3 py-1.5 text-xs rounded-sm">Equipar</button>
                    )}
                    {run.weapons.length > 1 && i !== run.equippedWeapon && (
                      <button onClick={() => {
                        const nw = run.weapons.filter((_, j) => j !== i);
                        const ne = run.equippedWeapon > i ? run.equippedWeapon - 1 : run.equippedWeapon;
                        game.setRun({ ...run, weapons: nw, equippedWeapon: ne });
                      }} className="text-xs text-red-400/60 px-2">×</button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-40" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="mx-auto" style={{ maxWidth: 600, background: 'linear-gradient(180deg,#1a161e,#121016)' }}>
          <div className="flex gap-1 p-2 overflow-x-auto border-t" style={{ borderColor: 'rgba(140,120,80,0.2)' }}>
            {['Resumen', 'Comida', 'Mochila', 'Equipar'].map((t, i) => (
              <TabButton key={t} active={restTab === i} onClick={() => setRestTab(i)}>{t}</TabButton>
            ))}
          </div>
          <div className="px-2 pb-2">
            <button onClick={() => game.advanceFloor()} className="btn-blood w-full py-3 rounded-sm text-sm">
              Continuar al Siguiente Piso ▸
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
