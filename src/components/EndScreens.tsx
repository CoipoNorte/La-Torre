import type { GameApi } from '../hooks/useGame';
import { HISTORIA_DEATH_TEXTS } from '../data/historia';
import { CLASSES } from '../data/classes';

export function DeathScreen({ game }: { game: GameApi }) {
  const run = game.run;
  const cls = CLASSES.find(c => c.id === run?.className);
  return (
    <div className="min-h-full flex flex-col items-center justify-center p-6 stone-bg vignette" onClick={game.startAudio}>
      <div className="text-center animate-fadeIn" style={{ maxWidth: 380 }}>
        <div className="text-6xl mb-5 animate-pulse-slow" style={{ filter: 'drop-shadow(0 0 20px rgba(122,21,24,0.6))' }}>💀</div>
        <h1 className="font-display font-black text-2xl tracking-wider mb-3 text-red-400" style={{ textShadow: '0 2px 10px rgba(122,21,24,0.5)' }}>
          HAS CAÍDO
        </h1>
        {run && (
          <div className="panel rounded-sm p-4 mb-4">
            <div className="space-y-2 font-type text-sm text-bone/50">
              <p>Clase: <span className="text-bone/90 font-bold">{cls?.name}</span></p>
              <p>Piso alcanzado: <span className="text-bone/90 font-bold">{run.floor}</span></p>
              <p>Día: <span className="text-bone/90 font-bold">{run.day}</span></p>
              <p>Puntuación: <span className="text-amber-400 font-bold">{run.score}</span></p>
              <p>Enemigos derrotados: <span className="text-red-400 font-bold">{run.kills}</span></p>
            </div>
          </div>
        )}
        <div className="panel rounded-sm p-3 mb-5">
          <p className="font-type text-[11px] text-bone/50 italic leading-relaxed">
            {HISTORIA_DEATH_TEXTS[Math.floor(Math.random() * HISTORIA_DEATH_TEXTS.length)]}
          </p>
          <p className="font-type text-[10px] text-red-300/60 mt-2">
            Perdiste experiencia, técnicas y objetos de esta ascensión.
          </p>
        </div>
        <div className="space-y-2.5">
          <button onClick={() => { game.setRun(null); game.goToScreen('charSelect'); }} className="btn-blood w-full py-4 rounded-sm">
            ⚔️ Intentar de Nuevo
          </button>
          <button onClick={() => { game.setRun(null); game.goToScreen('start'); }} className="btn-stone w-full py-3 rounded-sm">
            Menú Principal
          </button>
        </div>
      </div>
    </div>
  );
}

export function VictoryScreen({ game }: { game: GameApi }) {
  const run = game.run;
  const cls = CLASSES.find(c => c.id === run?.className);
  return (
    <div className="min-h-full flex flex-col items-center justify-center p-6 stone-bg vignette" onClick={game.startAudio}>
      <div className="text-center animate-fadeIn" style={{ maxWidth: 380 }}>
        <div className="text-6xl mb-5 animate-ember" style={{ filter: 'drop-shadow(0 0 24px rgba(194,65,12,0.6))' }}>👑</div>
        <h1 className="font-display font-black text-2xl tracking-wider mb-3" style={{ color: '#f0b429', textShadow: '0 2px 12px rgba(194,65,12,0.5)' }}>
          {run?.className === 'humano' ? 'ARTÍFICE DE LA GUERRA' : 'HAS LLEGADO A LA SIMA'}
        </h1>
        {run && (
          <div className="panel rounded-sm p-4 mb-4">
            <div className="space-y-2 font-type text-sm text-bone/50">
              <p>Clase: <span className="text-amber-300 font-bold">{cls?.name}</span> — ASCENDIDA</p>
              <p>Día final: <span className="text-bone/90 font-bold">{run.day}</span></p>
              <p>Puntuación: <span className="text-amber-400 font-bold">{run.score + 1000}</span></p>
            </div>
          </div>
        )}
        <p className="font-type text-bone/35 text-xs italic mb-5 leading-relaxed">
          "El humano disfrazado de héroe somete al mal y se convierte en él. La naturaleza se cumple."
        </p>
        <p className="font-type text-bone/45 text-[11px] mb-5 leading-relaxed">
          La cima está vacía. Derrotaste a su habitante. Ahora tú ocupas su lugar.
        </p>
        <div className="space-y-2.5">
          <button onClick={() => game.enterPostgame()} className="btn-blood w-full py-4 rounded-sm">
            👑 Reinar en la Sima (Postgame)
          </button>
          <button onClick={() => { game.setRun(null); game.goToScreen('charSelect'); }} className="btn-stone w-full py-3 rounded-sm">
            Nueva Ascensión
          </button>
          <button onClick={() => { game.setRun(null); game.goToScreen('start'); }} className="btn-stone w-full py-3 rounded-sm">
            Menú Principal
          </button>
        </div>
      </div>
    </div>
  );
}
