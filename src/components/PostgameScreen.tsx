import type { GameApi } from '../hooks/useGame';
import { POSTGAME_BUILDINGS, POSTGAME_ENDINGS } from '../data/historia';
import { ENEMIES } from '../data/enemies';
import { LogList } from './ui';

export function PostgameScreen({ game }: { game: GameApi }) {
  const run = game.run;
  if (!run || !run.postgame) return null;
  const pg = run.postgame;
  const visitor = pg.pendingVisitor ? ENEMIES.find(e => e.id === pg.pendingVisitor) : null;

  return (
    <div className="min-h-full flex flex-col stone-bg vignette">
      <div className="sticky top-0 z-40 border-b border-rune/30" style={{ background: 'linear-gradient(180deg,#12100a,#0a0805)' }}>
        <div className="flex items-center justify-between px-3 py-2 mx-auto" style={{ maxWidth: 620 }}>
          <div>
            <p className="font-display text-sm tracking-widest text-amber-300">👑 LA SIMA</p>
            <p className="font-type text-[10px] text-bone/50">
              Piso {pg.floor} · Día {pg.day} · {run.className === 'humano' ? 'Artífice' : 'Habitante de la cima'}
            </p>
          </div>
          <div className="flex gap-2">
            {run.ending && (
              <button onClick={() => game.finishEnding()} className="btn-blood px-3 py-1.5 rounded-sm text-xs font-display">Terminar</button>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto scroll-styled mx-auto w-full p-4" style={{ maxWidth: 620 }}>
        {run.ending ? (
          <div className="panel rounded-sm p-5 text-center animate-fadeIn">
            <div className="text-5xl mb-4">{run.ending === 'sink' ? '🌑' : '🌅'}</div>
            <h2 className="font-display text-xl tracking-wider mb-3" style={{ color: run.ending === 'sink' ? '#c084fc' : '#f0b429' }}>
              {run.ending === 'sink' ? 'TE HUNDES EN LA OSCURIDAD' : 'SALES DE LA TORRE'}
            </h2>
            <p className="font-type text-sm text-bone/70 leading-relaxed mb-5">{POSTGAME_ENDINGS[run.ending]}</p>
            <p className="font-type text-[11px] text-bone/40 mb-4">
              Visitantes recibidos: {pg.visitorsServed} · Rechazados: {pg.visitorsRejected} · Construcciones: {pg.built.length}
            </p>
            <button onClick={() => game.finishEnding()} className="btn-blood w-full py-3 rounded-sm font-display">Volver al inicio</button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="panel rounded-sm p-3">
              <span className="label">Reservas de la Sima</span>
              <div className="grid grid-cols-4 gap-2 mt-2 text-center text-xs font-type">
                <div className="p-2 rounded-sm bg-black/30">🍖<br />{pg.food}</div>
                <div className="p-2 rounded-sm bg-black/30">🪙<br />{pg.gold}</div>
                <div className="p-2 rounded-sm bg-black/30">🩸<br />{pg.blood}</div>
                <div className="p-2 rounded-sm bg-black/30">💨<br />{pg.breath}</div>
              </div>
              <p className="font-type text-[10px] text-bone/35 mt-2">
                Recibidos: {pg.visitorsServed} · Rechazados: {pg.visitorsRejected}
              </p>
            </div>

            <div className="panel rounded-sm p-3">
              <span className="label">Visitantes</span>
              {visitor ? (
                <>
                  <div className="flex items-center gap-3 mt-2">
                    <span className="text-3xl">{visitor.emoji}</span>
                    <div>
                      <p className="font-display font-bold text-sm">{visitor.name}</p>
                      <p className="font-type text-[10px] text-bone/45">Ha subido hasta la sima, medio loco. Espera algo de ti.</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <button onClick={() => game.postgameAction('receive')} className="btn-blood py-2.5 rounded-sm text-xs font-display">🤝 Recibir</button>
                    <button onClick={() => game.postgameAction('reject')} className="btn-stone py-2.5 rounded-sm text-xs font-display">🚪 Rechazar</button>
                  </div>
                </>
              ) : (
                <button onClick={() => game.postgameAction('await')} className="btn-stone w-full py-2.5 rounded-sm text-xs font-display mt-2">
                  👁 Esperar a que alguien suba
                </button>
              )}
            </div>

            <div className="panel rounded-sm p-3">
              <span className="label">Construir en la Sima</span>
              <div className="space-y-2 mt-2">
                {POSTGAME_BUILDINGS.map(b => {
                  const built = pg.built.includes(b.id);
                  const costStr = Object.entries(b.cost).map(([k, v]) => `+${v} ${k}`).join(' ');
                  return (
                    <button key={b.id} disabled={built}
                      onClick={() => game.postgameAction('build', { buildingId: b.id })}
                      className={`w-full text-left panel rounded-sm p-2.5 active:scale-[.98] ${built ? 'opacity-40' : ''}`}>
                      <div className="flex justify-between items-center">
                        <span className="font-display font-bold text-sm">{b.icon} {b.name}</span>
                        <span className="text-[10px] font-type text-amber-300">{built ? 'CONSTRUIDO' : costStr}</span>
                      </div>
                      <p className="font-type text-[10px] text-bone/45 mt-1">{b.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="panel rounded-sm p-3">
              <span className="label">Descenso</span>
              {pg.floor > 1 ? (
                <>
                  <p className="font-type text-[11px] text-bone/50 mt-2 leading-relaxed">
                    Desde la sima, los recursos solo son los que traen los más fuertes. Baja piso a piso hasta el 1 para intentar salir.
                  </p>
                  <button onClick={() => game.postgameAction('descend')} className="btn-blood w-full py-2.5 rounded-sm text-xs font-display mt-2">
                    ▾ Bajar 10 pisos (cuesta 1 🩸 y 1 💨)
                  </button>
                </>
              ) : (
                <>
                  <p className="font-type text-[11px] text-amber-300/80 mt-2 leading-relaxed">
                    Estás en el piso 1. Puedes hundirte en la oscuridad de la torre y volverte un habitante más... o salir y morir fuera.
                  </p>
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <button onClick={() => game.postgameAction('sink')} className="btn-stone py-2.5 rounded-sm text-xs font-display">🌑 Hundirse</button>
                    <button onClick={() => game.postgameAction('leave')} className="btn-blood py-2.5 rounded-sm text-xs font-display">🌅 Salir y morir</button>
                  </div>
                </>
              )}
            </div>

            <div className="panel rounded-sm p-3">
              <span className="label">Diario de la Sima</span>
              <div className="mt-2 max-h-48 overflow-y-auto scroll-styled">
                <LogList logs={game.combatLog.slice(-20)} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
