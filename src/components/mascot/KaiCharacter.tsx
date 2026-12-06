import React, { useEffect, useState } from 'react';
import { EliLionSvg, KabutoBeetleSvg, PicoDolphinSvg, RexDinoSvg } from './AnimalFriends';

export type CharacterMood = 'idle' | 'listening' | 'excited' | 'encouraging' | 'celebrating' | 'holding' | 'hit';
export type CompanionAnimal = 'none' | 'eli_lion' | 'kabuto_beetle' | 'pico_dolphin' | 'rex_dino';

interface KaiCharacterProps {
  mood?: CharacterMood;
  comboStreak?: number;
  lastHitTimestamp?: number; // Trigger continuous dynamic bounce on each note hit
  speechText?: string;
  speechEn?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  companion?: CompanionAnimal;
  portrait?: 'welcome' | 'theory' | 'repertoire' | 'games' | 'play';
}

export const KaiCharacter: React.FC<KaiCharacterProps> = ({
  mood = 'idle',
  comboStreak = 0,
  lastHitTimestamp = 0,
  speechText,
  speechEn,
  className = '',
  size = 'md',
  companion = 'none',
  portrait = 'welcome',
}) => {
  const [isHitJumping, setIsHitJumping] = useState(false);

  // Trigger continuous physical bounce & reaction when each note is correctly played
  useEffect(() => {
    if (lastHitTimestamp > 0) {
      setIsHitJumping(true);
      const timer = setTimeout(() => setIsHitJumping(false), 380);
      return () => clearTimeout(timer);
    }
  }, [lastHitTimestamp]);

  const sizeMap = {
    sm: 'w-14 h-14 md:w-16 md:h-16 xl:w-20 xl:h-20',
    md: 'w-32 h-32',
    lg: 'w-40 h-40',
    xl: 'w-48 h-48',
  };

  // Determine Kai's evolutionary state based on combo streak
  const isMaestroCrownMode = comboStreak >= 10;
  const isFireMode = comboStreak >= 6 && comboStreak < 10;
  const isStarMode = comboStreak >= 3 && comboStreak < 6;

  const isCelebrating = mood === 'celebrating' || isHitJumping || isMaestroCrownMode;
  const isListening = mood === 'listening';

  return (
    <div className={`flex items-center gap-3.5 select-none ${className}`}>
      {/* Mascot Container with Kai Explorer Boy */}
      <div className="relative shrink-0 flex items-end">
        <div
          className={`relative ${sizeMap[size]} transition-all duration-200 transform ${
            isHitJumping
              ? '-translate-y-3 scale-115 rotate-1'
              : isMaestroCrownMode
              ? 'scale-110 animate-bounce'
              : isFireMode
              ? 'scale-105 animate-pulse'
              : isStarMode
              ? 'scale-105'
              : mood === 'celebrating'
              ? 'animate-bounce'
              : ''
          }`}
        >
          {/* Radiating Sparkles on Note Hit */}
          {isHitJumping && (
            <div className="absolute -inset-3 pointer-events-none flex items-center justify-center animate-ping opacity-85">
              <span className="text-3xl">✨</span>
            </div>
          )}

          {/* Combo Fire Aura Background */}
          {isFireMode && (
            <div className="absolute -inset-2.5 rounded-full bg-gradient-to-t from-amber-500 via-rose-500 to-orange-400 opacity-60 blur-lg animate-pulse" />
          )}

          {/* Crown Maestro Rainbow Aura */}
          {isMaestroCrownMode && (
            <div className="absolute -inset-3.5 rounded-full bg-gradient-to-r from-yellow-400 via-pink-400 to-purple-500 opacity-70 blur-xl animate-spin" />
          )}

          {/* Unified 3D Disney-style Fox Conductor Kai (bust portrait) */}
          <div className="relative h-full w-full overflow-hidden rounded-full border-[3px] border-[#e6c27a] bg-[#0e132b] shadow-[0_0_26px_rgba(245,158,11,0.45)]">
            <img
              src={`${import.meta.env.BASE_URL}images/kai/kai_${portrait}.png`}
              alt="Kai 音樂廳指揮家"
              className="h-full w-full object-cover object-top"
              draggable={false}
            />
          </div>

          {/* Maestro Crown for High Combo */}
          {isMaestroCrownMode && (
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 text-3xl animate-bounce">👑</div>
          )}

          {/* Music Notes Popping on Note Hit */}
          {(isHitJumping || comboStreak > 0) && (
            <div className="pointer-events-none absolute -right-2 top-0 animate-bounce text-2xl">🎵</div>
          )}

          {/* Combo Badge Floating on Mascot */}
          {comboStreak > 0 && (
            <div className="absolute -top-3 -right-3 flex items-center justify-center px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 font-black text-xs md:text-sm shadow-2xl border-2 border-white ring-4 ring-amber-300 animate-bounce">
              <span>🔥 {comboStreak} 連擊!</span>
            </div>
          )}

          {/* Live Audio Status Listening Indicator */}
          {mood === 'listening' && comboStreak === 0 && (
            <span className="absolute -bottom-1 -right-1 flex h-6 w-6">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-6 w-6 bg-emerald-500 border-2 border-white shadow" />
            </span>
          )}
        </div>

        {/* Optional Animal Companion Cheering Alongside Kai */}
        {companion === 'eli_lion' && (
          <div className="w-16 h-16 -ml-4 mb-0 animate-bounce" title="暖暖獅子 Eli 夥伴正在為你加油！">
            <EliLionSvg size={64} mood="happy" />
          </div>
        )}
        {companion === 'kabuto_beetle' && (
          <div className="w-14 h-14 -ml-3 mb-0 hover:scale-110 transition-transform" title="甲蟲小勇士 Kabuto">
            <KabutoBeetleSvg size={54} />
          </div>
        )}
        {companion === 'pico_dolphin' && (
          <div className="w-16 h-16 -ml-4 mb-2 animate-pulse" title="躍動海豚 Pico">
            <PicoDolphinSvg size={64} />
          </div>
        )}
        {companion === 'rex_dino' && (
          <div className="w-16 h-16 -ml-4 mb-0 animate-bounce" title="森林小恐龍 Rex">
            <RexDinoSvg size={64} />
          </div>
        )}
      </div>

      {/* Comic Speech Bubble */}
      {(speechText || speechEn) && (
        <div className={`ivory-card relative rounded-2xl xl:rounded-3xl ${size === "sm" ? "px-3.5 py-2 max-w-full sm:max-w-md" : "px-5 py-3.5 max-w-sm md:max-w-lg"} text-left text-[#1e1b3a]`}>
          {/* Bubble tail pointing left */}
          <div className="absolute top-1/2 -left-3 -translate-y-1/2 w-0 h-0 border-y-8 border-y-transparent border-r-[12px] border-r-[#e6c27a]" />
          <div className="absolute top-1/2 -left-2 -translate-y-1/2 w-0 h-0 border-y-7 border-y-transparent border-r-[10px] border-r-[#fffdf8]" />

          {speechEn && (
            <div className="text-sm md:text-base font-black uppercase tracking-wider text-blue-600 mb-1 font-mono flex items-center gap-1.5">
              <span>{isMaestroCrownMode ? '👑' : isFireMode ? '🔥' : isStarMode ? '⭐' : '🧭'}</span>
              <span>{speechEn}</span>
            </div>
          )}

          <div className={`${size === "sm" ? "text-sm md:text-base" : "text-lg md:text-2xl"} font-black text-[#1e1b3a] leading-snug`}>
            {speechText}
          </div>
        </div>
      )}
    </div>
  );
};
