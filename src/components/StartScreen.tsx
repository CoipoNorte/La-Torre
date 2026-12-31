import { useRef, useState } from 'react';
import type { GameApi } from '../hooks/useGame';
import { Modal } from './ui';
import { SettingsModal } from './SettingsModal';
import { FOUND_NOTES } from '../data/notes';

export function StartScreen({ game }: { game: GameApi }) {
  const [showSettings, setShowSettings] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const eyeClicks = useRef(0);
  const eyeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const run = game.run;

  return (
    <div className="min-h-full flex flex-col items-center justify-end p-6 pb-10 overflow-y-auto vignette" onClick={game.startAudio}
      style={{ background: 'radial-gradient(ellipse at 50% 20%, rgba(100,40,20,0.12), transparent 50%), radial-gradient(ellipse at 50% 80%, rgba(20,15,30,0.8), transparent 60%), linear-gradient(180deg, #0c0a10 0%, #151218 30%, #1a161e 60%, #0e0c12 100%)' }}>
      <div className="text-center mb-8 animate-fadeIn" style={{ maxWidth: 400 }}>
        <button className="mb-5 relative w-24 h-44 mx-auto" onClick={(e) => {
          e.stopPropagation();
          eyeClicks.current++;
          if (eyeTimer.current) clearTimeout(eyeTimer.current);
          eyeTimer.current = setTimeout(() => { eyeClicks.current = 0; }, 2000);
          if (eyeClicks.current >= 7) { setShowDebug(true); eyeClicks.current = 0; }
        }}>
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-10 h-32 animate-pulse-slow" style={{
            background: 'linear-gradient(180deg, #1a1520 0%, #201822 30%, #2a2028 70%, #1a1520 100%)',
            clipPath: 'polygon(35% 0%, 50% -5%, 65% 0%, 62% 100%, 38% 100%)',
            boxShadow: '0 0 40px rgba(0,0,0,0.8)',
          }} />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-16" style={{
            background: 'linear-gradient(180deg, transparent 0%, #1a1520 40%, #201822 100%)',
            clipPath: 'polygon(50% 0%, 70% 100%, 30% 100%)',
          }} />
          <div className="absolute top-12 left-1/2 -translate-x-1/2 w-3 h-2 rounded-full animate-ember" style={{
            background: 'radial-gradient(ellipse, rgba(220,100,20,0.9), rgba(180,40,20,0.4), transparent)',
            boxShadow: '0 0 12px rgba(200,80,20,0.6), 0 0 30px rgba(200,60,10,0.3)',
          }} />
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 70%, rgba(40,35,50,0.5), transparent 70%)' }} />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-40 h-12" style={{ background: 'radial-gradient(ellipse at 50% 100%, rgba(30,25,40,0.7), transparent 70%)' }} />
        </button>
        <h1 className="font-display font-black leading-tight mb-3 animate-ember"
          style={{ fontSize: 32, color: '#e0cba0', letterSpacing: '0.08em' }}>
          LA TORRE
        </h1>
        <div className="divider-rune w-36 mx-auto my-3" />
        <p className="font-type text-[10px] text-bone/45 leading-relaxed max-w-[320px] mx-auto">
          La torre oscura se alza en todos los tiempos y en todos los lugares.<br />
          Nos llama. Si subes a su sima, conocerás todas las respuestas.
        </p>
      </div>

      <div className="w-full space-y-2.5 animate-riseIn" style={{ maxWidth: 340 }}>
        {run && (
          <button onClick={(e) => { e.stopPropagation(); game.continueGame(); }} className="btn-blood w-full py-4 rounded-sm text-base">
            {run.postgame ? `👑 Continuar · La Sima (Piso ${run.postgame.floor})` : `⚔ Continuar · Piso ${run.floor}`}
          </button>
        )}
        <button onClick={() => game.goToScreen('charSelect')} className={`${run ? 'btn-stone' : 'btn-blood'} w-full py-4 rounded-sm text-base`}>
          Nueva Ascensión
        </button>
        <button onClick={() => game.goToScreen('bestiary')} className="btn-stone w-full py-3 rounded-sm text-sm">
          📖 Compendio
        </button>
        <button onClick={() => game.goToScreen('scores')} className="btn-stone w-full py-3 rounded-sm text-sm">
          🏆 Crónicas
        </button>
        <button onClick={() => { game.startAudio(); setShowSettings(true); }} className="btn-stone w-full py-3 rounded-sm text-sm">
          ⚙ Opciones
        </button>
      </div>

      <SettingsModal game={game} open={showSettings} onClose={() => setShowSettings(false)} />

      <Modal open={showDebug} onClose={() => setShowDebug(false)} title="🔧 Modo Desarrollador">
        <div className="space-y-2">
          <button onClick={() => game.debugUnlockAll()} className="btn-stone w-full py-2 rounded-sm text-xs">
            🌟 Desbloquear TODO (bestiario, clases, notas, objetos)
          </button>
          {run && (
            <>
              <div className="divider-rune" />
              <p className="label">Editor de PJ ({run.className} Nv{run.level})</p>
              <div className="grid grid-cols-3 gap-1 mt-2">
                {(['hp', 'mp', 'atk', 'def', 'mag', 'int', 'spd', 'lck'] as const).map(st => (
                  <button key={st} onClick={() => {
                    const ns = { ...run.stats };
                    if (st === 'hp') { ns.maxHp += 50; ns.hp = ns.maxHp; }
                    else if (st === 'mp') { ns.maxMp += 30; ns.mp = ns.maxMp; }
                    else { (ns as unknown as Record<string, number>)[st] += 10; }
                    game.debugEditRun({ stats: ns, permStats: { ...ns, hp: ns.maxHp, mp: ns.maxMp } });
                  }} className="btn-stone py-1.5 rounded-sm text-[10px] font-type">
                    +{st === 'hp' ? '50' : st === 'mp' ? '30' : '10'} {st.toUpperCase()}
                  </button>
                ))}
                <button onClick={() => game.debugEditRun({ level: Math.min(60, run.level + 5), exp: 0 })} className="btn-stone py-1.5 rounded-sm text-[10px] font-type">+5 LVL</button>
                <button onClick={() => game.debugEditRun({ hunger: 70, energy: 90, sanity: 80 })} className="btn-stone py-1.5 rounded-sm text-[10px] font-type">🍖 Fill</button>
                <button onClick={() => game.debugEditRun({ stats: { ...run.stats, hp: run.stats.maxHp, mp: run.stats.maxMp } })} className="btn-stone py-1.5 rounded-sm text-[10px] font-type">💚 Full</button>
              </div>
            </>
          )}
          <p className="font-type text-[10px] text-bone/30 text-center pt-2">
            Notas totales en la torre: {FOUND_NOTES.length}
          </p>
        </div>
      </Modal>
    </div>
  );
}
