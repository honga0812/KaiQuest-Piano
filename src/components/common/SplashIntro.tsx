import React, { useEffect, useRef, useState } from 'react';

interface SplashIntroProps {
  onFinish: () => void;
  forceReplay?: boolean;
}

export const SplashIntro: React.FC<SplashIntroProps> = ({ onFinish, forceReplay = false }) => {
  const [fadingOut, setFadingOut] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeIntervalRef = useRef<number | null>(null);

  const fadeOutAndStopAudio = (durationMs = 180) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (fadeIntervalRef.current !== null) {
      window.clearInterval(fadeIntervalRef.current);
      fadeIntervalRef.current = null;
    }
    if (audio.paused || audio.volume <= 0.01) {
      audio.pause();
      audio.currentTime = 0;
      return;
    }

    const startVol = audio.volume;
    const steps = 8;
    const stepMs = Math.max(15, Math.floor(durationMs / steps));
    let currentStep = 0;

    fadeIntervalRef.current = window.setInterval(() => {
      currentStep += 1;
      const nextVol = Math.max(0, startVol * (1 - currentStep / steps));
      audio.volume = nextVol;
      if (currentStep >= steps) {
        if (fadeIntervalRef.current !== null) {
          window.clearInterval(fadeIntervalRef.current);
          fadeIntervalRef.current = null;
        }
        audio.pause();
        audio.currentTime = 0;
      }
    }, stepMs);
  };

  useEffect(() => {
    try {
      sessionStorage.setItem('kai_piano_splash_seen', '1');
    } catch {
      // ignore storage errors
    }

    // Play bespoke acoustic grand piano splash chime (gracefully ignores autoplay blocks)
    try {
      const audio = new Audio(`${import.meta.env.BASE_URL}audio/splash_piano_chime.mp3`);
      audio.volume = 0.78;
      audio.preload = 'auto';
      audioRef.current = audio;
      audio.play().catch(() => {});
    } catch {
      // ignore audio construction errors
    }

    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
      fadeOutAndStopAudio(300);
    }, 2000);

    const doneTimer = window.setTimeout(() => {
      onFinish();
    }, 2350);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      if (fadeIntervalRef.current !== null) {
        window.clearInterval(fadeIntervalRef.current);
        fadeIntervalRef.current = null;
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioRef.current = null;
      }
    };
  }, [onFinish, forceReplay]);

  const handleSkip = () => {
    setFadingOut(true);
    fadeOutAndStopAudio(160);
    window.setTimeout(onFinish, 180);
  };

  return (
    <div
      onClick={handleSkip}
      role="dialog"
      aria-label="Kai Piano 進場歡迎動畫"
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center px-6 select-none cursor-pointer transition-opacity duration-350 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'linear-gradient(150deg, #FFFDF7 0%, #EFF8FF 52%, #ECFDF5 100%)',
      }}
    >
      {/* Inline Keyframes for Silky 4-Beat Logo Choreography */}
      <style>{`
        @keyframes kpWingDraw {
          0% { stroke-dashoffset: 1000; opacity: 0.35; }
          100% { stroke-dashoffset: 0; opacity: 1; }
        }
        @keyframes kpWingFillIn {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        @keyframes kpFlowerBloom {
          0% { opacity: 0; transform: translate(186px, 178px) scale(0) rotate(-110deg); }
          70% { opacity: 1; transform: translate(186px, 178px) scale(1.08) rotate(12deg); }
          100% { opacity: 1; transform: translate(186px, 178px) scale(0.92) rotate(0deg); }
        }
        @keyframes kpNoteHop {
          0% { opacity: 0; transform: translate(306px, 118px) scale(0.5) rotate(-14deg); }
          65% { opacity: 1; transform: translate(306px, 80px) scale(1.12) rotate(10deg); }
          100% { opacity: 1; transform: translate(306px, 88px) scale(1) rotate(6deg); }
        }
        @keyframes kpKeysSlide {
          0% { opacity: 0; transform: translateY(22px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes kpDotPop {
          0% { opacity: 0; transform: scale(0); }
          55% { opacity: 1; transform: scale(1.75); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes kpWordmarkIn {
          0% { opacity: 0; transform: translate(256px, 444px) scale(0.9); }
          70% { opacity: 1; transform: translate(256px, 423px) scale(1.03); }
          100% { opacity: 1; transform: translate(256px, 426px) scale(1); }
        }
        @keyframes kpStarTwinkle {
          0% { opacity: 0; transform: translate(193px, 375px) scale(0) rotate(-45deg); }
          55% { opacity: 1; transform: translate(193px, 375px) scale(1.38) rotate(15deg); }
          80% { opacity: 1; transform: translate(193px, 375px) scale(0.92) rotate(-5deg); }
          100% { opacity: 1; transform: translate(193px, 375px) scale(1.08) rotate(0deg); }
        }
        @keyframes kpTaglineIn {
          0% { opacity: 0; transform: translateY(14px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .kp-wing-stroke {
          stroke-dasharray: 1000;
          stroke-dashoffset: 1000;
          animation: kpWingDraw 0.65s cubic-bezier(0.22, 1, 0.36, 1) 0.02s forwards;
        }
        .kp-wing-fill {
          opacity: 0;
          animation: kpWingFillIn 0.45s ease-out 0.42s forwards;
        }
        .kp-flower {
          opacity: 0;
          animation: kpFlowerBloom 0.58s cubic-bezier(0.34, 1.56, 0.64, 1) 0.55s forwards;
        }
        .kp-note {
          opacity: 0;
          animation: kpNoteHop 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) 0.68s forwards;
        }
        .kp-spark-dot {
          opacity: 0;
          transform-box: fill-box;
          transform-origin: center;
          animation: kpDotPop 0.4s ease-out 0.85s forwards;
        }
        .kp-keys {
          opacity: 0;
          animation: kpKeysSlide 0.48s cubic-bezier(0.22, 1, 0.36, 1) 0.88s forwards;
        }
        .kp-dot-1 {
          opacity: 0;
          transform-box: fill-box;
          transform-origin: center;
          animation: kpDotPop 0.42s cubic-bezier(0.34, 1.56, 0.64, 1) 1.05s forwards;
        }
        .kp-dot-2 {
          opacity: 0;
          transform-box: fill-box;
          transform-origin: center;
          animation: kpDotPop 0.42s cubic-bezier(0.34, 1.56, 0.64, 1) 1.20s forwards;
        }
        .kp-dot-3 {
          opacity: 0;
          transform-box: fill-box;
          transform-origin: center;
          animation: kpDotPop 0.42s cubic-bezier(0.34, 1.56, 0.64, 1) 1.35s forwards;
        }
        .kp-wordmark {
          opacity: 0;
          animation: kpWordmarkIn 0.52s cubic-bezier(0.34, 1.56, 0.64, 1) 1.25s forwards;
        }
        .kp-star {
          opacity: 0;
          animation: kpStarTwinkle 0.62s cubic-bezier(0.34, 1.56, 0.64, 1) 1.45s forwards;
        }
        .kp-tagline {
          opacity: 0;
          animation: kpTaglineIn 0.5s ease-out 1.42s forwards;
        }
      `}</style>

      {/* Soft Sunlit Storybook Bokeh Bubbles */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-16 -left-16 w-72 h-72 rounded-full bg-amber-200/35 blur-3xl" />
        <div className="absolute top-1/4 -right-20 w-80 h-80 rounded-full bg-sky-200/40 blur-3xl" />
        <div className="absolute -bottom-20 left-1/3 w-96 h-96 rounded-full bg-emerald-200/35 blur-3xl" />
      </div>

      {/* Top-Right Skip Button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleSkip();
        }}
        className="absolute top-5 right-5 px-4 py-1.5 rounded-full bg-white/85 hover:bg-white border border-amber-300 text-slate-700 text-xs font-black tracking-wide shadow-sm backdrop-blur-md transition active:scale-95"
      >
        跳過 ▸
      </button>

      {/* Center Choreographed Minimalist Logo SVG */}
      <div className="relative flex flex-col items-center text-center max-w-md w-full">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 512 465"
          className="w-[260px] h-[236px] sm:w-[320px] sm:h-[290px] overflow-visible"
        >
          <defs>
            <linearGradient id="splashWingLine" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="52%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
            <linearGradient id="splashWingFill" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.14" />
            </linearGradient>
            <linearGradient id="splashKaiGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#F97316" />
            </linearGradient>
            <linearGradient id="splashPianoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
            <filter id="splashGlow" x="-20%" y="-20%" width="140%" height="145%">
              <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#0F172A" floodOpacity="0.13" />
            </filter>
          </defs>

          <g filter="url(#splashGlow)">
            {/* Beat 1 (0.0s–0.65s): Minimalist S-Curve Grand Piano Wing Fill + Brushstroke */}
            <path
              className="kp-wing-fill"
              d="M 118 282 L 118 148 C 118 96, 174 78, 218 102 C 248 118, 260 156, 298 172 C 334 188, 388 188, 388 240 L 388 282 Z"
              fill="url(#splashWingFill)"
            />
            <path
              className="kp-wing-stroke"
              pathLength={1000}
              d="M 118 282 L 118 148 C 118 96, 174 78, 218 102 C 248 118, 260 156, 298 172 C 334 188, 388 188, 388 240 L 388 282"
              fill="none"
              stroke="url(#splashWingLine)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Beat 2 (0.55s–1.15s): Petite 5-Petal Star-Flower Bloom + Coral Eighth Note Hop */}
            <g className="kp-flower">
              <ellipse cx="0" cy="-16" rx="8" ry="13.5" fill="#6366F1" transform="rotate(0)" />
              <ellipse cx="0" cy="-16" rx="8" ry="13.5" fill="#F472B6" transform="rotate(72)" />
              <ellipse cx="0" cy="-16" rx="8" ry="13.5" fill="#FB923C" transform="rotate(144)" />
              <ellipse cx="0" cy="-16" rx="8" ry="13.5" fill="#10B981" transform="rotate(216)" />
              <ellipse cx="0" cy="-16" rx="8" ry="13.5" fill="#FBBF24" transform="rotate(288)" />
              <circle cx="0" cy="0" r="8.5" fill="#FFFDF7" stroke="#FFFFFF" strokeWidth="1.5" />
            </g>

            <g className="kp-note">
              <path
                d="M 12,44 L 12,8 C 24,8 31,15 28,23"
                fill="none"
                stroke="#FB7185"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
              <ellipse cx="5" cy="46" rx="10" ry="7.4" transform="rotate(-18 5 46)" fill="#FB7185" />
            </g>
            <circle className="kp-spark-dot" cx="364" cy="144" r="4.5" fill="#FBBF24" />

            {/* Beat 3 (0.90s–1.50s): Minimalist Piano Keyboard Strip + 3 Pastel Touch Dots Wave */}
            <g className="kp-keys">
              <rect
                x="108"
                y="278"
                width="290"
                height="66"
                rx="16"
                fill="#FFFFFF"
                stroke="#E2E8F0"
                strokeWidth="2.5"
              />
              <g stroke="#CBD5E1" strokeWidth="1.5">
                <line x1="149" y1="280" x2="149" y2="342" />
                <line x1="191" y1="280" x2="191" y2="342" />
                <line x1="232" y1="280" x2="232" y2="342" />
                <line x1="274" y1="280" x2="274" y2="342" />
                <line x1="315" y1="280" x2="315" y2="342" />
                <line x1="357" y1="280" x2="357" y2="342" />
              </g>
              <g fill="#1E293B">
                <rect x="139" y="278" width="19" height="37" rx="5.5" />
                <rect x="181" y="278" width="19" height="37" rx="5.5" />
                <rect x="264" y="278" width="19" height="37" rx="5.5" />
                <rect x="305" y="278" width="19" height="37" rx="5.5" />
                <rect x="347" y="278" width="19" height="37" rx="5.5" />
              </g>
              <circle className="kp-dot-1" cx="129" cy="331" r="4.6" fill="#FB7185" />
              <circle className="kp-dot-2" cx="212" cy="331" r="4.6" fill="#FBBF24" />
              <circle className="kp-dot-3" cx="295" cy="331" r="4.6" fill="#10B981" />
            </g>
          </g>

          {/* Beat 4 (1.25s–2.25s): "Kaı Piano" Wordmark + Sparkling Star above 'ı' */}
          <g
            className="kp-wordmark"
            textAnchor="middle"
            fontFamily="'Fredoka','Nunito','SF Pro Rounded','Arial Rounded MT Bold',sans-serif"
            fontWeight="800"
            fontSize="68"
            letterSpacing="1.5"
          >
            <text x="0" y="0" stroke="#FFFFFF" strokeWidth="11" strokeLinejoin="round" fill="#FFFFFF">
              <tspan>Kaı </tspan>
              <tspan>Piano</tspan>
            </text>
            <text x="0" y="0">
              <tspan fill="url(#splashKaiGrad)">Kaı </tspan>
              <tspan fill="url(#splashPianoGrad)">Piano</tspan>
            </text>
          </g>
          <g className="kp-star">
            <path
              d="M 0,-13 L 3.8,-3.8 L 13,0 L 3.8,3.8 L 0,13 L -3.8,3.8 L -13,0 L -3.8,-3.8 Z"
              fill="#FBBF24"
              stroke="#FFFFFF"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
          </g>
        </svg>

        {/* Warm 3D Kai Boy Greeting & Tagline */}
        <div className="kp-tagline mt-3 flex items-center gap-3 px-4 py-2 rounded-full bg-white/85 border-2 border-amber-200/90 shadow-md backdrop-blur-md">
          <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-amber-400 bg-[#0e132b] shrink-0 shadow-xs">
            <img
              src={`${import.meta.env.BASE_URL}images/kai/kai_welcome.png`}
              alt="Kai 小鋼琴家"
              className="w-full h-full object-cover object-top"
              draggable={false}
            />
          </div>
          <div className="text-left pr-1">
            <div className="text-sm sm:text-base font-black text-slate-800 leading-tight">
              跟 Kai 一起，彈出魔法旋律！
            </div>
            <div className="text-[11px] font-bold text-slate-500">
              輕觸任意處立即進入音樂廳
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
