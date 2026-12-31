import type { GameApi } from '../hooks/useGame';
import { Modal } from './ui';

export function FloorEventModal({ game }: { game: GameApi }) {
  const kind = game.floorEvent;
  if (!kind) return null;

  const safeCloseMap: Record<string, string> = {
    altar: 'ignore', espejo: 'ignore', fuente: 'ignore', cadaver: 'search',
    susurro: 'understand', trampa: 'dodge', niebla: 'wait', grieta: 'ignore',
  };
  const act = (choice: string) => game.resolveFloorEvent(kind, choice);

  return (
    <Modal open onClose={() => act(safeCloseMap[kind] || 'ignore')} title="👁 Evento en la Torre">
      {kind === 'altar' && (
        <div className="space-y-3 font-type text-xs">
          <p className="text-bone/80 leading-relaxed">Un altar de piedra negra. Alguien dejó ofrendas que ya se pudrieron. La piedra todavía vibra con un eco antiguo.</p>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <button onClick={() => act('touch')} className="btn-blood py-3 rounded-sm font-display text-xs">Tocar el altar</button>
            <button onClick={() => act('ignore')} className="btn-stone py-3 rounded-sm font-display text-xs">Ignorar</button>
          </div>
        </div>
      )}
      {kind === 'espejo' && (
        <div className="space-y-3 font-type text-xs">
          <p className="text-bone/80 leading-relaxed">Fragmentos de espejo en el suelo. Cada uno refleja un momento diferente de tu vida. Algunos no los recuerdas. Algunos aún no ocurren.</p>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <button onClick={() => act('look')} className="btn-blood py-3 rounded-sm font-display text-xs">Mirar</button>
            <button onClick={() => act('ignore')} className="btn-stone py-3 rounded-sm font-display text-xs">Seguir</button>
          </div>
        </div>
      )}
      {kind === 'fuente' && (
        <div className="space-y-3 font-type text-xs">
          <p className="text-bone/80 leading-relaxed">Agua negra brota de la pared. No deberías beberla. Pero tienes sed y el cansancio te pesa.</p>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <button onClick={() => act('drink')} className="btn-blood py-3 rounded-sm font-display text-xs">Beber</button>
            <button onClick={() => act('ignore')} className="btn-stone py-3 rounded-sm font-display text-xs">No beber</button>
          </div>
        </div>
      )}
      {kind === 'cadaver' && (
        <div className="space-y-3 font-type text-xs">
          <p className="text-bone/80 leading-relaxed">Un cuerpo contra la pared. Todavía tibio. Tiene la mano cerrada con fuerza alrededor de algo.</p>
          <div className="mt-4">
            <button onClick={() => act('search')} className="btn-blood w-full py-3 rounded-sm font-display text-xs">Examinar mano</button>
          </div>
        </div>
      )}
      {kind === 'susurro' && (
        <div className="space-y-3 font-type text-xs">
          <p className="text-bone/80 italic leading-relaxed">"La torre no te atrapa. Te invitó. Y tú aceptaste. Los monstruos aquí son solo víctimas más antiguas que tú..."</p>
          <div className="mt-4">
            <button onClick={() => act('understand')} className="btn-stone w-full py-3 rounded-sm font-display text-xs">Comprender</button>
          </div>
        </div>
      )}
      {kind === 'trampa' && (
        <div className="space-y-3 font-type text-xs">
          <p className="text-bone/80 leading-relaxed">El suelo cede bajo tus pies. Una trampa oculta se activa con un chasquido mecánico.</p>
          <div className="mt-4">
            <button onClick={() => act('dodge')} className="btn-blood w-full py-3 rounded-sm font-display text-xs">Intentar esquivar (SPD)</button>
          </div>
        </div>
      )}
      {kind === 'niebla' && (
        <div className="space-y-3 font-type text-xs">
          <p className="text-bone/80 leading-relaxed">Una niebla espesa y antinatural llena el corredor. Reduce tu visibilidad a cero. Algo se mueve dentro.</p>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <button onClick={() => act('walk')} className="btn-blood py-3 rounded-sm font-display text-xs">Avanzar ciego</button>
            <button onClick={() => act('wait')} className="btn-stone py-3 rounded-sm font-display text-xs">Esperar (-4◈)</button>
          </div>
        </div>
      )}
      {kind === 'grieta' && (
        <div className="space-y-3 font-type text-xs">
          <p className="text-bone/80 leading-relaxed">Una grieta en la pared emana energía oscura. Puedes sentirla llamándote. Podría fortalecerte... o destruirte.</p>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <button onClick={() => act('touch')} className="btn-blood py-3 rounded-sm font-display text-xs">Tocar la grieta</button>
            <button onClick={() => act('ignore')} className="btn-stone py-3 rounded-sm font-display text-xs">Ignorar</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
