import { useState } from 'react';
import type { GameApi } from '../hooks/useGame';
import { ENEMIES, ENEMY_EMOJI } from '../data/enemies';
import { WEAPONS, POTIONS, FOODS } from '../data/items';
import { ENEMY_ELEMENTS, ELEMENT_INFO } from '../data/historia';
import { TabButton } from './ui';

export function CompendiumScreen({ game }: { game: GameApi }) {
  const [tab, setTab] = useState(0);
  const profile = game.profile;
  const seenCount = Object.values(profile.bestiary).filter(b => b.seen).length;

  return (
    <div className="min-h-full p-4 overflow-y-auto stone-bg vignette">
      <div className="mx-auto" style={{ maxWidth: 420 }}>
        <button onClick={() => game.goToScreen('start')} className="font-type text-bone/50 mb-3 text-sm">← Volver</button>
        <h2 className="font-display text-xl tracking-wider mb-3">Compendio</h2>
        <div className="flex gap-1 mb-3 overflow-x-auto">
          {['Bestiario', 'Armas', 'Pociones', 'Comida'].map((t, i) => (
            <TabButton key={t} active={tab === i} onClick={() => setTab(i)}>{t}</TabButton>
          ))}
        </div>

        {tab === 0 && (
          <div className="space-y-2">
            <p className="font-type text-[10px] text-bone/40 mb-2">{seenCount}/{ENEMIES.length} criaturas</p>
            {ENEMIES.map(e => {
              const entry = profile.bestiary[e.id];
              const els = ENEMY_ELEMENTS[e.id];
              return (
                <div key={e.id} className={`panel rounded-sm p-2.5 flex items-start gap-2.5 ${entry?.seen ? '' : 'opacity-50'}`}>
                  <div className="text-2xl w-8 text-center flex-shrink-0">{entry?.seen ? (ENEMY_EMOJI[e.id] || e.emoji || '☠️') : '❓'}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center">
                      <span className="font-display text-sm font-bold text-bone/85">{entry?.seen ? e.name : '???'}{e.isBoss ? ' 👑' : ''}</span>
                      <span className="text-[9px] font-type text-bone/30">P{e.floors[0]}-{e.floors[1]}</span>
                    </div>
                    {entry?.seen && (
                      <>
                        <p className="text-bone/40 text-[10px] mt-0.5 font-type leading-relaxed">{e.lore.slice(0, 90)}...</p>
                        {els && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {(els.weak || []).map(el => (
                              <span key={el} className="text-[9px] font-type text-green-300">Débil: {ELEMENT_INFO[el].icon} {ELEMENT_INFO[el].label}</span>
                            ))}
                            {(els.resist || []).map(el => (
                              <span key={el} className="text-[9px] font-type text-red-300">Resiste: {ELEMENT_INFO[el].icon} {ELEMENT_INFO[el].label}</span>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                    {entry?.killed ? <span className="text-[9px] font-type text-red-400/50">☠{entry.killed}</span> : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 1 && (
          <div className="space-y-2">
            {WEAPONS.filter(w => profile.discoveredItems.includes(w.id)).length === 0 && <p className="font-type text-bone/35 text-center py-6">Aún no has descubierto armas.</p>}
            {WEAPONS.filter(w => profile.discoveredItems.includes(w.id)).map(w => (
              <div key={w.id} className="panel rounded-sm p-2.5">
                <div className="flex justify-between items-center">
                  <span className="font-display text-sm font-bold text-bone/85">🗡 {w.name}</span>
                  <span className="text-[9px] font-type text-bone/30">Tier {w.tier}</span>
                </div>
                <div className="flex gap-2 text-[10px] font-type mt-1">
                  <span className="text-amber-300">ATK+{w.atk}</span>
                  {w.mag > 0 && <span style={{ color: '#9070c0' }}>MAG+{w.mag}</span>}
                  {w.spd !== 0 && <span className={w.spd > 0 ? 'text-green-300' : 'text-red-300'}>SPD{w.spd > 0 ? '+' : ''}{w.spd}</span>}
                </div>
                {w.effectDesc && <p className={`text-[9px] font-type mt-0.5 ${w.selfHarm ? 'text-red-300' : 'text-green-300'}`}>{w.effectDesc}</p>}
                <p className="text-[9px] font-type text-bone/30 italic mt-0.5">{w.lore}</p>
              </div>
            ))}
          </div>
        )}

        {tab === 2 && (
          <div className="space-y-2">
            {POTIONS.filter(p => profile.discoveredItems.includes(p.id)).length === 0 && <p className="font-type text-bone/35 text-center py-6">Aún no has descubierto pociones.</p>}
            {POTIONS.filter(p => profile.discoveredItems.includes(p.id)).map(p => (
              <div key={p.id} className="panel rounded-sm p-2.5">
                <span className="font-display text-sm font-bold text-bone/85">🧪 {p.name}</span>
                <p className="text-[10px] font-type text-green-300 mt-0.5">{p.effectDesc}</p>
                <p className="text-[9px] font-type text-bone/30 italic mt-0.5">{p.lore}</p>
              </div>
            ))}
          </div>
        )}

        {tab === 3 && (
          <div className="space-y-2">
            {FOODS.filter(f => profile.discoveredItems.includes(f.id)).length === 0 && <p className="font-type text-bone/35 text-center py-6">Aún no has descubierto comida.</p>}
            {FOODS.filter(f => profile.discoveredItems.includes(f.id)).map(f => (
              <div key={f.id} className="panel rounded-sm p-2.5">
                <div className="flex justify-between items-center">
                  <span className="font-display text-sm font-bold text-bone/85">🍖 {f.name}</span>
                  <span className="text-[9px] font-type text-bone/30">{f.tier}</span>
                </div>
                <div className="flex gap-2 text-[10px] font-type mt-1">
                  <span className="text-amber-300">+{f.hunger}▣</span>
                  <span className="text-cyan-300">+{f.energy}◈</span>
                  {f.hpHeal && <span className="text-green-300">+{f.hpHeal}♥</span>}
                  {f.mpHeal && <span className="text-blue-300">+{f.mpHeal}◆</span>}
                </div>
                {f.effectDesc && <p className="text-[9px] font-type text-bone/40 mt-0.5">{f.effectDesc}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
