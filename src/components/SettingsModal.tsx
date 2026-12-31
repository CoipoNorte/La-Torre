import type { GameApi } from '../hooks/useGame';
import { Modal } from './ui';
import { getAvailableVoices, setNarratorVoiceIdx, speak } from '../lib/narrator';

export function SettingsModal({ game, open, onClose }: { game: GameApi; open: boolean; onClose: () => void }) {
  const st = game.profile.settings;
  const activeStyle = { background: 'linear-gradient(180deg,#5a3010,#3a1808)', borderColor: 'rgba(194,120,30,0.5)' };

  return (
    <Modal open={open} onClose={onClose} title="⚙ Opciones">
      <div className="space-y-4">
        <div>
          <label className="label">🎵 Música</label>
          <div className="flex items-center gap-3 mt-2">
            <button onClick={() => game.updateSettings({ musicEnabled: !st.musicEnabled })}
              className="btn-stone px-4 py-2 rounded-sm text-sm" style={st.musicEnabled ? activeStyle : {}}>
              {st.musicEnabled ? 'ON' : 'OFF'}
            </button>
            <input type="range" min="0" max="100" value={st.musicVol * 100}
              onChange={e => game.updateSettings({ musicVol: Number(e.target.value) / 100 })}
              className="flex-1 accent-amber-600" />
          </div>
        </div>
        <div className="divider-rune" />
        <div>
          <label className="label">🔊 Efectos de Sonido</label>
          <div className="flex items-center gap-3 mt-2">
            <button onClick={() => game.updateSettings({ sfxEnabled: !st.sfxEnabled })}
              className="btn-stone px-4 py-2 rounded-sm text-sm" style={st.sfxEnabled ? activeStyle : {}}>
              {st.sfxEnabled ? 'ON' : 'OFF'}
            </button>
            <input type="range" min="0" max="100" value={st.sfxVol * 100}
              onChange={e => game.updateSettings({ sfxVol: Number(e.target.value) / 100 })}
              className="flex-1 accent-amber-600" />
          </div>
        </div>
        <div className="divider-rune" />
        <div>
          <label className="label">📜 Velocidad de Texto</label>
          <input type="range" min="10" max="80" value={st.textSpeed}
            onChange={e => game.updateSettings({ textSpeed: Number(e.target.value) })}
            className="w-full accent-amber-600 mt-2" />
          <div className="flex justify-between text-[10px] font-type text-bone/35 mt-1">
            <span>Rápido</span><span>Lento</span>
          </div>
        </div>
        <div className="divider-rune" />
        <div>
          <label className="label">🗣️ Narrador (Texto a Voz)</label>
          <div className="flex items-center gap-3 mt-2">
            <button onClick={() => game.updateSettings({ narratorEnabled: !st.narratorEnabled })}
              className="btn-stone px-4 py-2 rounded-sm text-sm" style={st.narratorEnabled ? activeStyle : {}}>
              {st.narratorEnabled ? 'ON' : 'OFF'}
            </button>
            <input type="range" min="0" max="100" value={st.narratorVol * 100}
              onChange={e => game.updateSettings({ narratorVol: Number(e.target.value) / 100 })}
              className="flex-1 accent-amber-600" />
          </div>
          {st.narratorEnabled && (
            <>
              <div className="mt-2 flex items-center gap-2">
                <label className="label text-[9px] mr-1">Voz</label>
                {(['female', 'male'] as const).map(g => (
                  <button key={g} onClick={() => { game.updateSettings({ narratorVoice: g }); speak('La torre te observa.'); }}
                    className="btn-stone px-3 py-1 rounded-sm text-[10px] font-type" style={st.narratorVoice === g ? activeStyle : {}}>
                    {g === 'female' ? 'Femenina' : 'Masculina'}
                  </button>
                ))}
              </div>
              <div className="mt-2">
                <label className="label text-[9px]">Velocidad de lectura</label>
                <input type="range" min="50" max="130" value={st.narratorRate * 100}
                  onChange={e => game.updateSettings({ narratorRate: Number(e.target.value) / 100 })}
                  className="w-full accent-amber-600 mt-1" />
              </div>
              <div className="mt-2">
                <label className="label text-[9px]">Seleccionar voz</label>
                <div className="space-y-1 mt-1" style={{ maxHeight: 160, overflowY: 'scroll' }}>
                  {getAvailableVoices().map(v => (
                    <button key={v.idx} onClick={() => { setNarratorVoiceIdx(v.idx); speak('La torre te observa.'); }}
                      className="w-full text-left btn-stone rounded-sm px-2 py-1.5 text-[10px] font-type truncate">
                      {v.name}
                    </button>
                  ))}
                  {getAvailableVoices().length === 0 && <p className="font-type text-[10px] text-bone/40 text-center py-2">No se encontraron voces en español.</p>}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
