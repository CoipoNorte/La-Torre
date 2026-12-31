import { useEffect, useRef, useState, type ReactNode } from 'react';

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3" onClick={onClose}>
      <div className="absolute inset-0 bg-black/85 backdrop-blur-[2px]" />
      <div
        className="relative stone-bg gilt-border rounded-md overflow-y-auto scroll-styled animate-slideUpModal"
        style={{ maxWidth: 420, maxHeight: '85dvh', width: '100%' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 px-4 py-3 flex justify-between items-center border-b border-rune/40"
          style={{ background: 'linear-gradient(180deg,#1a130c,#0d0906)' }}>
          <h2 className="font-display text-base tracking-wider text-bone/90">{title}</h2>
          <button onClick={onClose} className="w-9 h-9 rounded-sm btn-stone flex items-center justify-center">✕</button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

export function StatBar({ value, max, color, height = 'h-2' }: { value: number; max: number; color: string; height?: string }) {
  const pctVal = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={`${height} rounded-sm overflow-hidden w-full`} style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className={`${height} ${color} transition-all duration-300`} style={{ width: `${pctVal}%` }} />
    </div>
  );
}

export function TypewriterText({ text, speed = 30, onDone }: { text: string; speed?: number; onDone?: () => void }) {
  const [displayed, setDisplayed] = useState('');
  const [done, setDone] = useState(false);
  const idx = useRef(0);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    idx.current = 0;
    setDisplayed('');
    setDone(false);
    const timer = setInterval(() => {
      idx.current++;
      if (idx.current >= text.length) {
        setDisplayed(text);
        setDone(true);
        clearInterval(timer);
        onDoneRef.current?.();
      } else {
        setDisplayed(text.slice(0, idx.current));
      }
    }, speed);
    return () => clearInterval(timer);
  }, [text, speed]);

  return (
    <div className="font-mono text-sm text-white/70 leading-relaxed min-h-[3rem] whitespace-pre-wrap">
      {displayed}
      {!done && <span className="animate-blink" style={{ color: '#8a6a3a' }}>▊</span>}
    </div>
  );
}

export function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick}
      className="flex-1 px-2 py-2 rounded-sm text-[10px] font-display tracking-wider whitespace-nowrap active:scale-[.97]"
      style={active
        ? { background: 'linear-gradient(180deg,#5a3515,#3a200a)', border: '1px solid rgba(200,130,50,0.45)', color: '#e8d0a0' }
        : { background: 'rgba(30,26,30,0.8)', border: '1px solid rgba(100,85,60,0.2)', color: '#8a7a5a' }}>
      {children}
    </button>
  );
}

export function FloorHeader({ floor, day, phase }: { floor: number; day: number; phase: string }) {
  return (
    <div className="text-center py-3 px-4 relative">
      <div className="inline-block px-5 py-1 panel rounded-sm">
        <span className="font-display text-sm tracking-[0.25em] text-bone/70">PISO {floor}</span>
        <span className="mx-2 text-rune">·</span>
        <span className="font-type text-xs text-bone/50">Día {day}</span>
      </div>
      {floor % 10 === 0 && phase === 'arrival' && (
        <div className="mt-2">
          <span className="text-[10px] font-display tracking-widest bg-red-950/50 text-red-300 border border-red-700/40 px-3 py-1 rounded animate-pulse-slow">
            ⚠ GUARDIÁN DEL UMBRAL
          </span>
        </div>
      )}
    </div>
  );
}

export function LogList({ logs, className = '' }: { logs: string[]; className?: string }) {
  return (
    <div className={`space-y-1 font-type text-xs leading-relaxed ${className}`}>
      {logs.map((l, i) => (
        <p key={i} className={`animate-riseIn ${
          l.includes('EMBOSCADA') || l.includes('SORPREND') ? 'text-green-300 font-bold'
            : l.includes('EMBOSCADO') || l.includes('ACECHA') ? 'text-red-400 font-bold'
              : l.includes('CRÍTICO') ? 'text-amber-300 font-bold'
                : l.includes('esquiv') || l.includes('Esquiv') ? 'text-cyan-300'
                  : l.includes('💀') || l.includes('💥') ? 'text-red-400'
                    : l.includes('✦') || l.includes('💚') || l.includes('derrotado') ? 'text-green-300'
                      : l.includes('🩸') || l.includes('🔥') || l.includes('☠') || l.includes('💜') ? 'text-orange-300'
                        : 'text-bone/55'
        }`}>{l}</p>
      ))}
    </div>
  );
}
