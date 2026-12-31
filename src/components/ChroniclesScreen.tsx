import { useState } from 'react';
import type { GameApi } from '../hooks/useGame';
import { CLASSES } from '../data/classes';
import { FOUND_NOTES } from '../data/notes';
import { HISTORIA_TOWER_LORE } from '../data/historia';
import { TabButton } from './ui';

export function ChroniclesScreen({ game }: { game: GameApi }) {
  const [tab, setTab] = useState(0);
  const profile = game.profile;

  return (
    <div className="min-h-full p-4 overflow-y-auto stone-bg vignette">
      <div className="mx-auto" style={{ maxWidth: 420 }}>
        <button onClick={() => game.goToScreen('start')} className="font-type text-bone/50 mb-3 text-sm">← Volver</button>
        <h2 className="font-display text-2xl tracking-wider mb-3">Crónicas</h2>
        <div className="flex gap-1 mb-3 overflow-x-auto">
          {['Récords', 'Lore', 'Notas'].map((t, i) => (
            <TabButton key={t} active={tab === i} onClick={() => setTab(i)}>{t}</TabButton>
          ))}
        </div>

        {tab === 0 && (
          profile.highScores.length === 0 ? (
            <div className="panel rounded-sm p-6 text-center"><p className="font-type text-bone/35">Las crónicas aguardan tu legado.</p></div>
          ) : (
            <div className="space-y-2">
              {profile.highScores.map((s, i) => (
                <div key={i} className="panel rounded-sm p-3 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-lg" style={{ color: i === 0 ? '#f0b429' : i === 1 ? '#a0a0a0' : i === 2 ? '#b45309' : '#6b5b3a' }}>
                      {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
                    </span>
                    <div>
                      <span className="font-display text-sm text-bone/85">{CLASSES.find(c => c.id === s.cls)?.name || s.cls}</span>
                      <span className="font-type text-[10px] text-bone/40 ml-2">Piso {s.floor} · Día {s.day}</span>
                    </div>
                  </div>
                  <span className="font-display font-bold text-amber-400">{s.score}</span>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 1 && (
          <div className="space-y-3">
            {HISTORIA_TOWER_LORE.map((lp, i) => (
              <div key={i} className="panel rounded-sm p-3">
                <p className="font-display text-xs text-amber-300 mb-1">{lp.title}</p>
                <p className="font-type text-[11px] text-bone/60 leading-relaxed">{lp.text}</p>
              </div>
            ))}
          </div>
        )}

        {tab === 2 && (
          profile.foundNotes.length === 0 ? (
            <div className="panel rounded-sm p-6 text-center"><p className="font-type text-bone/35">Aún no has encontrado notas.</p></div>
          ) : (
            <div className="space-y-2">
              {profile.foundNotes.map(idx => (
                <div key={idx} className="panel rounded-sm p-2.5">
                  <p className="font-type text-[11px] text-bone/60 italic leading-relaxed">"{FOUND_NOTES[idx]}"</p>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}
