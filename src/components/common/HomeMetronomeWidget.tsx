import React, { useEffect, useRef, useState } from 'react';
import { globalMetronome, MetronomeState } from '../../audio/metronomeEngine';

export const HomeMetronomeWidget: React.FC = () => {
  const [metro, setMetro] = useState<MetronomeState>(() => globalMetronome.getState());
  const [isOpen, setIsOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = globalMetronome.subscribe((next) => {
      setMetro(next);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('touchstart', handleOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [isOpen]);

  const beats = Array.from({ length: metro.beatsPerMeasure }, (_, i) => i);

  return (
    <div className="relative shrink-0" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-black transition active:scale-95 whitespace-nowrap ${
          metro.isPlaying
            ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] border-[#fef3c7] shadow-[0_0_16px_rgba(245,158,11,0.55)]'
            : 'bg-[#171e42] hover:bg-[#1d2452] text-[#fde68a] border-[#e6c27a]/50'
        }`}
        title="開啟首頁原聲木魚節拍器"
        aria-expanded={isOpen}
      >
        <span className={metro.isPlaying ? 'animate-bounce' : ''}>🥁</span>
        <span className="hidden sm:inline">節拍器</span>
        {metro.isPlaying ? (
          <span className="flex items-center gap-1 ml-0.5">
            <span className="font-mono text-[11px]">{metro.bpm}</span>
            <span className="flex items-center gap-0.5">
              {beats.map((b) => (
                <span
                  key={b}
                  className={`w-1.5 h-1.5 rounded-full transition-transform ${
                    metro.currentBeat === b
                      ? b === 0
                        ? 'bg-rose-600 scale-125'
                        : 'bg-[#0e132b] scale-125'
                      : 'bg-[#0e132b]/30'
                  }`}
                />
              ))}
            </span>
          </span>
        ) : (
          <span className="text-[10px] opacity-75">▾</span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-64 bg-[#0e132b] border-2 border-[#e6c27a] rounded-2xl p-3.5 shadow-2xl z-[80] text-[#fffbf2] text-left space-y-3 animate-fade-in">
          <div className="flex items-center justify-between border-b border-[#e6c27a]/25 pb-2">
            <div className="flex items-center gap-1.5">
              <span className="text-base">🥁</span>
              <span className="text-xs font-black text-[#fde68a]">原聲木魚節拍器</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-xs font-black flex items-center justify-center"
            >
              ✕
            </button>
          </div>

          {/* Beat LED Indicator Row */}
          <div className="flex items-center justify-center gap-3 py-1">
            {beats.map((b) => {
              const isLit = metro.isPlaying && metro.currentBeat === b;
              const isDownbeat = b === 0;
              return (
                <div
                  key={b}
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-mono text-xs font-black border-2 transition-all duration-100 ${
                    isLit
                      ? isDownbeat
                        ? 'bg-gradient-to-b from-amber-300 to-orange-500 text-[#0e132b] border-white scale-115 shadow-[0_0_14px_rgba(251,191,36,0.85)]'
                        : 'bg-gradient-to-b from-emerald-300 to-teal-500 text-[#0e132b] border-white scale-110 shadow-[0_0_12px_rgba(52,211,153,0.75)]'
                      : 'bg-[#171e42] text-[#fffbf2]/55 border-[#e6c27a]/30'
                  }`}
                >
                  {b + 1}
                </div>
              );
            })}
          </div>

          {/* Play / Stop Primary Toggle */}
          <button
            type="button"
            onClick={() => globalMetronome.toggle()}
            className={`w-full py-2.5 rounded-xl font-black text-sm transition active:scale-95 shadow-md flex items-center justify-center gap-2 ${
              metro.isPlaying
                ? 'bg-rose-500 hover:bg-rose-600 text-white'
                : 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b]'
            }`}
          >
            <span>{metro.isPlaying ? '⏸' : '▶'}</span>
            <span>{metro.isPlaying ? '停止節拍器' : '開始節拍器'}</span>
          </button>

          {/* BPM Control */}
          <div className="bg-[#171e42] rounded-xl p-2.5 border border-[#e6c27a]/30 space-y-2">
            <div className="flex items-center justify-between text-xs font-black">
              <span className="text-[#fffbf2]/80">速度 (BPM)</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => globalMetronome.setBpm(Math.max(50, metro.bpm - 5))}
                  className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-[#fde68a] font-black"
                >
                  −
                </button>
                <span className="font-mono text-sm text-[#fde68a] w-9 text-center">
                  {metro.bpm}
                </span>
                <button
                  type="button"
                  onClick={() => globalMetronome.setBpm(Math.min(140, metro.bpm + 5))}
                  className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-[#fde68a] font-black"
                >
                  +
                </button>
              </div>
            </div>
            <input
              type="range"
              min="50"
              max="140"
              value={metro.bpm}
              onChange={(e) => globalMetronome.setBpm(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          {/* Time Signature Toggle: 4/4 vs 3/4 */}
          <div className="grid grid-cols-2 gap-1.5">
            {([4, 3] as const).map((sig) => (
              <button
                key={sig}
                type="button"
                onClick={() => globalMetronome.setBeatsPerMeasure(sig)}
                className={`py-1.5 rounded-xl text-xs font-black border transition active:scale-95 ${
                  metro.beatsPerMeasure === sig
                    ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] border-[#fde68a]'
                    : 'bg-[#171e42] text-[#fffbf2]/80 border-[#e6c27a]/30 hover:bg-[#1d2452]'
                }`}
              >
                {sig}/4 拍
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
