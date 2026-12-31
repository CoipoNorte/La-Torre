import { useState } from 'react';
import type { GameApi } from '../hooks/useGame';
import { CLASSES } from '../data/classes';
import { HISTORIA_INTRO } from '../data/historia';
import { Modal } from './ui';

export function CharacterSelectScreen({ game }: { game: GameApi }) {
  const [pendingClass, setPendingClass] = useState<string | null>(null);
  const pendingDef = CLASSES.find(c => c.id === pendingClass);

  return (
    <div className="min-h-full p-4 overflow-y-auto stone-bg vignette" onClick={game.startAudio}>
      <div className="mx-auto" style={{ maxWidth: 420 }}>
        <button onClick={() => game.goToScreen('start')} className="font-type text-bone/50 mb-3 text-sm">← Volver</button>
        <h2 className="font-display text-xl tracking-wider mb-1">Elige tu Legado</h2>
        <p className="font-type text-[11px] text-bone/40 mb-4 leading-relaxed">
          La torre atrae a todos los tiempos y lugares. Al principio puedes ser Escudero, Aprendiz de Hechicero o Joven Ratero.
        </p>
        <div className="space-y-2.5">
          {CLASSES.map(cls => {
            const locked = cls.locked && !game.profile.unlockedClasses.includes(cls.id);
            const ascended = game.profile.ascendedClasses.includes(cls.id);
            return (
              <button key={cls.id} disabled={locked}
                onClick={() => setPendingClass(cls.id)}
                className={`w-full panel rounded-sm p-3 text-left active:scale-[.98] transition ${locked ? 'opacity-35' : ''}`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-display font-bold tracking-wide text-bone/90">{cls.name}</span>
                  <div className="flex gap-1.5">
                    {ascended && <span className="text-[9px] font-type bg-amber-900/40 text-amber-300 px-1.5 py-0.5 rounded">👑 Ascendido</span>}
                    {locked && <span className="text-[9px] font-type bg-red-950/50 text-red-400 px-1.5 py-0.5 rounded">🔒 {cls.unlockReq}</span>}
                  </div>
                </div>
                <p className="font-type text-bone/45 text-xs mb-2">{cls.desc}</p>
                <div className="grid grid-cols-3 gap-x-3 gap-y-1 text-[10px] font-type">
                  {(['hp', 'atk', 'def', 'mag', 'spd', 'lck'] as const).map(stat => (
                    <div key={stat} className="flex items-center gap-1">
                      <span className="text-bone/30 uppercase w-6">{stat}</span>
                      <div className="flex-1 h-1 rounded-full bg-black/40 overflow-hidden">
                        <div className="h-full rounded-full" style={{
                          width: `${((cls.stats[stat] || 0) / (cls.caps[stat] || 100)) * 100}%`,
                          background: stat === 'hp' ? '#a11c1f' : stat === 'atk' ? '#b45309' : stat === 'def' ? '#6b6b6b' : stat === 'mag' ? '#7e22ce' : stat === 'spd' ? '#15803d' : '#d97706',
                        }} />
                      </div>
                      <span className="text-bone/40 w-4 text-right">{cls.stats[stat]}</span>
                    </div>
                  ))}
                </div>
                <p className="font-type text-bone/25 text-[10px] mt-2 italic leading-relaxed">{cls.lore.slice(0, 90)}...</p>
              </button>
            );
          })}
        </div>
      </div>

      <Modal open={!!pendingClass} onClose={() => setPendingClass(null)} title={pendingDef?.name || ''}>
        <div className="text-center py-2">
          <div className="text-5xl mb-4 animate-pulse-slow">🏔️</div>
          <p className="font-type text-sm text-bone/80 leading-relaxed mb-3 italic">
            {HISTORIA_INTRO[0]}
          </p>
          {pendingDef && (
            <p className="font-type text-xs text-bone/55 leading-relaxed mb-4">
              {pendingDef.lore}
            </p>
          )}
          <p className="font-type text-sm text-bone/60 leading-relaxed mb-5">
            Te adentras por alguna razón... La torre te llama.
          </p>
          <p className="font-type text-[10px] text-amber-300/60 mb-4">
            Roguelike: si caes, perderás experiencia, técnicas y todo lo de esta partida.
          </p>
          <button onClick={() => { if (pendingClass) { setPendingClass(null); game.startNewGame(pendingClass); } }}
            className="btn-blood w-full py-4 rounded-sm font-display text-base">
            Entrar a la Torre
          </button>
        </div>
      </Modal>
    </div>
  );
}
