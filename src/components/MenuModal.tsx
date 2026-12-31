import { useState } from 'react';
import type { GameApi } from '../hooks/useGame';
import { Modal } from './ui';
import { getWeaponForFloor, getFoodForFloor, getPotionForFloor } from '../data/items';
import { FOUND_NOTES } from '../data/notes';

export function MenuModal({ game, open, onClose, onOpenNotes, onOpenSettings }: {
  game: GameApi; open: boolean; onClose: () => void; onOpenNotes: () => void; onOpenSettings: () => void;
}) {
  const [debugInGame, setDebugInGame] = useState(false);
  const [showAbandon, setShowAbandon] = useState(false);
  const run = game.run;

  return (
    <>
      <Modal open={open} onClose={onClose} title="☰ Menú">
        <div className="space-y-2">
          <button onClick={() => { onClose(); onOpenNotes(); }} className="btn-stone w-full py-3 rounded-sm text-left px-4 text-sm">
            📜 Notas Encontradas ({game.profile.foundNotes.length}/{FOUND_NOTES.length})
          </button>
          <button onClick={() => { onClose(); onOpenSettings(); }} className="btn-stone w-full py-3 rounded-sm text-left px-4 text-sm">
            ⚙ Opciones de Audio
          </button>
          {debugInGame && run && (
            <>
              <div className="divider-rune my-2" />
              <p className="label text-[9px] mb-1">🔧 Editor Debug</p>
              <div className="grid grid-cols-3 gap-1">
                {(['hp', 'mp', 'atk', 'def', 'mag', 'int', 'spd', 'lck'] as const).map(st => (
                  <button key={st} onClick={() => {
                    const ns = { ...run.stats };
                    if (st === 'hp') { ns.maxHp += 50; ns.hp = ns.maxHp; }
                    else if (st === 'mp') { ns.maxMp += 30; ns.mp = ns.maxMp; }
                    else { (ns as unknown as Record<string, number>)[st] += 10; }
                    game.setRun({ ...run, stats: ns, permStats: { ...ns, hp: ns.maxHp, mp: ns.maxMp } });
                  }} className="btn-stone py-1 rounded-sm text-[9px] font-type">+{st.toUpperCase()}</button>
                ))}
                <button onClick={() => game.setRun({ ...run, level: Math.min(60, run.level + 5), exp: 0 })} className="btn-stone py-1 rounded-sm text-[9px] font-type">+5 LVL</button>
                <button onClick={() => game.setRun({ ...run, hunger: 70, energy: 90, sanity: 80 })} className="btn-stone py-1 rounded-sm text-[9px] font-type">🍖Fill</button>
                <button onClick={() => game.setRun({ ...run, gold: run.gold + 100 })} className="btn-stone py-1 rounded-sm text-[9px] font-type">+100🪙</button>
                <button onClick={() => game.setRun({ ...run, stats: { ...run.stats, hp: run.stats.maxHp, mp: run.stats.maxMp } })} className="btn-stone py-1 rounded-sm text-[9px] font-type">💚Full</button>
                <button onClick={() => {
                  const w = getWeaponForFloor(run.floor + 20, 30);
                  if (run.weapons.length < 5) game.setRun({ ...run, weapons: [...run.weapons, w] });
                }} className="btn-stone py-1 rounded-sm text-[9px] font-type">+Arma</button>
                <button onClick={() => game.setRun({ ...run, foods: [...run.foods, getFoodForFloor(run.floor + 10, 30)] })} className="btn-stone py-1 rounded-sm text-[9px] font-type">+Comida</button>
                <button onClick={() => game.setRun({ ...run, potions: [...run.potions, getPotionForFloor(run.floor + 20)] })} className="btn-stone py-1 rounded-sm text-[9px] font-type">+Poción</button>
              </div>
            </>
          )}
          <div className="divider-rune my-3" />
          <button onClick={() => {
            onClose();
            if (run) game.setRun(run);
            game.goToScreen('start');
          }} className="btn-stone w-full py-3 rounded-sm text-left px-4 text-sm">
            🏠 Volver al Menú (guarda partida)
          </button>
          <button onClick={() => { onClose(); setShowAbandon(true); }}
            className="w-full py-3 rounded-sm text-sm font-display tracking-wide mt-2"
            style={{ background: 'linear-gradient(180deg,#4a0508,#2a0204)', border: '1px solid rgba(122,21,24,0.5)', color: '#e8a0a0' }}>
            ☠ Abandonar Partida
          </button>
          <button onClick={() => setDebugInGame(v => !v)} className="w-full py-1.5 rounded-sm text-[9px] font-type text-bone/25">
            🔧 debug: {debugInGame ? 'ON' : 'OFF'}
          </button>
        </div>
      </Modal>

      <Modal open={showAbandon} onClose={() => setShowAbandon(false)} title="☠ Abandonar Partida">
        <p className="font-type text-sm text-bone/70 mb-4 leading-relaxed">
          ¿Estás seguro? Perderás toda la partida: armas, comida, experiencia y técnicas.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setShowAbandon(false)} className="btn-stone py-3 rounded-sm font-display text-sm">Cancelar</button>
          <button onClick={() => { setShowAbandon(false); game.abandonRun(); }} className="btn-blood py-3 rounded-sm font-display text-sm">Abandonar</button>
        </div>
      </Modal>
    </>
  );
}
