import React, { useState, useEffect, useId } from 'react';

export type KaiSpriteState = 'idle' | 'walking' | 'celebrating';

interface KaiSpriteProps {
  x?: number;
  y?: number;
  size?: number;
  facing?: 'left' | 'right';
  state?: KaiSpriteState;
  showMusicNotes?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * KaiSprite: Unified 3D Pixar Kai Boy Medallion Sprite for SVG Adventure Maps.
 * Replaces legacy geometric vector boy with our crisp 3D Kai Boy portrait,
 * complete with bounce physics, golden halo, and floating musical notes.
 */
export const KaiSprite: React.FC<KaiSpriteProps> = ({
  x = 0,
  y = 0,
  size = 72,
  facing = 'right',
  state = 'idle',
  showMusicNotes = true,
  onClick,
  className = '',
}) => {
  const [frame, setFrame] = useState(0);
  const uid = useId().replace(/:/g, '');
  const clipId = `kai-sprite-clip-${uid}`;
  const gradId = `kai-sprite-ring-${uid}`;

  useEffect(() => {
    const intervalTime = state === 'walking' ? 180 : state === 'celebrating' ? 220 : 650;
    const timer = setInterval(() => {
      setFrame((prev) => (prev + 1) % 4);
    }, intervalTime);
    return () => clearInterval(timer);
  }, [state]);

  const bodyBounceY =
    state === 'walking'
      ? frame % 2 === 1 ? -5 : 0
      : state === 'celebrating'
      ? frame % 2 === 1 ? -9 : 0
      : frame % 2 === 1 ? -2 : 0;

  const isFlipped = facing === 'left';
  const radius = Math.round(size * 0.44);
  const portraitFile =
    state === 'celebrating' ? 'kai_repertoire.png' : 'kai_welcome.png';

  return (
    <g
      transform={`translate(${x}, ${y})`}
      className={`select-none cursor-pointer transition-transform duration-700 ease-out ${className}`}
      onClick={onClick}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="0" cy="0" r={radius - 3} />
        </clipPath>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="50%" stopColor="#E6C27A" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>

      {/* Soft Ground Shadow */}
      <ellipse cx="0" cy={radius + 4} rx={radius * 0.72} ry="6" fill="#0F172A" opacity="0.28" />

      {/* Musical footsteps / sparkle trail */}
      {showMusicNotes && (state === 'walking' || state === 'celebrating') && (
        <g opacity="0.9" className="pointer-events-none">
          <text
            x={isFlipped ? radius + 6 : -(radius + 14)}
            y={frame % 2 === 0 ? -12 : -22}
            fontSize="14"
            fill="#FDE047"
            fontWeight="bold"
          >
            {frame % 2 === 0 ? '♪' : '♫'}
          </text>
        </g>
      )}

      {/* Bouncing 3D Kai Medallion */}
      <g transform={`translate(0, ${bodyBounceY})`}>
        {/* Outer Warm Gold Aura */}
        <circle cx="0" cy="0" r={radius + 4} fill={`url(#${gradId})`} opacity="0.32" />
        {/* Golden Rim */}
        <circle cx="0" cy="0" r={radius} fill={`url(#${gradId})`} filter="url(#softShadow)" />
        {/* Inner Navy Backing */}
        <circle cx="0" cy="0" r={radius - 3} fill="#0E132B" />
        {/* 3D Kai Boy Portrait */}
        <image
          href={`${import.meta.env.BASE_URL}images/kai/${portraitFile}`}
          x={-(radius - 3)}
          y={-(radius - 3)}
          width={(radius - 3) * 2}
          height={(radius - 3) * 2}
          preserveAspectRatio="xMidYMin slice"
          clipPath={`url(#${clipId})`}
        />
        {/* Crisp White Highlight Ring */}
        <circle cx="0" cy="0" r={radius - 3} fill="none" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.8" />
      </g>
    </g>
  );
};
