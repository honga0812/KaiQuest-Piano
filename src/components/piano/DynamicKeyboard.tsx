import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { generatePianoKeys, midiToNoteName } from '../../utils/musicMath';
import { TargetNote } from '../../types/piano';
import { pianoSynth } from '../../audio/pianoSynthesizer';

interface DynamicKeyboardProps {
  currentTargetNote?: TargetNote;
  liveActiveMidiNote?: number;
  onKeyPress?: (midiNote: number) => void;
  showFingerNumbers?: boolean;
  notes?: TargetNote[];
  /** Explicit minimum MIDI note to include in the visible range */
  minMidi?: number;
  /** Explicit maximum MIDI note to include in the visible range */
  maxMidi?: number;
  /** Optional list of target MIDI notes for smart auto-fit */
  targetMidiNotes?: number[];
  /** Optional active/expected MIDI note for auto-scrolling into view */
  expectedMidi?: number;
  /** Show compact range-shift controls (◀ 往低音 / 中央 C / 往高音 ▶) */
  showRangeControls?: boolean;
  className?: string;
}

// Total supported playable range: C2 (36) through C6 (84) — covers all 80 pieces (E2=40..G5=79) and full C3-C6 free play
export const KEYBOARD_GLOBAL_MIN_MIDI = 36; // C2
export const KEYBOARD_GLOBAL_MAX_MIDI = 84; // C6

const WHITE_KEY_PITCH_CLASSES = new Set([0, 2, 4, 5, 7, 9, 11]);
const ALL_WHITE_MIDIS: number[] = [];
for (let m = KEYBOARD_GLOBAL_MIN_MIDI; m <= KEYBOARD_GLOBAL_MAX_MIDI; m++) {
  if (WHITE_KEY_PITCH_CLASSES.has(m % 12)) {
    ALL_WHITE_MIDIS.push(m);
  }
}

function nearestWhiteIndexFloor(midi: number): number {
  const clamped = Math.max(KEYBOARD_GLOBAL_MIN_MIDI, Math.min(KEYBOARD_GLOBAL_MAX_MIDI, midi));
  let idx = 0;
  for (let i = 0; i < ALL_WHITE_MIDIS.length; i++) {
    if (ALL_WHITE_MIDIS[i] <= clamped) idx = i;
    else break;
  }
  return idx;
}

function nearestWhiteIndexCeil(midi: number): number {
  const clamped = Math.max(KEYBOARD_GLOBAL_MIN_MIDI, Math.min(KEYBOARD_GLOBAL_MAX_MIDI, midi));
  for (let i = 0; i < ALL_WHITE_MIDIS.length; i++) {
    if (ALL_WHITE_MIDIS[i] >= clamped) return i;
  }
  return ALL_WHITE_MIDIS.length - 1;
}

// Rainbow Color Palette for Pitch Classes (Orff & Kodaly Method for Children)
const PITCH_RAINBOW_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Do: { bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-300' },
  Re: { bg: 'bg-amber-100', text: 'text-amber-800', border: 'border-amber-300' },
  Mi: { bg: 'bg-yellow-100', text: 'text-yellow-800', border: 'border-yellow-300' },
  Fa: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-300' },
  Sol: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-300' },
  La: { bg: 'bg-indigo-100', text: 'text-indigo-700', border: 'border-indigo-300' },
  Ti: { bg: 'bg-purple-100', text: 'text-purple-700', border: 'border-purple-300' },
};

const DEFAULT_WHITE_KEY_WINDOW = 15; // 2 full octaves (e.g. C4..C6 or C3..C5) — big, kid-friendly touch targets
const SHIFT_WHITE_KEYS_STEP = 4; // Shift ~half an octave per click

export const DynamicKeyboard: React.FC<DynamicKeyboardProps> = ({
  currentTargetNote,
  liveActiveMidiNote,
  onKeyPress,
  showFingerNumbers = true,
  notes,
  minMidi: minMidiProp,
  maxMidi: maxMidiProp,
  targetMidiNotes,
  expectedMidi,
  showRangeControls = true,
  className = '',
}) => {
  // Compute desired song bounds from props (notes / targetMidiNotes / minMidi / maxMidi)
  const songBounds = useMemo(() => {
    const collected: number[] = [];
    if (targetMidiNotes && targetMidiNotes.length > 0) {
      collected.push(...targetMidiNotes);
    } else if (notes && notes.length > 0) {
      collected.push(...notes.map((n) => n.midiNote));
    }
    if (minMidiProp !== undefined) collected.push(minMidiProp);
    if (maxMidiProp !== undefined) collected.push(maxMidiProp);

    if (collected.length === 0) {
      // FreePlay / no song loaded: default comfortable 2-octave window C3 (48) to C5 (72),
      // or centered around Middle C: G3 (55) to G5 (79) (15 white keys)
      const startIdx = nearestWhiteIndexFloor(55); // G3
      const endIdx = Math.min(ALL_WHITE_MIDIS.length - 1, startIdx + DEFAULT_WHITE_KEY_WINDOW - 1);
      return { startIdx, endIdx, hasSong: false };
    }

    const rawMin = Math.min(...collected);
    const rawMax = Math.max(...collected);

    // Pad 1 white key on left & right so edge notes are comfortable to tap
    let lowIdx = Math.max(0, nearestWhiteIndexFloor(rawMin) - 1);
    let highIdx = Math.min(ALL_WHITE_MIDIS.length - 1, nearestWhiteIndexCeil(rawMax) + 1);

    const span = highIdx - lowIdx + 1;
    if (span < 13) {
      // Expand gently to at least 13 white keys (never cramped, balanced proportions)
      const needed = 13 - span;
      const addLeft = Math.floor(needed / 2);
      const addRight = needed - addLeft;
      lowIdx = Math.max(0, lowIdx - addLeft);
      highIdx = Math.min(ALL_WHITE_MIDIS.length - 1, highIdx + addRight);
      // If hit boundary on one side, extend the other
      if (highIdx - lowIdx + 1 < 13) {
        if (lowIdx === 0) highIdx = Math.min(ALL_WHITE_MIDIS.length - 1, 12);
        else lowIdx = Math.max(0, highIdx - 12);
      }
    } else if (span > DEFAULT_WHITE_KEY_WINDOW) {
      // Wide multi-octave song: keep a crisp 15-white-key sliding window starting at lowIdx
      highIdx = lowIdx + DEFAULT_WHITE_KEY_WINDOW - 1;
    }

    return { startIdx: lowIdx, endIdx: highIdx, hasSong: true };
  }, [notes, targetMidiNotes, minMidiProp, maxMidiProp]);

  const [windowStartIdx, setWindowStartIdx] = useState<number>(songBounds.startIdx);
  const [windowSize, setWindowSize] = useState<number>(songBounds.endIdx - songBounds.startIdx + 1);

  // Auto-fit window whenever the loaded song bounds change
  useEffect(() => {
    setWindowStartIdx(songBounds.startIdx);
    setWindowSize(songBounds.endIdx - songBounds.startIdx + 1);
  }, [songBounds.startIdx, songBounds.endIdx]);

  // Auto-scroll window if the active/expected target note is outside the visible window!
  const activeTargetMidi = expectedMidi ?? currentTargetNote?.midiNote;
  useEffect(() => {
    if (activeTargetMidi === undefined) return;
    const clampedTarget = Math.max(
      KEYBOARD_GLOBAL_MIN_MIDI,
      Math.min(KEYBOARD_GLOBAL_MAX_MIDI, activeTargetMidi)
    );
    const currentStartMidi = ALL_WHITE_MIDIS[windowStartIdx] ?? KEYBOARD_GLOBAL_MIN_MIDI;
    const currentEndIdx = Math.min(ALL_WHITE_MIDIS.length - 1, windowStartIdx + windowSize - 1);
    const currentEndMidi = ALL_WHITE_MIDIS[currentEndIdx] ?? KEYBOARD_GLOBAL_MAX_MIDI;

    if (clampedTarget < currentStartMidi || clampedTarget > currentEndMidi) {
      const targetWhiteIdx = nearestWhiteIndexFloor(clampedTarget);
      const centeredStart = Math.max(
        0,
        Math.min(
          ALL_WHITE_MIDIS.length - windowSize,
          targetWhiteIdx - Math.floor(windowSize / 2)
        )
      );
      setWindowStartIdx(centeredStart);
    }
  }, [activeTargetMidi, windowStartIdx, windowSize]);

  const clampedStartIdx = Math.max(0, Math.min(ALL_WHITE_MIDIS.length - windowSize, windowStartIdx));
  const clampedEndIdx = Math.min(ALL_WHITE_MIDIS.length - 1, clampedStartIdx + windowSize - 1);
  const startMidi = ALL_WHITE_MIDIS[clampedStartIdx];
  const endMidi = ALL_WHITE_MIDIS[clampedEndIdx];

  const canShiftLeft = clampedStartIdx > 0;
  const canShiftRight = clampedEndIdx < ALL_WHITE_MIDIS.length - 1;

  const handleShiftLeft = useCallback(() => {
    setWindowStartIdx((prev) => Math.max(0, prev - SHIFT_WHITE_KEYS_STEP));
  }, []);

  const handleShiftRight = useCallback(() => {
    setWindowStartIdx((prev) =>
      Math.min(ALL_WHITE_MIDIS.length - windowSize, prev + SHIFT_WHITE_KEYS_STEP)
    );
  }, [windowSize]);

  const handleResetMiddleC = useCallback(() => {
    if (songBounds.hasSong) {
      setWindowStartIdx(songBounds.startIdx);
      setWindowSize(songBounds.endIdx - songBounds.startIdx + 1);
    } else {
      const c4Idx = nearestWhiteIndexFloor(60); // C4
      const centered = Math.max(
        0,
        Math.min(ALL_WHITE_MIDIS.length - windowSize, c4Idx - Math.floor(windowSize / 2))
      );
      setWindowStartIdx(centered);
    }
  }, [songBounds, windowSize]);

  // Horizontal swipe on the top range bar to pan octaves
  const swipeStartXRef = useRef<number | null>(null);
  const handleRailPointerDown = (e: React.PointerEvent) => {
    swipeStartXRef.current = e.clientX;
  };
  const handleRailPointerUp = (e: React.PointerEvent) => {
    if (swipeStartXRef.current === null) return;
    const dx = e.clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (Math.abs(dx) > 36) {
      if (dx > 0) handleShiftLeft();
      else handleShiftRight();
    }
  };

  const keys = useMemo(() => generatePianoKeys(startMidi, endMidi), [startMidi, endMidi]);
  const whiteKeys = useMemo(() => keys.filter((k) => !k.isBlack), [keys]);
  const blackKeys = useMemo(() => keys.filter((k) => k.isBlack), [keys]);

  const activePointerKeysRef = useRef<Set<number>>(new Set());

  const handleKeyDown = useCallback(
    (midiNote: number) => {
      activePointerKeysRef.current.add(midiNote);
      // Play zero-latency real sampled grand piano noteOn (with fallback to playNote)
      const synth = pianoSynth as typeof pianoSynth & {
        noteOn?: (midi: number, velocity?: number) => void;
      };
      if (typeof synth.noteOn === 'function') {
        synth.noteOn(midiNote, 0.85);
      } else {
        pianoSynth.playNote(midiNote, 0.85, 1.2);
      }
      onKeyPress?.(midiNote);
    },
    [onKeyPress]
  );

  const handleKeyUp = useCallback((midiNote: number) => {
    if (!activePointerKeysRef.current.has(midiNote)) return;
    activePointerKeysRef.current.delete(midiNote);
    const synth = pianoSynth as typeof pianoSynth & {
      noteOff?: (midi: number) => void;
    };
    synth.noteOff?.(midiNote);
  }, []);

  const isLeftHandTarget = currentTargetNote?.hand === 'left';
  const rangeLabel = `${midiToNoteName(startMidi)} – ${midiToNoteName(endMidi)}`;

  return (
    <div className={`relative w-full select-none pt-5 sm:pt-6 xl:pt-8 ${className}`}>
      {/* Keyboard Bed Container - Enlarged Playable Proportions for Option B (iPad & Mobile) */}
      <div className="relative w-full bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-2 md:p-2.5 shadow-2xl border-2 border-[#e6c27a]/60 flex flex-col overflow-visible">
        {/* Compact Range Shift Control Bar (Zero extra screen bloat, swipeable!) */}
        {showRangeControls && (
          <div
            onPointerDown={handleRailPointerDown}
            onPointerUp={handleRailPointerUp}
            className="flex items-center justify-between gap-1.5 px-1.5 pb-1.5 z-20 text-[11px]"
          >
            <button
              type="button"
              onClick={handleShiftLeft}
              disabled={!canShiftLeft}
              className={`px-2.5 py-0.5 rounded-lg font-black border transition active:scale-95 flex items-center gap-1 ${
                canShiftLeft
                  ? 'bg-[#171e42] hover:bg-[#232d5e] text-[#fcd34d] border-[#e6c27a]/50 cursor-pointer'
                  : 'bg-slate-900/50 text-slate-600 border-slate-800 cursor-not-allowed'
              }`}
              title="往低音移動鍵盤音域"
            >
              <span>◀</span>
              <span>往低音</span>
            </button>

            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={handleResetMiddleC}
                className="px-2.5 py-0.5 rounded-lg bg-[#171e42]/90 hover:bg-[#232d5e] text-[#fffbf2] border border-[#e6c27a]/40 font-black transition active:scale-95 whitespace-nowrap"
                title={songBounds.hasSong ? '自動對齊本曲音域' : '回到中央 C (C4)'}
              >
                🎹 中央 C (C4)
              </button>
              <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-slate-950/70 border border-[#e6c27a]/25 font-mono font-bold text-[#e6c27a] text-[10px]">
                {rangeLabel}
              </span>
              {currentTargetNote && (
                <span className="hidden md:inline-flex text-[10px] text-amber-300 font-mono font-bold">
                  {isLeftHandTarget ? '🖐️ 左手' : '✋ 右手'} · {currentTargetNote.noteName}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleShiftRight}
              disabled={!canShiftRight}
              className={`px-2.5 py-0.5 rounded-lg font-black border transition active:scale-95 flex items-center gap-1 ${
                canShiftRight
                  ? 'bg-[#171e42] hover:bg-[#232d5e] text-[#fcd34d] border-[#e6c27a]/50 cursor-pointer'
                  : 'bg-slate-900/50 text-slate-600 border-slate-800 cursor-not-allowed'
              }`}
              title="往高音移動鍵盤音域"
            >
              <span>往高音</span>
              <span>▶</span>
            </button>
          </div>
        )}

        {/* Piano Keybed */}
        <div className="relative w-full h-[155px] sm:h-[170px] md:h-[188px] xl:h-[212px] flex justify-center overflow-visible">
          {/* Felt Red Rail at top of keys (z-20) */}
          <div className="absolute top-0 left-0 right-0 h-3 bg-gradient-to-r from-[#7f1030] via-[#b91c47] to-[#7f1030] rounded-t-xl z-20 shadow-inner flex items-center justify-between px-3 pointer-events-none">
            <span className="text-[9px] text-red-200/90 font-black tracking-widest uppercase">
              Kai Piano Acoustic Concert Piano
            </span>
            <span className="text-[9px] text-amber-200/90 font-mono font-bold">
              {rangeLabel}
            </span>
          </div>

          {/* White Keys Row */}
          <div className="relative flex w-full h-full justify-between items-stretch">
            {whiteKeys.map((key) => {
              const isTarget = currentTargetNote?.midiNote === key.midiNote;
              const isLivePressed = liveActiveMidiNote === key.midiNote;
              const isMiddleC = key.midiNote === 60;
              const colorTheme = PITCH_RAINBOW_COLORS[key.solfege] || {
                bg: 'bg-slate-100',
                text: 'text-slate-800',
                border: 'border-slate-300',
              };

              return (
                <button
                  key={`white-${key.midiNote}`}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleKeyDown(key.midiNote);
                  }}
                  onPointerUp={() => handleKeyUp(key.midiNote)}
                  onPointerLeave={() => handleKeyUp(key.midiNote)}
                  onPointerCancel={() => handleKeyUp(key.midiNote)}
                  className={`relative flex-1 h-full mx-[1.5px] md:mx-[2px] rounded-b-2xl border border-slate-300/90 transition-all duration-75 flex flex-col justify-end items-center pb-2 active:scale-[0.98] ${
                    isLivePressed
                      ? 'bg-gradient-to-b from-emerald-100 to-emerald-300 ring-4 ring-emerald-500 translate-y-1.5 shadow-inner'
                      : isTarget
                      ? isLeftHandTarget
                        ? 'bg-gradient-to-b from-blue-50 via-sky-100 to-blue-200 ring-4 ring-blue-500 ring-offset-2 animate-target-key shadow-2xl'
                        : 'bg-gradient-to-b from-amber-50 via-yellow-100 to-amber-200 ring-4 ring-amber-400 ring-offset-2 animate-target-key shadow-2xl'
                      : 'bg-gradient-to-b from-white via-slate-50 to-slate-100 hover:bg-slate-50 shadow'
                  }`}
                  style={{
                    boxShadow: isLivePressed
                      ? 'inset 0 4px 8px rgba(0,0,0,0.35)'
                      : isTarget
                      ? isLeftHandTarget
                        ? '0 8px 18px rgba(37, 99, 235, 0.45)'
                        : '0 8px 18px rgba(245, 158, 11, 0.5)'
                      : '0 4px 8px rgba(0,0,0,0.18)',
                  }}
                >
                  {/* Middle C marker Badge */}
                  {isMiddleC && !isTarget && (
                    <span
                      className="absolute top-4 flex items-center justify-center w-6 h-6 md:w-7 md:h-7 rounded-full bg-gradient-to-br from-red-500 to-rose-600 text-white text-[10px] md:text-xs font-black shadow-md border-2 border-white pointer-events-none"
                      title="中央 C (Middle C)"
                    >
                      C4
                    </span>
                  )}

                  {/* Overhead Floating Target Finger Beacon */}
                  {isTarget && showFingerNumbers && currentTargetNote && (
                    <div className="absolute -top-14 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center pointer-events-none animate-bounce whitespace-nowrap">
                      <div
                        className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-white shadow-2xl border-2 border-white ring-4 drop-shadow-xl ${
                          isLeftHandTarget
                            ? 'bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 ring-blue-300'
                            : 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 ring-amber-300'
                        }`}
                      >
                        <span className="text-[11px] sm:text-xs font-black">
                          {isLeftHandTarget ? '👈 左手' : '👉 右手'}
                        </span>
                        <span
                          className={`w-6 h-6 rounded-full font-black text-sm flex items-center justify-center shadow-md border border-white ${
                            isLeftHandTarget ? 'bg-amber-400 text-slate-950' : 'bg-white text-orange-600'
                          }`}
                        >
                          {currentTargetNote.fingerNumber}
                        </span>
                        <span className="text-[11px] sm:text-xs font-mono font-black text-amber-200">
                          {currentTargetNote.noteName}
                        </span>
                        <span className="text-[11px] sm:text-xs font-black bg-white/20 px-1.5 py-0.2 rounded-md">
                          {currentTargetNote.solfege}
                        </span>
                      </div>
                      <div
                        className={`w-0 h-0 border-x-[7px] border-x-transparent border-t-[9px] -mt-0.5 filter drop-shadow-md ${
                          isLeftHandTarget ? 'border-t-indigo-700' : 'border-t-orange-500'
                        }`}
                      />
                    </div>
                  )}

                  {/* Precision In-Key Target Circle Beacon */}
                  {isTarget && showFingerNumbers && currentTargetNote && (
                    <div className="absolute bottom-20 sm:bottom-22 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex flex-col items-center">
                      <span
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full text-white text-xs sm:text-sm font-black flex items-center justify-center shadow-lg border-2 border-white ring-3 animate-pulse ${
                          isLeftHandTarget
                            ? 'bg-gradient-to-br from-blue-600 to-indigo-700 ring-blue-300'
                            : 'bg-gradient-to-br from-orange-500 to-amber-600 ring-amber-300'
                        }`}
                      >
                        {currentTargetNote.fingerNumber}
                      </span>
                      <span
                        className={`text-[9px] font-black px-1.5 py-0.2 rounded-full mt-0.5 border shadow-2xs whitespace-nowrap ${
                          isLeftHandTarget
                            ? 'bg-blue-100 text-blue-900 border-blue-300'
                            : 'bg-amber-100 text-amber-900 border-amber-300'
                        }`}
                      >
                        {isLeftHandTarget ? '👈 LH' : '👉 RH'}
                      </span>
                    </div>
                  )}

                  {/* Large Note Labels */}
                  <div className="flex flex-col items-center gap-0.5 pointer-events-none select-none">
                    <span className="text-lg md:text-xl font-black text-slate-800 leading-none tracking-tight">
                      {key.label}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[11px] md:text-xs font-black border leading-none ${colorTheme.bg} ${colorTheme.text} ${colorTheme.border}`}
                    >
                      {key.solfege}
                    </span>
                    <span className="text-[11px] md:text-xs font-black text-slate-600 font-mono leading-none mt-0.5">
                      {key.numbered}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Black Keys Layer */}
          {blackKeys.map((key) => {
            const isTarget = currentTargetNote?.midiNote === key.midiNote;
            const isLivePressed = liveActiveMidiNote === key.midiNote;

            const precedingWhiteKeysCount = whiteKeys.filter((wk) => wk.midiNote < key.midiNote).length;
            const whiteKeyWidthPercent = 100 / whiteKeys.length;
            const leftPercent = (precedingWhiteKeysCount - 0.32) * whiteKeyWidthPercent;
            const keyWidthPercent = whiteKeyWidthPercent * 0.64;

            return (
              <button
                key={`black-${key.midiNote}`}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleKeyDown(key.midiNote);
                }}
                onPointerUp={() => handleKeyUp(key.midiNote)}
                onPointerLeave={() => handleKeyUp(key.midiNote)}
                onPointerCancel={() => handleKeyUp(key.midiNote)}
                style={{
                  left: `${leftPercent}%`,
                  width: `${keyWidthPercent}%`,
                  height: '60%',
                }}
                className={`absolute top-2.5 z-10 rounded-b-2xl transition-all duration-75 flex flex-col justify-end items-center pb-2.5 active:scale-[0.98] ${
                  isLivePressed
                    ? 'bg-gradient-to-b from-emerald-300 to-emerald-500 ring-4 ring-emerald-300 translate-y-1.5'
                    : isTarget
                    ? isLeftHandTarget
                      ? 'bg-gradient-to-b from-blue-500 to-indigo-700 ring-4 ring-blue-300 animate-target-key text-white font-black'
                      : 'bg-gradient-to-b from-amber-400 to-orange-500 ring-4 ring-amber-300 animate-target-key text-slate-950 font-black'
                    : 'bg-gradient-to-b from-slate-800 via-slate-950 to-slate-900 border-x border-b border-black shadow-xl hover:bg-slate-800'
                }`}
              >
                {/* Overhead Floating Target Finger Beacon for Black Key */}
                {isTarget && showFingerNumbers && currentTargetNote && (
                  <div className="absolute -top-16 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center pointer-events-none animate-bounce whitespace-nowrap">
                    <div
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-white shadow-2xl border-2 border-white ring-4 drop-shadow-xl ${
                        isLeftHandTarget
                          ? 'bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 ring-blue-300'
                          : 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 ring-amber-300'
                      }`}
                    >
                      <span className="text-[11px] sm:text-xs font-black">
                        {isLeftHandTarget ? '👈 左手' : '👉 右手'}
                      </span>
                      <span
                        className={`w-6 h-6 rounded-full font-black text-sm flex items-center justify-center shadow-md border border-white ${
                          isLeftHandTarget ? 'bg-amber-400 text-slate-950' : 'bg-white text-orange-600'
                        }`}
                      >
                        {currentTargetNote.fingerNumber}
                      </span>
                      <span className="text-[11px] sm:text-xs font-mono font-black text-amber-200">
                        {currentTargetNote.noteName}
                      </span>
                      <span className="text-[11px] sm:text-xs font-black bg-white/20 px-1.5 py-0.2 rounded-md">
                        {currentTargetNote.solfege}
                      </span>
                    </div>
                    <div
                      className={`w-0 h-0 border-x-[7px] border-x-transparent border-t-[9px] -mt-0.5 filter drop-shadow-md ${
                        isLeftHandTarget ? 'border-t-indigo-700' : 'border-t-orange-500'
                      }`}
                    />
                  </div>
                )}

                {/* In-Key Target Circle Beacon on Black Key */}
                {isTarget && showFingerNumbers && currentTargetNote && (
                  <div className="absolute top-4 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none">
                    <span
                      className={`flex items-center justify-center w-6 h-6 rounded-full text-white text-xs font-black shadow-md border border-white ring-2 ${
                        isLeftHandTarget ? 'bg-blue-600 ring-blue-300' : 'bg-orange-600 ring-amber-300'
                      }`}
                    >
                      {currentTargetNote.fingerNumber}
                    </span>
                  </div>
                )}

                <div className="flex flex-col items-center pointer-events-none select-none">
                  <span
                    className={`text-[11px] md:text-xs font-black leading-tight ${
                      isTarget ? (isLeftHandTarget ? 'text-white' : 'text-slate-950') : 'text-slate-200'
                    }`}
                  >
                    {key.label}
                  </span>
                  <span
                    className={`text-[9px] md:text-[10px] font-bold leading-none ${
                      isTarget ? (isLeftHandTarget ? 'text-blue-100' : 'text-slate-900') : 'text-slate-400'
                    }`}
                  >
                    {key.solfege}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
