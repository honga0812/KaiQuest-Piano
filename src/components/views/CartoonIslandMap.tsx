import React, { useState, useEffect, useRef } from 'react';
import { Lesson, UserProgress, AgeBand } from '../../types/piano';
import { EliLionSvg, PicoDolphinSvg, KabutoBeetleSvg, RexDinoSvg } from '../mascot/AnimalFriends';
import { KaiSprite, KaiSpriteState } from '../mascot/KaiSprite';
import { pianoSynth } from '../../audio/pianoSynthesizer';
import { ISLAND_MAP_THEMES, StationThematicCoord } from './islandMapThemes';
import { IslandThematicScenery } from './IslandThematicScenery';
import { speechGuide } from '../../utils/speechGuide';
import {
  MapVoiceCharacter,
  getAnimalVoiceTip,
  playAnimalVoiceTip,
} from '../../data/animalVoiceTips';

const VOICE_CHARACTER_META: Record<
  MapVoiceCharacter,
  { img: string; ring: string; label: string }
> = {
  rex_dino: {
    img: 'images/friends/rex_dino.png',
    ring: 'border-emerald-400',
    label: '小恐龍 Rex',
  },
  pico_dolphin: {
    img: 'images/friends/pico_dolphin.png',
    ring: 'border-sky-400',
    label: '小海豚 Pico',
  },
  eli_lion: {
    img: 'images/friends/eli_lion.png',
    ring: 'border-amber-400',
    label: '暖暖獅子 Eli',
  },
  kabuto_beetle: {
    img: 'images/friends/kabuto_beetle.png',
    ring: 'border-blue-400',
    label: '甲蟲 Kabuto',
  },
  kai: {
    img: 'images/kai/kai_welcome.png',
    ring: 'border-[#e6c27a]',
    label: '探險家 Kai',
  },
};

interface CartoonIslandMapProps {
  lessons: Lesson[];
  currentAge: AgeBand;
  progress: UserProgress;
  onSelectLesson: (lesson: Lesson) => void;
  className?: string;
}

export const CartoonIslandMap: React.FC<CartoonIslandMapProps> = ({
  lessons,
  currentAge,
  progress,
  onSelectLesson,
  className = '',
}) => {
  const [selectedStationLesson, setSelectedStationLesson] = useState<Lesson | null>(null);
  const [animalSpeech, setAnimalSpeech] = useState<{ character: MapVoiceCharacter; text: string } | null>(null);
  const animalSpeechTimerRef = useRef<number | null>(null);
  const [spriteState, setSpriteState] = useState<KaiSpriteState>('idle');
  const [isVoiceGuideEnabled, setIsVoiceGuideEnabled] = useState(true);
  const [speakingText, setSpeakingText] = useState<string | null>(null);

  // Get active theme configuration
  const currentTheme = ISLAND_MAP_THEMES[currentAge] || ISLAND_MAP_THEMES[4];

  // Map lessons into the 12 non-overlapping waypoints
  const stations = currentTheme.stations.map((coord, idx) => {
    const lesson = lessons[idx];
    const isUnlocked =
      idx === 0 ||
      (lesson &&
        (Boolean(progress.completedLessons[lesson.id]) ||
          Boolean(progress.completedLessons[`lesson-${idx}`])));
    const isCompleted = lesson ? Boolean(progress.completedLessons[lesson.id]?.stars) : false;
    const stars = lesson ? progress.completedLessons[lesson.id]?.stars || 0 : 0;

    return {
      ...coord,
      lessonNumber: idx + 1,
      lesson,
      isUnlocked,
      isCompleted,
      stars,
    };
  });

  // Active station where Kai is perching (current next playable lesson)
  const currentActiveIndex = stations.findIndex((st) => !st.isCompleted && st.isUnlocked);
  const activeIndex = currentActiveIndex !== -1 ? currentActiveIndex : stations.length - 1;
  const activeCoord = stations[activeIndex] || stations[0];

  const [kaiPosIndex, setKaiPosIndex] = useState(activeIndex);

  useEffect(() => {
    if (activeIndex !== kaiPosIndex) {
      setSpriteState('walking');
      const timer = setTimeout(() => {
        setKaiPosIndex(activeIndex);
        setSpriteState('celebrating');
        setTimeout(() => setSpriteState('idle'), 1600);
      }, 700);

      return () => clearTimeout(timer);
    }
  }, [activeIndex]);

  // Clean anti-occlusion perch for Kai
  const currentStation = stations[kaiPosIndex] || stations[0];
  const perchX = currentStation.x + (currentStation.perchOffset?.x ?? 0);
  const perchY = currentStation.y + (currentStation.perchOffset?.y ?? -72);
  const perchFacing = currentStation.perchOffset?.facing ?? 'right';
  const perchBubbleDir = currentStation.perchOffset?.bubbleDir ?? 'top';

  // AI Speech Synthesis Guide - Speaks lesson practice focus & encouraging words
  const speakLessonGuide = (lesson: Lesson, stationName: string) => {
    if (!isVoiceGuideEnabled) return;
    const prompt = `第 ${lesson.lessonNumber} 課《${lesson.songName}》，歡迎來到${stationName}！這節課的練習重點是：${
      lesson.storyScene || '手型保持放鬆圓潤，跟著節奏穩健前行'
    }。探險家 Kai 為你加油，出發吧！`;
    setSpeakingText(prompt);
    speechGuide.speak(prompt, {
      emotion: 'friendly',
      onEnd: () => setSpeakingText(null),
      onError: () => setSpeakingText(null),
    });
  };

  const handleStationClick = (station: (typeof stations)[0]) => {
    if (!station.lesson) return;
    if (!station.isUnlocked) {
      pianoSynth.playGentlePrompt();
      return;
    }
    pianoSynth.playCorrectHitSound();
    setSelectedStationLesson(station.lesson);

    // Speak AI voice guide for this station
    speakLessonGuide(station.lesson, station.name);
  };

  const handleAnimalClick = (character: MapVoiceCharacter) => {
    pianoSynth.playCorrectHitSound();
    const tip = isVoiceGuideEnabled
      ? playAnimalVoiceTip(currentAge, character)
      : getAnimalVoiceTip(currentAge, character);

    setAnimalSpeech({ character, text: tip.text });

    if (animalSpeechTimerRef.current !== null) {
      window.clearTimeout(animalSpeechTimerRef.current);
    }
    animalSpeechTimerRef.current = window.setTimeout(() => {
      setAnimalSpeech(null);
      animalSpeechTimerRef.current = null;
    }, 5500);
  };

  useEffect(() => {
    return () => {
      if (animalSpeechTimerRef.current !== null) {
        window.clearTimeout(animalSpeechTimerRef.current);
      }
    };
  }, []);

  // Build smooth Catmull-Rom -> Cubic Bezier SVG path connecting all 12 stations organically
  const pathD = (() => {
    if (stations.length === 0) return '';
    if (stations.length === 1) return `M ${stations[0].x} ${stations[0].y}`;
    let d = `M ${stations[0].x} ${stations[0].y}`;
    for (let i = 0; i < stations.length - 1; i++) {
      const p0 = stations[Math.max(0, i - 1)];
      const p1 = stations[i];
      const p2 = stations[i + 1];
      const p3 = stations[Math.min(stations.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x} ${p2.y}`;
    }
    return d;
  })();

  const isSymphony = currentTheme.artStyle === 'symphony';

  return (
    <div
      className={`relative w-full rounded-[24px] overflow-hidden gold-filigree select-none flex flex-col ${className}`}
      style={{ backgroundColor: currentTheme.skyGradient.to }}
    >
      {/* Floating Compact Corner Overlays (replaces bulky 56px top bar so the map fills 85%+ of viewport!) */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 z-20 flex items-start justify-between gap-2">
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-[#0e132b]/82 backdrop-blur-md border border-[#e6c27a]/50 px-3 py-1 shadow-md">
          <span className="text-xs font-black text-[#fde68a]">{currentTheme.atmosphereBadge}</span>
          <span className="hidden md:inline text-[11px] text-[#fffbf2]/80 font-bold">
            · 點擊發光站點或動物夥伴互動
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {speakingText && (
            <div className="bg-blue-600/95 backdrop-blur-md text-white font-black text-xs px-3 py-1 rounded-full shadow-md flex items-center gap-1.5 animate-pulse max-w-[200px] sm:max-w-xs">
              <span>🗣️</span>
              <span className="truncate">{speakingText}</span>
              <button
                onClick={() => {
                  window.speechSynthesis.cancel();
                  setSpeakingText(null);
                }}
                className="w-4 h-4 rounded-full bg-white/20 text-[10px] flex items-center justify-center hover:bg-white/40 shrink-0"
                title="停止語音"
              >
                ✕
              </button>
            </div>
          )}

          <button
            onClick={() => {
              const nextState = !isVoiceGuideEnabled;
              setIsVoiceGuideEnabled(nextState);
              if (!nextState && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
                setSpeakingText(null);
              }
            }}
            className={`px-2.5 py-1 rounded-full text-xs font-black transition flex items-center gap-1 border shadow-md backdrop-blur-md ${
              isVoiceGuideEnabled
                ? 'bg-[#0e132b]/85 text-[#fde68a] border-[#e6c27a]/60 hover:bg-[#171e42]'
                : 'bg-[#0e132b]/75 text-[#fffbf2]/65 border-white/20 hover:bg-[#171e42]'
            }`}
            title="開啟或關閉 AI 語音導覽朗讀"
          >
            <span>{isVoiceGuideEnabled ? '🔊' : '🔇'}</span>
            <span className="hidden sm:inline">{isVoiceGuideEnabled ? '語音導覽' : '靜音'}</span>
          </button>
        </div>
      </div>

      {/* Safe Top-Center Floating 3D Character Piano Tip Bubble (Zero Clipping, Zero "XX說：" prefix!) */}
      {animalSpeech && (() => {
        const meta = VOICE_CHARACTER_META[animalSpeech.character];
        return (
          <div
            onClick={() => setAnimalSpeech(null)}
            role="status"
            className="absolute top-12 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-md cursor-pointer animate-fade-in"
          >
            <div className="flex items-center gap-3 rounded-3xl bg-[#fffdf7]/96 backdrop-blur-md border-2 border-[#e6c27a] px-3.5 py-2.5 shadow-[0_14px_34px_rgba(14,19,43,0.45)] text-left">
              <div
                className={`w-12 h-12 rounded-full overflow-hidden border-[2.5px] ${meta.ring} bg-[#0e132b] shrink-0 shadow-md`}
              >
                <img
                  src={`${import.meta.env.BASE_URL}${meta.img}`}
                  alt={meta.label}
                  className="w-full h-full object-cover object-top"
                  draggable={false}
                />
              </div>
              <p className="flex-1 text-xs sm:text-sm font-black text-slate-800 leading-snug">
                {animalSpeech.text}
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAnimalSpeech(null);
                }}
                aria-label="關閉提示氣泡"
                className="w-6 h-6 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-black flex items-center justify-center shrink-0"
              >
                ✕
              </button>
            </div>
          </div>
        );
      })()}

      {/* SVG Cartoon Illustrated Island Map - Full Viewport Showcase (85%+ on iPad 1024x768!) */}
      <div className="relative w-full min-h-[420px] h-[calc(100vh-175px)] md:h-[calc(100vh-76px)]">
        <svg
          viewBox="0 0 1000 620"
          className="w-full h-full"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <linearGradient id="themeSkyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={currentTheme.skyGradient.from} />
              <stop offset="50%" stopColor={currentTheme.skyGradient.mid} />
              <stop offset="100%" stopColor={currentTheme.skyGradient.to} />
            </linearGradient>

            <linearGradient id="roadGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={currentTheme.islandTerrain.roadSurface} />
              <stop offset="100%" stopColor={currentTheme.islandTerrain.roadBorder} />
            </linearGradient>

            <linearGradient id="auroraGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="50%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#EC4899" />
            </linearGradient>

            <linearGradient id="symphonyCurGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="100%" stopColor="#F97316" />
            </linearGradient>

            <linearGradient id="ghibliCurGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FB923C" />
              <stop offset="100%" stopColor="#EA580C" />
            </linearGradient>

            <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#0F172A" floodOpacity="0.25" />
            </filter>
            <filter id="strongShadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#0F172A" floodOpacity="0.35" />
            </filter>
          </defs>

          {/* 1. Backdrop Sky / Ocean */}
          <rect width="1000" height="620" fill="url(#themeSkyGrad)" />

          {/* 2. Custom Themed Island Landmass (Ghibli Ages 4-5; Ages 6-7 render multi-island / mountain in Scenery) */}
          {currentTheme.landmassOuterPath && (
            <>
              {/* Subtle 3D cliff lip under Ghibli islands */}
              <path
                d={currentTheme.landmassOuterPath}
                transform="translate(0, 12)"
                fill={currentTheme.islandTerrain.shoreSand}
                opacity="0.85"
                filter="url(#strongShadow)"
              />
              <path
                d={currentTheme.landmassOuterPath}
                fill={currentTheme.islandTerrain.outer}
                stroke={currentTheme.islandTerrain.roadBorder}
                strokeWidth="3"
              />
            </>
          )}
          {currentTheme.landmassInnerPath && (
            <path
              d={currentTheme.landmassInnerPath}
              fill={currentTheme.islandTerrain.inner}
              opacity="0.96"
            />
          )}

          {/* 3. Thematic Scenery System (Ghibli 4-5yo & Symphony Park 6-7yo) */}
          <IslandThematicScenery theme={currentTheme} />

          {/* 4. Smooth Musical Adventure Road */}
          {isSymphony ? (
            <>
              {/* Glowing neon outer aura track for Symphony Park */}
              <path
                d={pathD}
                fill="none"
                stroke={currentTheme.islandTerrain.roadBorder}
                strokeWidth="22"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.32"
              />
              <path
                d={pathD}
                fill="none"
                stroke={currentTheme.islandTerrain.roadBorder}
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.92"
              />
              <path
                d={pathD}
                fill="none"
                stroke={currentTheme.islandTerrain.roadSurface}
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={pathD}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="10 9"
                opacity="0.95"
              />
            </>
          ) : (
            <>
              {/* Soft warm painted storybook path for Ghibli */}
              <path
                d={pathD}
                fill="none"
                stroke={currentTheme.islandTerrain.roadBorder}
                strokeWidth="18"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.72"
              />
              <path
                d={pathD}
                fill="none"
                stroke={currentTheme.islandTerrain.roadSurface}
                strokeWidth="13"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={pathD}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="9 8"
                opacity="0.88"
              />
            </>
          )}

          {/* ========================================================================= */}
          {/* 5. Animal Friends anchored in each theme's open clearing (Zero Overlap!)  */}
          {/* ========================================================================= */}

          {/* 1. 小恐龍 Rex */}
          <g
            transform={`translate(${currentTheme.animalAnchors.rex.x}, ${currentTheme.animalAnchors.rex.y}) scale(0.68)`}
            className="cursor-pointer transition-transform hover:scale-105 active:scale-95"
            onClick={() => handleAnimalClick('rex_dino')}
          >
            <RexDinoSvg size={82} />
            <g transform="translate(54, 98)">
              <rect x="-38" y="-11" width="76" height="22" rx="11" fill="#064E3B" stroke="#34D399" strokeWidth="1.5" filter="url(#softShadow)" />
              <text x="0" y="3" textAnchor="middle" fontSize="10" fill="#FFFFFF" fontWeight="900">
                🦖 恐龍 Rex
              </text>
            </g>
          </g>

          {/* 2. 躍動海豚 Pico */}
          <g
            transform={`translate(${currentTheme.animalAnchors.pico.x}, ${currentTheme.animalAnchors.pico.y}) scale(0.68)`}
            className="cursor-pointer transition-transform hover:scale-105 active:scale-95"
            onClick={() => handleAnimalClick('pico_dolphin')}
          >
            <PicoDolphinSvg size={82} />
            <g transform="translate(54, 98)">
              <rect x="-38" y="-11" width="76" height="22" rx="11" fill="#0C4A6E" stroke="#38BDF8" strokeWidth="1.5" filter="url(#softShadow)" />
              <text x="0" y="3" textAnchor="middle" fontSize="10" fill="#FFFFFF" fontWeight="900">
                🐬 海豚 Pico
              </text>
            </g>
          </g>

          {/* 3. 暖暖獅子 Eli */}
          <g
            transform={`translate(${currentTheme.animalAnchors.eli.x}, ${currentTheme.animalAnchors.eli.y}) scale(0.68)`}
            className="cursor-pointer transition-transform hover:scale-105 active:scale-95"
            onClick={() => handleAnimalClick('eli_lion')}
          >
            <EliLionSvg size={86} mood="happy" />
            <g transform="translate(66, 105)">
              <rect x="-38" y="-11" width="76" height="22" rx="11" fill="#7C2D12" stroke="#FBBF24" strokeWidth="1.5" filter="url(#softShadow)" />
              <text x="0" y="3" textAnchor="middle" fontSize="10" fill="#FFFFFF" fontWeight="900">
                🦁 獅子 Eli
              </text>
            </g>
          </g>

          {/* 4. 甲蟲小勇士 Kabuto */}
          <g
            transform={`translate(${currentTheme.animalAnchors.kabuto.x}, ${currentTheme.animalAnchors.kabuto.y}) scale(0.68)`}
            className="cursor-pointer transition-transform hover:scale-105 active:scale-95"
            onClick={() => handleAnimalClick('kabuto_beetle')}
          >
            <KabutoBeetleSvg size={82} />
            <g transform="translate(56, 92)">
              <rect x="-38" y="-11" width="76" height="22" rx="11" fill="#1E3A8A" stroke="#60A5FA" strokeWidth="1.5" filter="url(#softShadow)" />
              <text x="0" y="3" textAnchor="middle" fontSize="10" fill="#FFFFFF" fontWeight="900">
                🪲 甲蟲 Kabuto
              </text>
            </g>
          </g>

          {/* ========================================================================= */}
          {/* 6. Milestone Station Nodes - High-Clarity Stepping Stones (ZERO OVERLAP!) */}
          {/* ========================================================================= */}
          {stations.map((st) => {
            const isActive = st.lessonNumber === activeCoord.lessonNumber;
            const isClickable = st.isUnlocked;

            // Dynamic offsets for station name pill and stars to prevent collision with road
            const isBottom = st.labelPosition === 'bottom';
            const isTop = st.labelPosition === 'top';
            const isRight = st.labelPosition === 'right';

            const nameTransform = isBottom
              ? 'translate(0, 42)'
              : isTop
              ? 'translate(0, -42)'
              : 'translate(44, 0)';

            const starsTransform = isBottom
              ? 'translate(0, -35)'
              : isTop
              ? 'translate(0, 35)'
              : 'translate(-38, 0)';

            return (
              <g
                key={`station-${st.lessonNumber}`}
                transform={`translate(${st.x}, ${st.y})`}
                className={`${isClickable ? 'cursor-pointer group' : 'cursor-not-allowed opacity-65'}`}
                onClick={() => handleStationClick(st)}
              >
                {/* Active Pulsing Halo */}
                {isActive && (
                  isSymphony ? (
                    <rect
                      x="-31"
                      y="-31"
                      width="62"
                      height="62"
                      rx="14"
                      transform="rotate(45)"
                      fill="none"
                      stroke="#FDE047"
                      strokeWidth="4"
                      className="animate-ping opacity-75"
                    />
                  ) : (
                    <circle
                      cx="0"
                      cy="0"
                      r="36"
                      fill="none"
                      stroke="#FB923C"
                      strokeWidth="4"
                      className="animate-ping opacity-75"
                    />
                  )
                )}

                {/* Ground Shadow */}
                <ellipse cx="0" cy="12" rx="28" ry="14" fill="#0F172A" opacity="0.28" />

                {/* Main Stage Node: Diamond Gemstone for Symphony (6-7yo) vs Circular Storybook Medallion for Ghibli (4-5yo) */}
                {isSymphony ? (
                  <rect
                    x="-23"
                    y="-23"
                    width="46"
                    height="46"
                    rx="10"
                    transform="rotate(45)"
                    fill={
                      st.isCompleted
                        ? '#10B981'
                        : isActive
                        ? 'url(#symphonyCurGrad)'
                        : st.isUnlocked
                        ? '#1E1B4B'
                        : '#1E293B'
                    }
                    stroke={
                      isActive
                        ? '#FFFFFF'
                        : st.isCompleted
                        ? '#A7F3D0'
                        : st.isUnlocked
                        ? '#FDE047'
                        : '#64748B'
                    }
                    strokeWidth={isActive ? '3.5' : '2.8'}
                    filter="url(#softShadow)"
                    className="transition-transform group-hover:scale-110"
                  />
                ) : (
                  <circle
                    cx="0"
                    cy="0"
                    r="27"
                    fill={
                      st.isCompleted
                        ? '#10B981'
                        : isActive
                        ? 'url(#ghibliCurGrad)'
                        : st.isUnlocked
                        ? '#FFFDF7'
                        : '#E2E8F0'
                    }
                    stroke={
                      isActive
                        ? '#FFFFFF'
                        : st.isCompleted
                        ? '#ECFDF5'
                        : st.isUnlocked
                        ? '#92400E'
                        : '#94A3B8'
                    }
                    strokeWidth={isActive ? '3.5' : '3'}
                    filter="url(#softShadow)"
                    className="transition-transform group-hover:scale-110"
                  />
                )}

                {/* Enlarged Landmark Icon in upper half */}
                <text x="0" y="-3" textAnchor="middle" fontSize="20" filter="url(#softShadow)">
                  {st.lesson ? st.lesson.badgeIcon : st.landmark}
                </text>

                {/* Level Number & Solfege pill embedded inside lower half */}
                <rect
                  x="-20"
                  y="7"
                  width="40"
                  height="15"
                  rx="7.5"
                  fill={isSymphony ? '#0E132B' : '#78350F'}
                  opacity="0.9"
                />
                <text x="0" y="18" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={isSymphony ? '#FDE68A' : '#FFFDF7'}>
                  {st.lessonNumber}·{st.solfege}
                </text>

                {/* Stars docked neatly away from label direction */}
                {st.isCompleted && (
                  <g transform={starsTransform}>
                    <rect x="-20" y="-7" width="40" height="14" rx="7" fill="#064E3B" stroke="#34D399" strokeWidth="1.5" />
                    <text x="0" y="4" textAnchor="middle" fontSize="9.5" fill="#FDE047" fontWeight="bold">
                      {'★'.repeat(st.stars || 3)}
                    </text>
                  </g>
                )}

                {/* Lock badge if locked */}
                {!st.isUnlocked && (
                  <g transform="translate(18, -18)">
                    <circle cx="0" cy="0" r="10" fill="#334155" stroke="#FFFFFF" strokeWidth="2" />
                    <text x="0" y="3.5" textAnchor="middle" fontSize="9">🔒</text>
                  </g>
                )}

                {/* Station Name Pill styled per artStyle */}
                <g transform={nameTransform}>
                  <rect
                    x="-36"
                    y="-9"
                    width="72"
                    height="18"
                    rx="9"
                    fill={isSymphony ? '#0E132B' : '#FFFDF7'}
                    stroke={isSymphony ? '#E6C27A' : '#92400E'}
                    strokeWidth="1.5"
                    opacity={isSymphony ? '0.92' : '0.96'}
                    filter="url(#softShadow)"
                  />
                  <text
                    x="0"
                    y="3.5"
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="900"
                    fill={isSymphony ? '#FDE68A' : '#1E293B'}
                  >
                    {st.name.length > 5 ? st.name.slice(0, 5) : st.name}
                  </text>
                </g>
              </g>
            );
          })}

          {/* 7. Explorer Kai Sprite along the Trail (Non-occluding) */}
          {activeCoord && (() => {
            const isBottom = currentStation.labelPosition === 'bottom';
            const bubbleX = perchBubbleDir === 'left' ? -120 : perchBubbleDir === 'right' ? 30 : -45;
            const bubbleY = perchBubbleDir === 'top' ? -55 : perchBubbleDir === 'bottom' ? 38 : -15;

            return (
              <g
                className="cursor-pointer"
                onClick={() => {
                  setSpriteState('walking');
                  handleAnimalClick('kai');
                  setTimeout(() => setSpriteState('celebrating'), 600);
                  setTimeout(() => setSpriteState('idle'), 2200);
                }}
              >
                <KaiSprite
                  x={perchX}
                  y={perchY}
                  size={70}
                  facing={perchFacing}
                  state={spriteState}
                  showMusicNotes={true}
                />

                <g transform={`translate(${perchX + bubbleX}, ${perchY + bubbleY})`}>
                  <rect
                    x="0"
                    y="0"
                    width="112"
                    height="32"
                    rx="14"
                    fill="#FFFFFF"
                    stroke="#F59E0B"
                    strokeWidth="2"
                    filter="url(#softShadow)"
                  />
                  <text x="56" y="13" textAnchor="middle" fontSize="10" fontWeight="900" fill="#78350F">
                    {spriteState === 'walking' ? '🏃 前往下一關！' : '下一站出發！'}
                  </text>
                  <text x="56" y="24" textAnchor="middle" fontSize="9.5" fontWeight="black" fill="#2563EB">
                    {activeCoord.lesson ? `《${activeCoord.lesson.songName}》` : '開始挑戰'}
                  </text>
                </g>
              </g>
            );
          })()}

        </svg>
      </div>

      {/* Station Preview Modal with AI Voice Guide */}
      {selectedStationLesson && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in text-left"
          onClick={() => {
            speechGuide.stop();
            setSelectedStationLesson(null);
          }}
        >
          <div
            className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border-4 border-[#e6c27a] transform transition-transform animate-scale-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="text-3xl">{selectedStationLesson.badgeIcon}</span>
                <div>
                  <span className="text-xs font-mono font-black text-amber-600 uppercase block">
                    第 {selectedStationLesson.lessonNumber} 課關卡
                  </span>
                  <h3 className="text-xl font-black text-slate-900">
                    {selectedStationLesson.title}
                  </h3>
                </div>
              </div>
              <button
                onClick={() => {
                  speechGuide.stop();
                  setSelectedStationLesson(null);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center font-black"
              >
                ✕
              </button>
            </div>

            {/* AI Voice Guide Playback in Modal */}
            <div className="mb-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-2xl animate-bounce">🤖</span>
                <div className="text-xs">
                  <span className="font-black text-blue-900 block">AI 語音導覽朗讀</span>
                  <span className="text-slate-600 font-medium">聆聽本課重點與鼓舞話語</span>
                </div>
              </div>
              <button
                onClick={() => {
                  const station = stations.find((s) => s.lessonNumber === selectedStationLesson.lessonNumber);
                  speakLessonGuide(selectedStationLesson, station ? station.name : selectedStationLesson.title);
                }}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black transition active:scale-95 shadow-xs flex items-center gap-1"
              >
                <span>🔊</span>
                <span>再次朗讀</span>
              </button>
            </div>

            <p className="text-xs md:text-sm text-slate-600 mb-4 bg-amber-50 p-3 rounded-2xl border border-amber-200">
              {selectedStationLesson.storyScene}
            </p>

            <div className="grid grid-cols-2 gap-2 mb-4 text-xs">
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                <span className="text-slate-500 font-bold block mb-0.5">調性/難度</span>
                <span className="text-slate-800 font-black">
                  {selectedStationLesson.keySignature || 'C大調'} · Lv.{selectedStationLesson.difficultyLevel || 1}
                </span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                <span className="text-slate-500 font-bold block mb-0.5">榮譽徽章</span>
                <span className="text-amber-800 font-black truncate block">
                  {selectedStationLesson.badgeIcon} {selectedStationLesson.badgeTitle}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                speechGuide.stop();
                onSelectLesson(selectedStationLesson);
                setSelectedStationLesson(null);
              }}
              className="w-full py-3.5 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 hover:from-amber-500 hover:to-orange-500 text-slate-950 font-black text-base rounded-2xl shadow-lg transition active:scale-95 flex items-center justify-center gap-2 border-2 border-white"
            >
              <span>🚀 立即開始本關練習</span>
              <span>➔</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
