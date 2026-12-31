import { useEffect, useState } from 'react';
import type { GameApi } from '../hooks/useGame';
import type { Greed } from '../types/game';
import { GREED_INFO } from '../data/historia';
import { canNegotiate, getBribeDemand } from '../game/social';
import { Modal, FloorHeader, StatBar, LogList } from './ui';
import { Backpack } from './Backpack';

const GREEDS: Greed[] = ['sangre', 'aliento', 'oro', 'comida'];

export function SocialView({ game }: { game: GameApi }) {
  const run = game.run!;
  const enemy = game.enemy!;
  const social = game.social!;
  const negotiable = canNegotiate(enemy.def, run.day);
  const demand = getBribeDemand(social.greed, run, enemy.def);

  const [showBribe, setShowBribe] = useState(false);
  const [showBag, setShowBag] = useState(false);
  const [resource, setResource] = useState<Greed>(social.greed);
  const [amount, setAmount] = useState(demand);

  useEffect(() => {
    setResource(social.greed);
    setAmount(getBribeDemand(social.greed, run, enemy.def));
  }, [social.greed, run, enemy.def]);

  const resourceAvailable = () => {
    if (resource === 'oro') return run.gold;
    if (resource === 'sangre') return Math.max(0, run.stats.hp - 1);
    if (resource === 'aliento') return run.stats.mp;
    return run.foods.length;
  };

  return (
    <div className="flex-1 flex flex-col animate-fadeIn">
      <div className="flex-1 overflow-y-auto scroll-styled mx-auto w-full" style={{ maxWidth: 620, paddingBottom: 130 }}>
        <FloorHeader floor={run.floor} day={run.day} phase={game.phase} />

        <div className="px-4 pb-3">
          <div className="panel rounded-sm p-3 mb-3">
            <div className="flex items-center gap-3">
              <span className="text-4xl">{enemy.def.emoji}</span>
              <div className="flex-1">
                <p className="font-display font-bold text-bone/90">{enemy.def.isBoss ? '👑 ' : ''}{enemy.def.name}</p>
                <p className="text-[11px] font-type text-amber-300/80">
                  Codicia {GREED_INFO[social.greed].icon} {GREED_INFO[social.greed].label} · {GREED_INFO[social.greed].desc}
                </p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-[10px] font-type mb-1">
                  <span className="text-red-300">Tensión</span><span className="text-bone/50">{social.tension}/100</span>
                </div>
                <StatBar value={social.tension} max={100} color={social.tension >= 70 ? 'bg-red-500' : 'bg-amber-500'} />
              </div>
              <div>
                <div className="flex justify-between text-[10px] font-type mb-1">
                  <span className="text-green-300">Razón</span><span className="text-bone/50">{social.reason}/100</span>
                </div>
                <StatBar value={social.reason} max={100} color="bg-green-500" />
              </div>
            </div>
            {!negotiable && (
              <p className="mt-3 text-[11px] font-type text-red-300 bg-red-950/40 border border-red-800/40 rounded-sm p-2">
                🧠 Ha caído en la locura. No reconoce intenciones ni acepta comercio. Solo queda la violencia.
              </p>
            )}
          </div>

          <div className="panel rounded-sm p-3 min-h-[90px]">
            {social.log.length === 0 ? (
              <p className="font-type text-xs text-bone/40 italic">El habitante espera. Puedes hablar, persuadir, intimidar o sobornar.</p>
            ) : (
              <LogList logs={social.log} />
            )}
          </div>
          <p className="mt-2 text-[10px] font-type text-bone/35 text-center">
            {enemy.def.emoji} {enemy.def.name} · HP {enemy.hp}/{enemy.maxHp} · Puedes volver al combate cuando quieras.
          </p>
        </div>
      </div>

      {/* Barra inferior fija */}
      <div className="fixed bottom-0 left-0 right-0 z-40" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="mx-auto" style={{ maxWidth: 620, background: 'linear-gradient(180deg,#1a161e,#121016)', borderTop: '1px solid rgba(140,120,80,0.2)' }}>
          <div className="grid grid-cols-3 gap-1 p-1.5">
            <button onClick={() => game.socialAction('talk')} className="btn-stone py-2.5 rounded-sm text-[11px] font-display tracking-wider">💬 Hablar</button>
            <button onClick={() => game.socialAction('persuade')} className="btn-stone py-2.5 rounded-sm text-[11px] font-display tracking-wider">🤝 Persuadir</button>
            <button onClick={() => game.socialAction('intimidate')} className="btn-stone py-2.5 rounded-sm text-[11px] font-display tracking-wider">😠 Intimidar</button>
            <button onClick={() => { setResource(social.greed); setAmount(demand); setShowBribe(true); }} className="btn-stone py-2.5 rounded-sm text-[11px] font-display tracking-wider">🪙 Sobornar</button>
            <button onClick={() => setShowBag(true)} className="btn-stone py-2.5 rounded-sm text-[11px] font-display tracking-wider">🎒 Mochila</button>
            <button onClick={() => game.toggleMode('combat')} className="btn-blood py-2.5 rounded-sm text-[11px] font-display tracking-wider">⚔ Combatir</button>
          </div>
        </div>
      </div>

      {/* Modal de soborno */}
      <Modal open={showBribe} onClose={() => setShowBribe(false)} title="🪙 Sobornar">
        <p className="font-type text-xs text-bone/60 mb-3 leading-relaxed">
          Ofrece sin mediar palabras. Si es suficiente, el habitante no buscará problemas. Si eres generoso, puede devolverte algo.
        </p>
        <div className="label mb-2">Recurso a ofrecer</div>
        <div className="grid grid-cols-4 gap-1 mb-3">
          {GREEDS.map(g => (
            <button key={g} onClick={() => setResource(g)}
              className="py-2 rounded-sm text-[10px] font-type"
              style={resource === g
                ? { background: 'linear-gradient(180deg,#5a3515,#3a200a)', border: '1px solid rgba(200,130,50,0.45)', color: '#e8d0a0' }
                : { background: 'rgba(30,26,30,0.8)', border: '1px solid rgba(100,85,60,0.2)', color: '#8a7a5a' }}>
              {GREED_INFO[g].icon}<br />{GREED_INFO[g].label}
            </button>
          ))}
        </div>
        <div className="flex justify-between text-[11px] font-type mb-1">
          <span className="text-bone/60">Cantidad a ofrecer</span>
          <span className="text-bone/40">Tienes: {resourceAvailable()}</span>
        </div>
        <input type="range" min={0} max={Math.max(1, Math.max(demand * 3, resourceAvailable()))} value={amount}
          onChange={e => setAmount(Number(e.target.value))} className="w-full accent-amber-600" />
        <div className="flex justify-between text-xs font-type mt-1 mb-3">
          <span className="text-amber-300">Ofreces: {amount} {GREED_INFO[resource].label}</span>
          <span className={social.greed === resource ? 'text-bone/50' : 'text-red-300'}>
            {social.greed === resource ? `Demanda aprox. ${demand}` : `Codicia ${GREED_INFO[social.greed].label}`}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setShowBribe(false)} className="btn-stone py-3 rounded-sm text-sm font-display">Cancelar</button>
          <button onClick={() => { setShowBribe(false); game.socialAction('bribe', { resource, amount }); }}
            className="btn-blood py-3 rounded-sm text-sm font-display">Ofrecer</button>
        </div>
      </Modal>

      <Modal open={showBag} onClose={() => setShowBag(false)} title="🎒 Mochila">
        <p className="text-[11px] font-type text-bone/40 mb-3">Usar objetos en pleno diálogo no gasta turno.</p>
        <Backpack game={game} inCombat={false} />
      </Modal>
    </div>
  );
}
