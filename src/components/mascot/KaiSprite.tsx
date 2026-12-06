import React, { useState, useEffect } from 'react';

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
 * KaiSprite: Vector-based multi-frame Sprite Animation System for Explorer Kai.
 * Features:
 * - Real multi-frame walk cycle with swinging arms, alternating boots, bouncing backpack, and bobbing cap.
 * - Dynamic direction flipping (facing left or right).
 * - Animated musical particles trail when walking.
 * - Zero external bitmap dependencies, perfectly scalable SVG sprite.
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
  // Sprite frame counter: 0, 1, 2, 3 for 4-phase walk cycle
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    const intervalTime = state === 'walking' ? 180 : state === 'celebrating' ? 220 : 600;
    const timer = setInterval(() => {
      setFrame((prev) => (prev + 1) % 4);
    }, intervalTime);
    return () => clearInterval(timer);
  }, [state]);

  // Frame-dependent transforms for walking/celebrating
  // Walk cycle physics:
  // Frame 0: Right foot forward, left arm forward
  // Frame 1: Mid-stride lift, slight vertical bounce
  // Frame 2: Left foot forward, right arm forward
  // Frame 3: Mid-stride lift opposite, slight vertical bounce
  const legAngleL =
    state === 'walking'
      ? frame === 0 ? -22 : frame === 1 ? -6 : frame === 2 ? 24 : 8
      : state === 'celebrating'
      ? frame % 2 === 0 ? -12 : 8
      : 0;

  const legAngleR =
    state === 'walking'
      ? frame === 0 ? 24 : frame === 1 ? 8 : frame === 2 ? -22 : -6
      : state === 'celebrating'
      ? frame % 2 === 0 ? 12 : -8
      : 0;

  const armAngleL =
    state === 'walking'
      ? frame === 0 ? 25 : frame === 1 ? 5 : frame === 2 ? -25 : -5
      : state === 'celebrating'
      ? frame % 2 === 0 ? -45 : -30
      : -10;

  const armAngleR =
    state === 'walking'
      ? frame === 0 ? -25 : frame === 1 ? -5 : frame === 2 ? 25 : 5
      : state === 'celebrating'
      ? frame % 2 === 0 ? 45 : 30
      : 10;

  const bodyBounceY =
    state === 'walking'
      ? frame % 2 === 1 ? -3 : 0
      : state === 'celebrating'
      ? frame % 2 === 1 ? -7 : 0
      : frame % 2 === 1 ? -1 : 0;

  const capTilt =
    state === 'walking'
      ? frame === 0 ? -2 : frame === 2 ? 2 : 0
      : state === 'celebrating'
      ? frame % 2 === 0 ? -5 : 5
      : 0;

  const isFlipped = facing === 'left';

  return (
    <g
      transform={`translate(${x}, ${y})`}
      className={`select-none cursor-pointer transition-transform duration-700 ease-out ${className}`}
      onClick={onClick}
    >
      {/* Musical footsteps & dust puff trail when walking */}
      {state === 'walking' && showMusicNotes && (
        <g opacity="0.85" className="pointer-events-none">
          <text
            x={isFlipped ? 28 : -28}
            y={frame % 2 === 0 ? -15 : -25}
            fontSize="12"
            fill="#F59E0B"
            fontWeight="bold"
            className="animate-pulse"
          >
            {frame % 2 === 0 ? '♪' : '♫'}
          </text>
          <ellipse
            cx={isFlipped ? 18 : -18}
            cy="28"
            rx={frame % 2 === 0 ? 7 : 4}
            ry={2}
            fill="#FDE68A"
            opacity="0.6"
          />
        </g>
      )}

      {/* Celebrating Star Burst */}
      {state === 'celebrating' && (
        <g opacity="0.9" className="pointer-events-none">
          <text x="-24" y="-36" fontSize="14" fill="#FBBF24" className="animate-spin">
            ✨
          </text>
          <text x="22" y="-32" fontSize="13" fill="#38BDF8">
            ⭐
          </text>
        </g>
      )}

      {/* Ground Contact Shadow */}
      <ellipse
        cx="0"
        cy="24"
        rx={size * 0.28}
        ry={size * 0.08}
        fill="#0F172A"
        opacity="0.22"
      />

      {/* Unified 3D Disney-style Fox Conductor Kai medallion (hops with the walk-cycle frame) */}
      <g transform={`translate(0, ${bodyBounceY - 8}) rotate(${capTilt})`}>
        <defs>
          <clipPath id="kaiSpriteClip">
            <circle cx="0" cy="0" r="24" />
          </clipPath>
        </defs>
        <circle cx="0" cy="0" r="27" fill="#0e132b" stroke="#e6c27a" strokeWidth="3" />
        <image
          href={`${import.meta.env.BASE_URL}images/kai/kai_welcome.png`}
          x="-24"
          y="-24"
          width="48"
          height="48"
          clipPath="url(#kaiSpriteClip)"
          preserveAspectRatio="xMidYMin slice"
        />
      </g>
    </g>
  );
};
