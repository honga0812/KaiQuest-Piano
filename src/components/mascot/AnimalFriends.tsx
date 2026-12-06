import React, { useId } from 'react';

export type CharacterFriend = 'kai' | 'eli_lion' | 'kabuto_beetle' | 'pico_dolphin' | 'rex_dino';

interface CharacterSvgProps {
  className?: string;
  size?: number | string;
  mood?: 'idle' | 'happy' | 'listening' | 'celebrating' | 'curious';
}

/**
 * Shared SVG circular 3D medallion renderer.
 * Renders as an <svg> so it works seamlessly BOTH inside HTML containers AND nested inside <svg> (e.g. CartoonIslandMap)!
 */
const FriendMedallionSvg: React.FC<{
  imageFile: string;
  label: string;
  ringFrom: string;
  ringTo: string;
  bgFill: string;
  size: number | string;
  className?: string;
  bounce?: boolean;
}> = ({ imageFile, label, ringFrom, ringTo, bgFill, size, className = '', bounce = false }) => {
  const uid = useId().replace(/:/g, '');
  const clipId = `friend-clip-${uid}`;
  const gradId = `friend-ring-${uid}`;

  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role="img"
      aria-label={label}
      className={`inline-block shrink-0 overflow-visible select-none drop-shadow-[0_6px_12px_rgba(14,19,43,0.35)] transition-transform duration-200 hover:scale-105 ${bounce ? 'animate-bounce' : ''} ${className}`}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="60" cy="60" r="51" />
        </clipPath>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={ringFrom} />
          <stop offset="100%" stopColor={ringTo} />
        </linearGradient>
      </defs>
      {/* Outer Soft Glow Halo */}
      <circle cx="60" cy="60" r="58" fill={`url(#${gradId})`} opacity="0.28" />
      {/* Gold/Themed Medallion Rim */}
      <circle cx="60" cy="60" r="55" fill={`url(#${gradId})`} />
      {/* Inner Backdrop */}
      <circle cx="60" cy="60" r="51" fill={bgFill} />
      {/* 3D Character Portrait */}
      <image
        href={`${import.meta.env.BASE_URL}images/${imageFile}`}
        x="7"
        y="7"
        width="106"
        height="106"
        preserveAspectRatio="xMidYMid slice"
        clipPath={`url(#${clipId})`}
      />
      {/* Crisp Inner Specular Ring */}
      <circle cx="60" cy="60" r="51" fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2" />
    </svg>
  );
};

/**
 * 1. 探險家男孩 Kai (3D 小鋼琴家主角)
 */
export const ExplorerKaiSvg: React.FC<CharacterSvgProps> = ({
  className = '',
  size = 120,
  mood = 'idle',
}) => {
  const isCelebrating = mood === 'celebrating';
  const dim = typeof size === 'number' ? `${size}px` : size;
  const portrait = isCelebrating ? 'repertoire' : mood === 'listening' ? 'theory' : 'welcome';

  return (
    <span
      className={`inline-block shrink-0 overflow-hidden rounded-full border-[3px] border-[#e6c27a] bg-[#0e132b] shadow-[0_0_18px_rgba(245,158,11,0.4)] select-none ${isCelebrating ? 'animate-bounce' : ''} ${className}`}
      style={{ width: dim, height: dim }}
    >
      <img
        src={`${import.meta.env.BASE_URL}images/kai/kai_${portrait}.png`}
        alt="探險家 Kai"
        className="h-full w-full object-cover object-top"
        draggable={false}
      />
    </span>
  );
};

/**
 * 2. 暖暖獅子 Eli (3D Eli Lion)
 */
export const EliLionSvg: React.FC<CharacterSvgProps> = ({
  className = '',
  size = 110,
  mood = 'idle',
}) => (
  <FriendMedallionSvg
    imageFile="friends/eli_lion.png"
    label="暖暖獅子 Eli"
    ringFrom="#FDE68A"
    ringTo="#D97706"
    bgFill="#451A03"
    size={size}
    className={className}
    bounce={mood === 'celebrating'}
  />
);

/**
 * 3. 甲蟲小勇士 Kabuto (3D Kabuto Beetle)
 */
export const KabutoBeetleSvg: React.FC<CharacterSvgProps> = ({
  className = '',
  size = 95,
  mood = 'idle',
}) => (
  <FriendMedallionSvg
    imageFile="friends/kabuto_beetle.png"
    label="甲蟲小勇士 Kabuto"
    ringFrom="#93C5FD"
    ringTo="#2563EB"
    bgFill="#172554"
    size={size}
    className={className}
    bounce={mood === 'celebrating'}
  />
);

/**
 * 4. 躍動海豚 Pico (3D Pico Dolphin)
 */
export const PicoDolphinSvg: React.FC<CharacterSvgProps> = ({
  className = '',
  size = 110,
  mood = 'idle',
}) => (
  <FriendMedallionSvg
    imageFile="friends/pico_dolphin.png"
    label="躍動海豚 Pico"
    ringFrom="#7DD3FC"
    ringTo="#0284C7"
    bgFill="#082F49"
    size={size}
    className={className}
    bounce={mood === 'celebrating'}
  />
);

/**
 * 5. 森林小恐龍 Rex (3D Rex Dino)
 */
export const RexDinoSvg: React.FC<CharacterSvgProps> = ({
  className = '',
  size = 110,
  mood = 'idle',
}) => (
  <FriendMedallionSvg
    imageFile="friends/rex_dino.png"
    label="森林小恐龍 Rex"
    ringFrom="#6EE7B7"
    ringTo="#059669"
    bgFill="#064E3B"
    size={size}
    className={className}
    bounce={mood === 'celebrating'}
  />
);

/**
 * 6. 探險家 Kai 與 3D 動物夥伴全家福橫幅
 */
export const KaiAndFriendsEnsemble: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div className={`flex items-end justify-center gap-2 sm:gap-4 p-3 select-none ${className}`}>
      <div className="flex flex-col items-center hover:scale-105 transition-transform">
        <EliLionSvg size={88} />
        <span className="text-[11px] font-black text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full mt-1 border border-amber-300">
          🦁 獅子 Eli
        </span>
      </div>

      <div className="flex flex-col items-center hover:scale-105 transition-transform mb-2">
        <KabutoBeetleSvg size={76} />
        <span className="text-[11px] font-black text-blue-900 bg-blue-100 px-2 py-0.5 rounded-full mt-1 border border-blue-300">
          🪲 甲蟲 Kabuto
        </span>
      </div>

      <div className="flex flex-col items-center hover:scale-105 transition-transform -translate-y-2">
        <ExplorerKaiSvg size={124} mood="celebrating" />
        <span className="text-xs font-black text-slate-900 bg-gradient-to-r from-amber-400 to-yellow-400 px-3 py-1 rounded-full shadow-sm mt-1 border border-white">
          🧭 探險家 Kai
        </span>
      </div>

      <div className="flex flex-col items-center hover:scale-105 transition-transform">
        <PicoDolphinSvg size={86} />
        <span className="text-[11px] font-black text-sky-900 bg-sky-100 px-2 py-0.5 rounded-full mt-1 border border-sky-300">
          🐬 海豚 Pico
        </span>
      </div>

      <div className="flex flex-col items-center hover:scale-105 transition-transform">
        <RexDinoSvg size={86} />
        <span className="text-[11px] font-black text-emerald-900 bg-emerald-100 px-2 py-0.5 rounded-full mt-1 border border-emerald-300">
          🦖 小恐龍 Rex
        </span>
      </div>
    </div>
  );
};
