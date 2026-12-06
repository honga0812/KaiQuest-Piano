import React from 'react';

export type KaiPortrait = 'welcome' | 'theory' | 'repertoire' | 'games' | 'play';

interface ConcertHeroStageProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  description?: string;
  leftExtra?: React.ReactNode;
  portrait: KaiPortrait;
  mascotBadge: string;
  mascotMessage: string;
  podiumLabel?: string;
  rightLabel?: string;
  rightContent?: React.ReactNode;
  className?: string;
}

/**
 * Responsive Royal Concert Hall Stage Header:
 * - Desktop (xl >= 1280px): Grand 3-column Storybook Gala Stage with Kai center spotlight.
 * - Tablet (md..lg, e.g. iPad 1024x768): Compact single-row stage (~115px tall) so maps & staves appear above the fold!
 * - Mobile (< md, e.g. iPhone 390x844): Ultra-compact top strip so users never scroll 670px past the hero.
 */
export const ConcertHeroStage: React.FC<ConcertHeroStageProps> = ({
  eyebrow,
  title,
  subtitle,
  description,
  leftExtra,
  portrait,
  mascotBadge,
  mascotMessage,
  podiumLabel,
  rightLabel,
  rightContent,
  className = '',
}) => {
  return (
    <section className={`concert-hero-stage w-full text-left ${className}`}>
      {/* Desktop (>= xl): Full 3-column Storybook Gala Grand Stage */}
      <div className="mx-auto hidden max-w-7xl items-center gap-6 px-6 py-5 xl:grid xl:grid-cols-3">
        <div className="min-w-0">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#e6c27a]/45 bg-[#0e132b]/75 px-3 py-0.5 text-xs font-bold text-[#e6c27a]">
            <span>{eyebrow}</span>
          </div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#e6c27a]">
            {title}
          </h1>
          {subtitle && <p className="mt-1 text-base font-bold text-[#fffbf2]">{subtitle}</p>}
          {description && (
            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#fffbf2]/78">{description}</p>
          )}
          {leftExtra && <div className="mt-3">{leftExtra}</div>}
        </div>

        <div className="flex flex-col items-center text-center">
          <div className="relative mb-2.5 max-w-sm rounded-2xl border-2 border-[#e6c27a] bg-[#fffbf2] px-4 py-2 text-[#1e1b3a] shadow-xl shadow-amber-500/20">
            <div className="mb-0.5 text-[10px] font-extrabold tracking-wider text-[#b45309]">✨ {mascotBadge}</div>
            <p className="text-xs font-bold leading-snug text-[#1e1b3a]">{mascotMessage}</p>
          </div>
          <div className="relative h-28 w-28 overflow-hidden rounded-full border-[3px] border-[#e6c27a] bg-[#0e132b] shadow-[0_0_28px_rgba(245,158,11,0.4)]">
            <img
              src={`${import.meta.env.BASE_URL}images/kai/kai_${portrait}.png`}
              alt="Kai 音樂廳指揮家"
              className="h-full w-full object-cover object-top"
              draggable={false}
            />
          </div>
          {podiumLabel && (
            <div className="mt-2 rounded-full border border-[#e6c27a]/50 bg-[#2a1026]/90 px-3.5 py-0.5 text-[11px] font-bold tracking-wider text-[#e6c27a] shadow-md">
              ✦ {podiumLabel} ✦
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col items-end justify-center">
          {rightLabel && (
            <div className="mb-2.5 text-[11px] font-bold tracking-[0.18em] text-[#e6c27a]/90">{rightLabel}</div>
          )}
          {rightContent}
        </div>
      </div>

      {/* Tablet & Mobile (< xl): Compact single-row stage so main content stays above the fold */}
      <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-3.5 py-2.5 sm:px-5 sm:py-3 md:flex-row md:items-center md:justify-between xl:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#e6c27a] bg-[#0e132b] shadow-[0_0_18px_rgba(245,158,11,0.4)] md:h-16 md:w-16">
            <img
              src={`${import.meta.env.BASE_URL}images/kai/kai_${portrait}.png`}
              alt="Kai 音樂廳指揮家"
              className="h-full w-full object-cover object-top"
              draggable={false}
            />
          </div>
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#e6c27a]/40 bg-[#0e132b]/75 px-2.5 py-0.5 text-[10px] font-bold text-[#e6c27a]">
              <span className="truncate max-w-[220px] sm:max-w-xs">{eyebrow}</span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
              <h1 className="font-display text-lg font-extrabold tracking-tight text-[#e6c27a] md:text-2xl">
                {title}
              </h1>
              {subtitle && (
                <span className="hidden text-xs font-bold text-[#fffbf2]/90 sm:inline md:text-sm">
                  · {subtitle}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-[11px] font-semibold text-[#fffbf2]/75 max-w-[260px] sm:max-w-md">
              ✨ {mascotMessage}
            </p>
          </div>
        </div>

        {rightContent && (
          <div className="shrink-0 overflow-x-auto scrollbar-none md:ml-auto">
            {rightContent}
          </div>
        )}
      </div>
    </section>
  );
};

interface HeroStatProps {
  value: React.ReactNode;
  label: string;
  tone?: 'gold' | 'navy';
}

export const HeroStat: React.FC<HeroStatProps> = ({ value, label, tone = 'navy' }) => (
  <div
    className={
      tone === 'gold'
        ? 'flex flex-col items-center rounded-xl xl:rounded-2xl border-2 border-[#e6c27a]/70 bg-gradient-to-b from-[#fde68a] via-[#e6c27a] to-[#f59e0b] px-2.5 py-1.5 xl:px-4 xl:py-3 text-[#0e132b] shadow-md shadow-amber-500/30'
        : 'flex flex-col items-center rounded-xl xl:rounded-2xl border border-[#e6c27a]/35 bg-[#0e132b]/75 px-2.5 py-1.5 xl:px-4 xl:py-3 text-[#fffbf2]'
    }
  >
    <span className={tone === 'gold' ? 'text-sm xl:text-xl font-black leading-tight' : 'text-sm xl:text-xl font-black leading-tight text-[#e6c27a]'}>
      {value}
    </span>
    <span className={tone === 'gold' ? 'mt-0.5 text-[10px] xl:text-[11px] font-extrabold' : 'mt-0.5 text-[10px] xl:text-[11px] font-bold text-[#fffbf2]/80'}>
      {label}
    </span>
  </div>
);
