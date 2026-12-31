import { useEffect, useRef, useState } from 'react';
import type { GameApi } from '../hooks/useGame';
import type { Ability } from '../types/game';
import { ABILITIES, CLASS_ATTACKS } from '../data/abilities';
import { ENEMY_ELEMENTS, ELEMENT_INFO, GREED_INFO } from '../data/historia';
import { getEnemyGreed } from '../game/social';
import { weaponElement } from '../game/combat';
import { Modal, FloorHeader, LogList } from './ui';
import { Backpack } from './Backpack';

const PASSIVE_SPECIALS = ['lastStand', 'resurrect', 'survive'];

type ActionModal = null | 'skills' | 'magic' | 'items' | 'swap' | 'special' | 'attack';

export function CombatView({ game }: { game: GameApi }) {
  const run = game.run!;
  const enemy = game.enemy!;
  const stats = game.statsOf(run);
  const cls = game.getClass(run.className);
  const weapon = game.getWeapon(run);
  const [actionModal, setActionModal] = useState<ActionModal>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [game.combatLog]);

  // Atajos de teclado
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (game.phase !== 'combat' || !game.playerTurn) return;
      if (actionModal) {
        if (e.key === 'Escape') setActionModal(null);
        return;
      }
      const cAb = game.getClassAbility(run.className);
      if (e.key === '1') { if (cAb) game.doCombatAction('ability', { abilityId: cAb.id }); else game.doCombatAction('defend'); }
      if (e.key === '2') setActionModal('skills');
      if (e.key === '3') setActionModal('attack');
      if (e.key === '4') setActionModal('magic');
      if (e.key === '5') setActionModal('items');
      if (e.key === '6') setActionModal('special');
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  const eData = ENEMY_ELEMENTS[enemy.def.id];
  const greed = getEnemyGreed(enemy.def);
  const weaponEl = ELEMENT_INFO[weaponElement(run)];

  return (
    <div className="flex-1 flex flex-col animate-fadeIn">
      <div className="flex-1 overflow-y-auto scroll-styled mx-auto w-full" style={{ maxWidth: 620, paddingBottom: 120 }}>
        <FloorHeader floor={run.floor} day={run.day} phase={game.phase} />

        {/* Panel del enemigo */}
        <div className="relative px-4 pt-2 pb-4" style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(122,21,24,0.18), transparent 70%)' }}>
          <div className={`${game.shakeEnemy ? 'animate-shake' : ''} flex flex-col items-center`}>
            <div className={`relative text-6xl mb-2 ${game.enemyLunge ? 'animate-enemyLunge' : enemy.def.isBoss ? 'animate-ember' : 'animate-bob'}`}
              style={{ filter: 'drop-shadow(0 4px 14px rgba(122,21,24,0.6))' }}>
              {enemy.def.emoji}
              {game.floatDmg && game.floatDmg.side === 'enemy' && (
                <span key={game.floatDmg.id}
                  className={`absolute left-1/2 -translate-x-1/2 -top-2 animate-floatUp font-display font-black ${game.floatDmg.crit ? 'text-amber-300 text-2xl' : 'text-red-300 text-xl'}`}
                  style={{ textShadow: '0 2px 6px #000' }}>
                  -{game.floatDmg.val}{game.floatDmg.crit ? '!' : ''}
                </span>
              )}
            </div>
            <div className="font-display font-bold text-lg text-center tracking-wide" style={{ color: enemy.def.isBoss ? '#f0b429' : '#e0cba0' }}>
              {enemy.def.isBoss ? '👑 ' : ''}{enemy.def.name}
            </div>
            <div className="flex flex-wrap justify-center gap-1 mt-1">
              <span className="text-[9px] font-type px-1.5 py-0.5 rounded bg-black/40 text-bone/60">
                {GREED_INFO[greed].icon} Codicia {GREED_INFO[greed].label}
              </span>
              {(eData?.weak || []).map(el => (
                <span key={el} className="text-[9px] font-type px-1.5 py-0.5 rounded bg-green-950/60 text-green-300 border border-green-800/40">
                  Débil: {ELEMENT_INFO[el].icon} {ELEMENT_INFO[el].label}
                </span>
              ))}
              {(eData?.resist || []).map(el => (
                <span key={el} className="text-[9px] font-type px-1.5 py-0.5 rounded bg-red-950/60 text-red-300 border border-red-800/40">
                  Resiste: {ELEMENT_INFO[el].icon} {ELEMENT_INFO[el].label}
                </span>
              ))}
            </div>
            {game.ambushState === 'player' && game.ambushTurns > 0 && (
              <span className="mt-1 text-[10px] font-display tracking-widest bg-green-900/40 text-green-300 border border-green-500/30 px-2 py-0.5 rounded">SORPRENDIDO</span>
            )}
            {game.ambushState === 'enemy' && (
              <span className="mt-1 text-[10px] font-display tracking-widest bg-red-900/50 text-red-300 border border-red-500/40 px-2 py-0.5 rounded animate-pulse-slow">TE ACECHA</span>
            )}
            <div className="w-full mt-3 max-w-[380px]">
              <div className="flex justify-between text-[11px] font-type mb-1">
                <span className="text-red-300/80">♥ VITALIDAD</span>
                <span className="text-bone/60">{enemy.hp}/{enemy.maxHp}</span>
              </div>
              <div className="h-3 rounded-sm bg-black/60 border border-red-900/40 overflow-hidden">
                <div className="h-full transition-all duration-500 ease-out" style={{
                  width: `${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%`,
                  background: enemy.hp < enemy.maxHp * 0.25
                    ? 'linear-gradient(90deg,#dc2626,#ef4444)'
                    : enemy.def.isBoss
                      ? 'linear-gradient(90deg,#7a1518,#c2410c,#f0b429)'
                      : 'linear-gradient(90deg,#5a0e10,#a11c1f)',
                }} />
              </div>
              <div className="min-h-[26px] mt-2 flex gap-1 flex-wrap justify-center">
                {enemy.buffs.map((b, i) => (
                  <span key={i} className="text-[10px] font-type bg-red-950/60 text-red-300 border border-red-800/40 px-1.5 py-0.5 rounded">
                    {b.name} {b.turns > 1 ? `${b.turns}` : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Registro de combate */}
        <div ref={logRef} className="min-h-[80px] max-h-[45vh] overflow-y-auto scroll-styled px-4 py-3">
          <LogList logs={game.combatLog} />
        </div>

        {run.buffs.length > 0 && (
          <div className="px-4 py-1 flex items-center gap-1 flex-wrap">
            {run.buffs.map((b, i) => (
              <span key={i} className={`px-1.5 py-0.5 rounded text-[9px] font-type ${b.value && b.value > 0 ? 'text-green-300 bg-green-900/30' : 'text-red-300 bg-red-900/30'}`}>
                {b.name} {b.turns}t
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Barra inferior fija */}
      <div className={`fixed bottom-0 left-0 right-0 z-40 ${game.hitFlash ? 'animate-menuShake' : ''}`} style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="mx-auto" style={{ maxWidth: 620 }}>
          <div className={`border-t px-2.5 py-1 ${game.shakePlayer ? 'animate-playerRecoil' : ''}`}
            style={{ background: 'linear-gradient(180deg,#1a160f,#12100a)', borderColor: 'rgba(140,120,80,0.15)' }}>
            <div className="flex items-center gap-1.5 mb-0.5 relative">
              <span className="text-[9px] font-type text-red-400">♥{run.stats.hp}</span>
              <div className="flex-1 h-1.5 rounded-sm overflow-hidden" style={{ background: 'rgba(0,0,0,0.6)' }}>
                <div className="h-full transition-all duration-500" style={{ width: `${(run.stats.hp / run.stats.maxHp) * 100}%`, background: run.stats.hp < run.stats.maxHp * 0.25 ? '#dc2626' : '#7a1518' }} />
              </div>
              <span className="text-[9px] font-type text-blue-300">◆{run.stats.mp}</span>
              <div className="w-10 h-1 rounded-sm overflow-hidden" style={{ background: 'rgba(0,0,0,0.6)' }}>
                <div className="h-full transition-all duration-500" style={{ width: `${(run.stats.mp / run.stats.maxMp) * 100}%`, background: '#1e40af' }} />
              </div>
              {game.floatDmg && game.floatDmg.side === 'player' && (
                <span key={game.floatDmg.id} className="absolute -top-3 left-1/4 animate-floatUp font-display font-bold text-red-400 text-xs" style={{ textShadow: '0 1px 4px #000' }}>
                  -{game.floatDmg.val}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setActionModal('swap')} className="flex items-center gap-1 text-left active:opacity-80 min-w-0 flex-shrink">
                <span className="text-amber-400 text-xs">🗡</span>
                <span className="font-type text-[10px] text-bone/55 truncate max-w-[90px]">{weapon?.name || '—'}</span>
                {weapon?.selfHarm && <span className="text-red-400 text-[8px]">⚠</span>}
                <span className="font-type text-[8px] text-bone/20">🔄</span>
              </button>
              <div className="flex items-center gap-1.5 text-[9px] font-type flex-shrink-0 mr-auto">
                <span className="text-amber-300">⚔{stats.atk}</span>
                <span className="text-stone-400">●{stats.def}</span>
                <span style={{ color: '#9070c0' }}>★{stats.mag}</span>
                <span className="text-green-300">»{stats.spd}</span>
                <span className="text-bone/40">Arma: {weaponEl.icon}</span>
              </div>
              <button onClick={() => game.toggleMode('dialogue')} className="btn-stone px-2 py-1 rounded-sm text-[9px] font-display tracking-wider">
                🗣 Dialogar
              </button>
            </div>
          </div>

          <div style={{ background: 'linear-gradient(180deg,#14100c,#0c0906)' }}>
            {game.playerTurn ? (
              <div className="grid grid-cols-6 gap-1 p-1.5">
                {(() => {
                  const cAb = game.getClassAbility(run.className);
                  const atkInfo = CLASS_ATTACKS[run.className] || { name: 'Atacar', icon: '⚔️' };
                  const hasSpecial = (cls?.specials || []).some(sp => run.stats.mas >= sp.mas);
                  return [
                    { k: 'classAb', icon: cAb?.icon || '🛡️', label: cAb?.name?.slice(0, 7) || 'Clase', on: () => cAb ? game.doCombatAction('ability', { abilityId: cAb.id }) : game.doCombatAction('defend'), dis: false },
                    { k: 'skills', icon: '💢', label: 'Técnica', on: () => setActionModal('skills'), dis: run.skills.length === 0 },
                    { k: 'attack', icon: atkInfo.icon, label: atkInfo.name.slice(0, 8), on: () => setActionModal('attack'), dis: false },
                    { k: 'magic', icon: '🔮', label: 'Magia', on: () => setActionModal('magic'), dis: run.magics.length === 0 },
                    { k: 'items', icon: '🎒', label: 'Mochila', on: () => setActionModal('items'), dis: false },
                    { k: 'special', icon: '🌟', label: 'Especial', on: () => setActionModal('special'), dis: !hasSpecial },
                  ];
                })().map(b => (
                  <button key={b.k} onClick={b.on} disabled={b.dis}
                    className={`flex flex-col items-center justify-center py-2.5 rounded-sm ${b.k === 'attack' ? 'btn-blood' : 'btn-stone'} ${b.dis ? 'opacity-25' : ''}`}
                    style={{ minHeight: 52 }}>
                    <span className="text-xl leading-none">{b.icon}</span>
                    <span className="text-[8px] font-display tracking-widest mt-1 uppercase">{b.label}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="py-5 text-center">
                <span className="font-type text-sm text-red-300/60 animate-pulse-slow">
                  {enemy.def.emoji} {enemy.def.name} actúa...
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modales de acción */}
      {actionModal === 'attack' && (
        <Modal open onClose={() => setActionModal(null)} title="🎯 Elegir a dónde atacar">
          <p className="text-[11px] font-type text-bone/40 mb-3">
            Conocer al enemigo importa. Apunta a una parte del cuerpo: cada una tiene su efecto.
          </p>
          {game.BODY_PARTS.map(part => (
            <button key={part.id} onClick={() => { setActionModal(null); game.doCombatAction('attack', { bodyPart: part.id }); }}
              className="w-full text-left panel rounded-sm p-3 mb-2 active:scale-[.98]">
              <div className="flex justify-between items-center">
                <span className="font-display font-bold">{part.icon} {part.name}</span>
                <span className="text-[10px] font-type text-amber-300">×{part.damageMult}</span>
              </div>
              <p className="text-xs text-bone/50 font-type mt-1">{part.desc}</p>
            </button>
          ))}
        </Modal>
      )}
      {actionModal === 'skills' && (
        <Modal open onClose={() => setActionModal(null)} title="✴ Técnicas de Combate">
          {run.skills.length === 0 ? <p className="text-bone/40 font-type text-sm text-center py-6">No conoces ninguna.</p> :
            (run.skills.map(id => ABILITIES.find(a => a.id === id)).filter(Boolean) as Ability[]).map(ab => (
              <button key={ab.id} disabled={run.stats.mp < ab.cost}
                onClick={() => { setActionModal(null); game.doCombatAction('ability', { abilityId: ab.id }); }}
                className={`w-full text-left panel rounded-sm p-3 mb-2 active:scale-[.98] transition ${run.stats.mp < ab.cost ? 'opacity-40' : 'hover:border-amber-700/40'}`}>
                <div className="flex justify-between items-center">
                  <span className="font-display font-bold">{ab.icon} {ab.name}</span>
                  <span className="text-[11px] font-type text-blue-300">{ab.cost} MP</span>
                </div>
                <p className="text-xs text-bone/50 font-type mt-1">{ab.desc}</p>
              </button>
            ))}
        </Modal>
      )}
      {actionModal === 'magic' && (
        <Modal open onClose={() => setActionModal(null)} title="☄ Grimorio">
          {run.magics.length === 0 ? <p className="text-bone/40 font-type text-sm text-center py-6">No conoces ninguna.</p> :
            (run.magics.map(id => ABILITIES.find(a => a.id === id)).filter(Boolean) as Ability[]).map(ab => (
              <button key={ab.id} disabled={run.stats.mp < ab.cost}
                onClick={() => { setActionModal(null); game.doCombatAction('ability', { abilityId: ab.id }); }}
                className={`w-full text-left panel rounded-sm p-3 mb-2 active:scale-[.98] transition ${run.stats.mp < ab.cost ? 'opacity-40' : 'hover:border-amber-700/40'}`}>
                <div className="flex justify-between items-center">
                  <span className="font-display font-bold">{ab.icon} {ab.name}</span>
                  <span className="text-[11px] font-type text-blue-300">{ab.cost} MP</span>
                </div>
                <p className="text-xs text-bone/50 font-type mt-1">{ab.desc}</p>
              </button>
            ))}
        </Modal>
      )}
      {actionModal === 'special' && (
        <Modal open onClose={() => setActionModal(null)} title="🌟 Especiales de Clase">
          <p className="text-[11px] font-type text-bone/40 mb-3">Se desbloquean con MAS. Los pasivos se activan solos en combate.</p>
          {(cls?.specials || []).map(sp => {
            const unlocked = run.stats.mas >= sp.mas;
            const passive = PASSIVE_SPECIALS.includes(sp.effect);
            return (
              <button key={sp.effect} disabled={!unlocked || passive}
                onClick={() => { setActionModal(null); game.doCombatAction('special', { specialEffect: sp.effect }); }}
                className={`w-full text-left panel rounded-sm p-3 mb-2 active:scale-[.98] ${!unlocked ? 'opacity-40' : ''}`}>
                <div className="flex justify-between items-center">
                  <span className="font-display font-bold text-sm">{sp.name}</span>
                  <span className={`text-[10px] font-type ${unlocked ? 'text-amber-300' : 'text-bone/30'}`}>MAS {sp.mas}</span>
                </div>
                <p className="text-xs text-bone/50 font-type mt-1">{sp.desc}</p>
                {passive && unlocked && <p className="text-[10px] font-type text-cyan-300 mt-1">Pasiva: se activa automáticamente.</p>}
                {!unlocked && <p className="text-[10px] font-type text-red-300/60 mt-1">🔒 Bloqueado</p>}
              </button>
            );
          })}
        </Modal>
      )}
      {actionModal === 'items' && (
        <Modal open onClose={() => setActionModal(null)} title="🎒 Mochila">
          <Backpack game={game} inCombat />
        </Modal>
      )}
      {actionModal === 'swap' && (
        <Modal open onClose={() => setActionModal(null)} title="🔄 Cambiar Arma">
          <p className="text-xs font-type text-amber-300/70 mb-3">⚠ Cambiar de arma consume tu turno.</p>
          {run.weapons.map((w, i) => (
            <button key={i} disabled={i === run.equippedWeapon}
              onClick={() => { setActionModal(null); game.doCombatAction('swap', { weaponIdx: i }); }}
              className={`w-full text-left panel rounded-sm p-3 mb-2 active:scale-[.98] ${i === run.equippedWeapon ? 'opacity-40 border-amber-700/40' : 'hover:border-amber-700/40'}`}>
              <div className="flex justify-between">
                <span className="font-display font-bold">🗡 {w.name}</span>
                {i === run.equippedWeapon && <span className="text-[10px] font-type text-amber-300">EQUIPADA</span>}
              </div>
              <div className="flex gap-2 text-[11px] font-type mt-1">
                <span className="text-amber-300">ATK+{w.atk}</span>
                {w.mag > 0 && <span style={{ color: '#9070c0' }}>MAG+{w.mag}</span>}
                {w.spd !== 0 && <span className={w.spd > 0 ? 'text-green-300' : 'text-red-300'}>SPD{w.spd > 0 ? '+' : ''}{w.spd}</span>}
              </div>
              {w.effectDesc && <p className={`text-[10px] font-type mt-1 ${w.selfHarm ? 'text-red-300' : 'text-green-300'}`}>{w.selfHarm ? '⚠ ' : '✦ '}{w.effectDesc}</p>}
            </button>
          ))}
        </Modal>
      )}
    </div>
  );
}
