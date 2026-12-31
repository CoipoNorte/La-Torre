import { useEffect, useRef, useState } from 'react';
import type { GameApi } from '../hooks/useGame';
import { pick, COMBAT_OUTROS, OBSERVATION_TEXTS } from '../data/narrative';
import { FOUND_NOTES } from '../data/notes';
import { Modal, TypewriterText, FloorHeader, LogList } from './ui';
import { MiniStatusBar } from './StatusBar';
import { StatsModal } from './StatsModal';
import { MenuModal } from './MenuModal';
import { SettingsModal } from './SettingsModal';
import { FloorEventModal } from './FloorEventModal';
import { CombatView } from './CombatView';
import { SocialView } from './SocialView';
import { RestView } from './RestView';
import { stopNarrator } from '../lib/narrator';

export function TowerView({ game }: { game: GameApi }) {
  const run = game.run;
  const [showStats, setShowStats] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [typewriterDone, setTypewriterDone] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  const phase = game.phase;

  useEffect(() => {
    setTypewriterDone(false);
  }, [game.floorText]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [game.combatLog]);

  // Atajos de teclado para la fase de decisión
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!run || phase !== 'decision') return;
      if (e.key === 'a' || e.key === 'A') game.doFloorDecision('advance');
      if (e.key === 'o' || e.key === 'O') game.doFloorDecision('observe');
      if (e.key === 'd' || e.key === 'D') game.doFloorDecision('meditate');
      if (e.key === 'Escape') { setShowMenu(false); setShowStats(false); setShowSettings(false); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  if (!run) return null;

  const postCombatData = game.postCombatData;
  const isRest = phase === 'rest';
  const showCombat = phase === 'combat' && !!game.enemy;
  const showSocial = phase === 'social' && !!game.enemy && !!game.social;

  return (
    <div className="min-h-full flex flex-col stone-bg vignette" onClick={game.startAudio}>
      <MiniStatusBar game={game} onOpenStats={() => setShowStats(true)} onOpenMenu={() => setShowMenu(true)} />

      {showCombat ? (
        <CombatView game={game} />
      ) : showSocial ? (
        <SocialView game={game} />
      ) : isRest ? (
        <RestView game={game} />
      ) : (
        <div className="flex-1 overflow-y-auto scroll-styled mx-auto w-full" style={{ maxWidth: 620, paddingBottom: 12 }}>
          <FloorHeader floor={run.floor} day={run.day} phase={phase} />

          {/* LLEGADA */}
          {phase === 'arrival' && (
            <div className="flex flex-col justify-end min-h-[70vh] p-4 animate-fadeIn" onClick={() => typewriterDone && game.setPhaseDecision()}>
              <div className="panel rounded-sm p-4 mb-3">
                <TypewriterText text={game.floorText} speed={game.profile.settings.textSpeed} onDone={() => setTypewriterDone(true)} />
              </div>
              {typewriterDone ? (
                <button onClick={() => game.setPhaseDecision()} className="btn-blood w-full py-3 rounded-sm animate-riseIn">
                  Continuar ▸
                </button>
              ) : (
                <button onClick={() => { setTypewriterDone(true); stopNarrator(); game.setPhaseDecision(); }}
                  className="font-type text-bone/30 text-xs text-center w-full py-2">
                  ▸ Toca para saltar
                </button>
              )}
            </div>
          )}

          {/* DECISIÓN */}
          {phase === 'decision' && (
            <div className="flex flex-col justify-end min-h-[75vh] px-3 pb-4 pt-2 animate-fadeIn">
              <div className="flex items-center justify-center gap-3 mb-3 font-type text-xs flex-wrap">
                <span className="text-red-400">♥{run.stats.hp}/{run.stats.maxHp}</span>
                <span className="text-blue-300">◆{run.stats.mp}/{run.stats.maxMp}</span>
                <span className={run.hunger < 30 ? 'text-red-400' : 'text-amber-500'}>▣{run.hunger}</span>
                <span className={run.energy < 25 ? 'text-red-400' : 'text-cyan-500'}>◈{run.energy}</span>
                <span className={run.sanity < 30 ? 'text-red-400' : 'text-purple-300'}>🧠{run.sanity}</span>
                <span className="text-amber-300">🪙{run.gold}</span>
              </div>

              <div className="space-y-2">
                <button onClick={() => game.doFloorDecision('advance')} className="w-full panel rounded-sm p-3 text-left active:scale-[.98] transition border-l-2 border-l-red-800/60">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xl">⚔️</span>
                    <span className="font-display font-bold tracking-wide text-bone/90">Avanzar</span>
                    <span className="font-type text-[10px] text-bone/30 ml-auto">[A]</span>
                  </div>
                  <p className="font-type text-[11px] text-bone/40 leading-relaxed">Sin coste. Riesgo de emboscada. La torre puede presentar un evento.</p>
                </button>

                <button onClick={() => game.doFloorDecision('observe')} disabled={run.energy < 6}
                  className={`w-full panel rounded-sm p-3 text-left active:scale-[.98] transition border-l-2 border-l-cyan-800/60 ${run.energy < 6 ? 'opacity-40' : ''}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xl">👁️</span>
                    <span className="font-display font-bold tracking-wide text-bone/90">Observar</span>
                    <span className="font-type text-[10px] text-cyan-400 ml-auto">-6◈ [O]</span>
                  </div>
                  <p className="font-type text-[11px] text-bone/40 leading-relaxed">Busca habitantes, recursos o trampas. Nada es seguro.</p>
                </button>

                <button onClick={() => game.doFloorDecision('meditate')} disabled={run.hunger < 10 || run.energy < 5}
                  className={`w-full panel rounded-sm p-3 text-left active:scale-[.98] transition border-l-2 border-l-amber-800/60 ${run.hunger < 10 || run.energy < 5 ? 'opacity-40' : ''}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xl">🕯️</span>
                    <span className="font-display font-bold tracking-wide text-bone/90">Meditar</span>
                    <span className="font-type text-[10px] text-amber-400 ml-auto">-4▣ -4◈ [D]</span>
                  </div>
                  <p className="font-type text-[11px] text-bone/40 leading-relaxed">Aquieta la mente: +cordura, +crítico, +esquiva. Vulnerable mientras meditas.</p>
                </button>
              </div>
            </div>
          )}

          {/* OBSERVAR / MEDITAR */}
          {(phase === 'observation' || phase === 'meditation') && (
            <div className="flex flex-col justify-end min-h-[60vh] p-4 animate-fadeIn">
              <div className="panel rounded-sm p-3 mb-3">
                <div ref={logRef} className="max-h-40 overflow-y-auto scroll-styled">
                  <LogList logs={game.combatLog} />
                </div>
              </div>
              <div className="flex justify-center">
                <span className="font-type text-xs text-bone/30 animate-pulse-slow">
                  {phase === 'meditation' ? '🕯️ Concentrando...' : '👁️ Acechando...'}
                </span>
              </div>
            </div>
          )}

          {/* POST-COMBATE / DIÁLOGO RESUELTO */}
          {phase === 'postCombat' && postCombatData && (
            <div className="flex flex-col justify-end min-h-[75vh] p-4 animate-fadeIn">
              <div className="panel rounded-sm p-3 mb-3">
                <p className="font-type text-xs text-bone/45 italic text-center leading-relaxed">{pick(COMBAT_OUTROS)}</p>
              </div>

              {postCombatData.enemyName && (
                <div className="panel rounded-sm p-3 mb-2">
                  <p className="font-type text-sm text-bone/60">Encuentro resuelto: <span className="font-display font-bold text-amber-300">{postCombatData.enemyName}</span></p>
                </div>
              )}

              {Object.keys(postCombatData.statsGained).length > 0 && (
                <div className="panel rounded-sm p-3 mb-2" style={{ borderLeftColor: 'rgba(34,120,34,0.4)', borderLeftWidth: 2 }}>
                  <span className="label" style={{ color: '#5a9a5a' }}>Mejoras Obtenidas</span>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {Object.entries(postCombatData.statsGained).map(([k, v]) => (
                      <span key={k} className="text-[10px] font-type px-1.5 py-0.5 rounded" style={{ background: 'rgba(34,80,34,0.3)', color: '#8aba8a' }}>
                        +{v} {k.toUpperCase()}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {postCombatData.goldGained ? (
                <div className="panel rounded-sm p-3 mb-2 animate-riseIn">
                  <span className="label" style={{ color: '#b48030' }}>🪙 Oro obtenido</span>
                  <p className="font-display font-bold text-sm mt-1 text-amber-300">+{postCombatData.goldGained} oro</p>
                </div>
              ) : null}

              {postCombatData.learnedAbility && (
                <div className="panel rounded-sm p-3 mb-2 animate-riseIn" style={{ borderLeftColor: 'rgba(100,180,200,0.5)', borderLeftWidth: 2 }}>
                  <span className="label" style={{ color: '#6ab4c8' }}>✦ Esencia Absorbida</span>
                  <p className="font-display font-bold text-sm mt-1 text-cyan-200">{postCombatData.learnedAbility}</p>
                  <p className="font-type text-[10px] text-bone/40 mt-0.5">La oscuridad del enemigo ahora es tuya.</p>
                </div>
              )}

              {postCombatData.weaponFound && (
                <div className="panel rounded-sm p-3 mb-2" style={{ borderLeftColor: 'rgba(180,120,30,0.4)', borderLeftWidth: 2 }}>
                  <span className="label" style={{ color: '#b48030' }}>🗡 Arma Encontrada</span>
                  <p className="font-display font-bold text-sm mt-1 text-bone/85">{postCombatData.weaponFound.name}</p>
                  <div className="flex gap-2 text-[10px] font-type mt-1">
                    <span className="text-amber-300">ATK+{postCombatData.weaponFound.atk}</span>
                    {postCombatData.weaponFound.mag > 0 && <span style={{ color: '#9070c0' }}>MAG+{postCombatData.weaponFound.mag}</span>}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 mt-3">
                <button onClick={() => game.doRest()} className="btn-stone py-3.5 rounded-sm text-center">
                  <span className="font-display text-sm">🔥 Hoguera</span>
                  <span className="block text-[9px] font-type text-bone/35 mt-0.5">Cuerpo y cordura, +1 día</span>
                </button>
                <button onClick={() => game.advanceFloor()} className="btn-blood py-3.5 rounded-sm text-center">
                  <span className="font-display text-sm">Ascender ▸</span>
                  <span className="block text-[9px] font-type text-bone/35 mt-0.5">Mantener impulso</span>
                </button>
              </div>
            </div>
          )}

          {/* OBJETO ENCONTRADO */}
          {phase === 'itemFound' && (
            <div className="flex flex-col justify-end min-h-[70vh] p-4 animate-fadeIn">
              <div className="panel rounded-sm p-3 mb-3">
                <div ref={logRef} className="max-h-32 overflow-y-auto scroll-styled">
                  <LogList logs={game.combatLog} />
                </div>
              </div>
              {postCombatData?.weaponFound && (
                <div className="panel rounded-sm p-3 mb-3" style={{ borderLeftColor: 'rgba(180,120,30,0.4)', borderLeftWidth: 2 }}>
                  <p className="font-display font-bold text-sm text-bone/85">🗡 {postCombatData.weaponFound.name}</p>
                  <div className="flex gap-2 text-[10px] font-type mt-1">
                    <span className="text-amber-300">ATK+{postCombatData.weaponFound.atk}</span>
                    {postCombatData.weaponFound.mag > 0 && <span style={{ color: '#9070c0' }}>MAG+{postCombatData.weaponFound.mag}</span>}
                  </div>
                </div>
              )}
              {postCombatData?.itemFound && !postCombatData.weaponFound && (
                <div className="panel rounded-sm p-3 mb-3" style={{ borderLeftColor: 'rgba(34,120,34,0.4)', borderLeftWidth: 2 }}>
                  <p className="font-display font-bold text-sm text-green-300">✨ {postCombatData.itemFound}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => game.doRest()} className="btn-stone py-3 rounded-sm font-display text-sm">🔥 Hoguera</button>
                <button onClick={() => game.advanceFloor()} className="btn-blood py-3 rounded-sm font-display text-sm">Ascender ▸</button>
              </div>
            </div>
          )}

          {/* PISO VACÍO */}
          {phase === 'empty' && (
            <div className="flex flex-col justify-end min-h-[70vh] p-4 animate-fadeIn">
              <div className="panel rounded-sm p-4 mb-4 text-center">
                <p className="font-type text-bone/40 text-xs italic leading-relaxed">{pick(OBSERVATION_TEXTS.empty)}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => game.doRest()} className="btn-stone py-3 rounded-sm font-display text-sm">🔥 Hoguera</button>
                <button onClick={() => game.advanceFloor()} className="btn-blood py-3 rounded-sm font-display text-sm">Ascender ▸</button>
              </div>
            </div>
          )}
        </div>
      )}

      {game.hitFlash && <div className="fixed inset-0 z-30 pointer-events-none animate-hitFlash" />}

      <StatsModal game={game} open={showStats} onClose={() => setShowStats(false)} />
      <MenuModal game={game} open={showMenu} onClose={() => setShowMenu(false)}
        onOpenNotes={() => setShowNotes(true)} onOpenSettings={() => setShowSettings(true)} />
      <SettingsModal game={game} open={showSettings} onClose={() => setShowSettings(false)} />
      <Modal open={showNotes} onClose={() => setShowNotes(false)} title="📜 Notas Encontradas">
        {game.profile.foundNotes.length === 0 ? (
          <p className="font-type text-bone/40 text-sm text-center py-6">Aún no has encontrado notas.</p>
        ) : (
          <div className="space-y-3">
            {game.profile.foundNotes.map(idx => (
              <div key={idx} className="panel rounded-sm p-3">
                <p className="font-type text-xs text-bone/65 italic leading-relaxed">"{FOUND_NOTES[idx]}"</p>
              </div>
            ))}
          </div>
        )}
      </Modal>
      <FloorEventModal game={game} />
    </div>
  );
}
