import React from 'react';

interface DancerSvgProps {
  className?: string;
  size?: number | string;
}

/**
 * Shared 3D Pixar-style Celebration Dancer Medallion
 * Uses our unified 3D Kai Boy and 3D Animal Friends portraits so every celebration modal
 * showcases consistent, crisp 3D characters instead of legacy geometric SVGs.
 */
const Dancer3DMedallion: React.FC<{
  imagePath: string;
  alt: string;
  ringClass: string;
  badgeEmoji: string;
  size?: number | string;
  className?: string;
}> = ({ imagePath, alt, ringClass, badgeEmoji, size = 90, className = '' }) => {
  const dim = typeof size === 'number' ? `${size}px` : size;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center select-none ${className}`}
      style={{ width: dim, height: dim }}
    >
      <div
        className={`w-full h-full rounded-full p-1 bg-gradient-to-br ${ringClass} shadow-[0_8px_24px_rgba(0,0,0,0.35)]`}
      >
        <div className="w-full h-full rounded-full overflow-hidden bg-[#0e132b] border-2 border-white/80">
          <img
            src={`${import.meta.env.BASE_URL}images/${imagePath}`}
            alt={alt}
            className="w-full h-full object-cover object-top"
            draggable={false}
          />
        </div>
      </div>
      <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white/95 border-2 border-amber-300 shadow-md flex items-center justify-center text-sm">
        {badgeEmoji}
      </span>
    </div>
  );
};

export const MorningBearSvg: React.FC<DancerSvgProps> = ({ className = '', size = 90 }) => (
  <Dancer3DMedallion
    imagePath="friends/eli_lion.png"
    alt="艾力獅森林舞會"
    ringClass="from-amber-300 via-orange-400 to-amber-600"
    badgeEmoji="🦁"
    size={size}
    className={className}
  />
);

export const CaptainHoneybeeSvg: React.FC<DancerSvgProps> = ({ className = '', size = 85 }) => (
  <Dancer3DMedallion
    imagePath="friends/gaga_duck.png"
    alt="嘎嘎鴨花海慶典"
    ringClass="from-yellow-300 via-amber-400 to-orange-500"
    badgeEmoji="🐝"
    size={size}
    className={className}
  />
);

export const WaveTurtleSvg: React.FC<DancerSvgProps> = ({ className = '', size = 90 }) => (
  <Dancer3DMedallion
    imagePath="friends/pico_dolphin.png"
    alt="海豚 Pico 水上芭蕾"
    ringClass="from-sky-300 via-cyan-400 to-blue-600"
    badgeEmoji="🐬"
    size={size}
    className={className}
  />
);

export const FireflyBuddySvg: React.FC<DancerSvgProps> = ({ className = '', size = 80 }) => (
  <Dancer3DMedallion
    imagePath="friends/kabuto_beetle.png"
    alt="甲蟲 Kabuto 冠軍派對"
    ringClass="from-blue-300 via-indigo-400 to-amber-400"
    badgeEmoji="🪲"
    size={size}
    className={className}
  />
);

export const PterosaurSvg: React.FC<DancerSvgProps> = ({ className = '', size = 90 }) => (
  <Dancer3DMedallion
    imagePath="friends/rex_dino.png"
    alt="恐龍 Rex 搖滾派對"
    ringClass="from-emerald-300 via-teal-400 to-green-600"
    badgeEmoji="🦖"
    size={size}
    className={className}
  />
);

export const MoonBunnySvg: React.FC<DancerSvgProps> = ({ className = '', size = 90 }) => (
  <Dancer3DMedallion
    imagePath="friends/guanguan_bunny.png"
    alt="冠冠小兔星空舞會"
    ringClass="from-pink-300 via-purple-400 to-indigo-500"
    badgeEmoji="🐰"
    size={size}
    className={className}
  />
);

export const ConductorKaiSvg: React.FC<DancerSvgProps> = ({ className = '', size = 100 }) => (
  <Dancer3DMedallion
    imagePath="kai/kai_repertoire.png"
    alt="Kai 小鋼琴家慶祝登場"
    ringClass="from-[#fde68a] via-[#e6c27a] to-[#d97706]"
    badgeEmoji="🎹"
    size={size}
    className={className}
  />
);

export const HappyLambSvg: React.FC<DancerSvgProps> = ({ className = '', size = 88 }) => (
  <Dancer3DMedallion
    imagePath="friends/sanjuro_owl.png"
    alt="三十郎大師田園慶典"
    ringClass="from-indigo-300 via-amber-300 to-emerald-400"
    badgeEmoji="🦉"
    size={size}
    className={className}
  />
);
