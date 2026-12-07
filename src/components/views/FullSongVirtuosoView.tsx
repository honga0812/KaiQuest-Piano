import React, { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { TargetNote, HintToggles, InputMode, PianoNoteEvent, AgeBand } from '../../types/piano';
import { FullPiece, FULL_SONGS_COLLECTION, HANON_TECHNIQUES_COLLECTION } from '../../data/fullSongsAndHanon';
import { micAdapter } from '../../audio/microphoneAdapter';
import { midiAdapter } from '../../audio/midiAdapter';
import { pianoSynth } from '../../audio/pianoSynthesizer';
import { KaiCharacter, CharacterMood } from '../mascot/KaiCharacter';
import { MusicStaff } from '../piano/MusicStaff';
import { NumberedNotation } from '../piano/NumberedNotation';
import { LetterNotation } from '../piano/LetterNotation';
import { DynamicKeyboard } from '../piano/DynamicKeyboard';
import { PitchMonitorBar } from '../piano/PitchMonitorBar';
import { ScaleRecognitionModal } from '../modals/ScaleRecognitionModal';
import { speechGuide } from '../../utils/speechGuide';

interface FullSongVirtuosoViewProps {
  inputMode: InputMode;
  onBackToMap: () => void;
  className?: string;
}

export const FullSongVirtuosoView: React.FC<FullSongVirtuosoViewProps> = ({
  inputMode,
  onBackToMap,
  className = '',
}) => {
  // Category tab: 'song' or 'hanon'
  const [selectedCategory, setSelectedCategory] = useState<'song' | 'hanon'>('song');
  // Age filter: 4 | 5 | 6 | 7 | 'all'
  const [selectedAge, setSelectedAge] = useState<AgeBand | 'all'>('all');
  // Slide-over Piece Picker Drawer
  const [isPieceDrawerOpen, setIsPieceDrawerOpen] = useState(false);

  // Currently available pieces based on category and age filter
  const allCategoryPieces = selectedCategory === 'song' ? FULL_SONGS_COLLECTION : HANON_TECHNIQUES_COLLECTION;
  const filteredPieces =
    selectedAge === 'all'
      ? allCategoryPieces
      : allCategoryPieces.filter((p) => p.targetAge === selectedAge);

  const [currentPiece, setCurrentPiece] = useState<FullPiece>(filteredPieces[0] || allCategoryPieces[0]);

  // Performance state
  const [currentNoteIndex, setCurrentNoteIndex] = useState(0);
  const [isNoteCorrect, setIsNoteCorrect] = useState(false);
  const [isNoteWobbly, setIsNoteWobbly] = useState(false);
  const [comboStreak, setComboStreak] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [totalErrors, setTotalErrors] = useState(0);
  const [characterMood, setCharacterMood] = useState<CharacterMood>('listening');
  const [mascotText, setMascotText] = useState('準備好了嗎？從頭到尾流暢彈奏！');
  const [mascotEn, setMascotEn] = useState('Play fluently from start to finish!');

  // Metronome & Tempo
  const [bpm, setBpm] = useState(currentPiece.bpm);
  const [isMetronomeActive, setIsMetronomeActive] = useState(false);

  // Live pitch monitor state
  const [detectedNoteName, setDetectedNoteName] = useState('');
  const [liveCents, setLiveCents] = useState(0);
  const [liveFreq, setLiveFreq] = useState(0);
  const [liveRms, setLiveRms] = useState(0);
  const [liveActiveMidi, setLiveActiveMidi] = useState<number | undefined>(undefined);
  const [isAboveThreshold, setIsAboveThreshold] = useState(false);
  const [noiseThreshold, setNoiseThreshold] = useState(micAdapter.getNoiseGateThreshold());
  const [lastHitTimestamp, setLastHitTimestamp] = useState<number>(0);
  const isAdvancingRef = useRef(false);
  const lastHandledOnsetIdRef = useRef<number | null>(null);
  const lastSuccessTimeRef = useRef<number>(0);
  const lastSuccessMidiRef = useRef<number | null>(null);
  const lastMissTimeRef = useRef<number>(0);

  // Mic state & diagnostic modal
  const [isMicRunning, setIsMicRunning] = useState(micAdapter.getIsRunning());
  const [micError, setMicError] = useState<string | null>(null);
  const [showScaleModal, setShowScaleModal] = useState(false);

  // Completion modal
  const [showCompletionModal, setShowCompletionModal] = useState(false);

  // 4 Hint toggles
  const [hints, setHints] = useState<HintToggles>({
    staff: true,
    numbered: true,
    letter: false,
    keyboard: true,
  });

  // Close drawer on Escape
  useEffect(() => {
    if (!isPieceDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPieceDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPieceDrawerOpen]);

  // Switch piece
  const handleSelectPiece = (piece: FullPiece) => {
    setCurrentPiece(piece);
    setBpm(piece.bpm);
    setCurrentNoteIndex(0);
    setComboStreak(0);
    setMaxCombo(0);
    setTotalErrors(0);
    setShowCompletionModal(false);
    setCharacterMood('listening');
    setMascotText(`準備彈奏《${piece.title}》！`);
    setMascotEn(piece.titleEn);
    setIsPieceDrawerOpen(false);
  };

  // Reset current piece
  const handleRestartPiece = () => {
    setCurrentNoteIndex(0);
    setComboStreak(0);
    setMaxCombo(0);
    setTotalErrors(0);
    setShowCompletionModal(false);
    setCharacterMood('listening');
    setMascotText('重新開始，放鬆手指享受旋律！');
    setMascotEn('Restart! Relax your hands and enjoy!');
  };

  // Metronome loop
  useEffect(() => {
    if (!isMetronomeActive) return;
    const intervalMs = (60 / bpm) * 1000;
    let beat = 0;
    const interval = setInterval(() => {
      pianoSynth.playMetronomeTick(beat % currentPiece.timeSignature[0] === 0);
      beat++;
    }, intervalMs);
    return () => clearInterval(interval);
  }, [isMetronomeActive, bpm, currentPiece.timeSignature]);

  // Mic status subscription
  useEffect(() => {
    setIsMicRunning(micAdapter.getIsRunning());
    setNoiseThreshold(micAdapter.getNoiseGateThreshold());
    const unsub = micAdapter.subscribeStatus((st) => {
      setIsMicRunning(st.isListening);
      if (st.error) setMicError(st.error);
    });
    return unsub;
  }, []);

  const handleActivateMic = async () => {
    try {
      setMicError(null);
      await micAdapter.start();
      setIsMicRunning(true);
    } catch (err) {
      setMicError((err as Error).message || '啟動麥克風失敗');
    }
  };

  const notes = currentPiece.notes;
  const currentTargetNote: TargetNote | undefined = notes[currentNoteIndex];

  // Note hit success handler (instant = true for MIDI so rapid passages never drop notes!)
  const handleNoteSuccess = useCallback(
    (instant = false) => {
      setIsNoteCorrect(true);
      setIsNoteWobbly(false);
      setCharacterMood('excited');

      setLastHitTimestamp(Date.now());
      setComboStreak((prev) => {
        const next = prev + 1;
        setMaxCombo((m) => Math.max(m, next));
        return next;
      });

      pianoSynth.playCorrectHitSound();

      if ((currentNoteIndex + 1) % 3 === 0) {
        confetti({
          particleCount: 16,
          spread: 40,
          origin: { y: 0.6 },
          colors: ['#FBBF24', '#34D399', '#60A5FA', '#F43F5E'],
          disableForReducedMotion: true,
        });
      }

      const nextIndex = currentNoteIndex + 1;

      const finishAdvance = () => {
        setIsNoteCorrect(false);
        isAdvancingRef.current = false;
        if (nextIndex < notes.length) {
          setCurrentNoteIndex(nextIndex);
          setCharacterMood('listening');
          if (selectedCategory === 'hanon') {
            setMascotText('手指跑動真漂亮！繼續流暢連奏！');
            setMascotEn('Great finger flow! Keep going!');
          } else {
            setMascotText('彈得好！繼續下一個音！');
            setMascotEn('Nice! Next note!');
          }
        } else {
          setShowCompletionModal(true);
          pianoSynth.playFanfare();
          confetti({
            particleCount: 100,
            spread: 80,
            origin: { y: 0.5 },
          });

          const virtuosoPraises = [
            `你成功了！完整彈奏完《${currentPiece.title}》，你是最棒的鋼琴大師！繼續加油！`,
            `你是最棒的！全曲零中斷流暢演奏，表現太震撼了！繼續加油！`,
            `繼續加油！你成功征服了《${currentPiece.title}》，節奏與指法太穩健了！`,
            `太厲害了！音符像行雲流水一樣動聽，你成功了，你是最棒的！`,
            `你做到了！這是一場大師級的完整演出，大家都為你鼓掌，繼續加油！`,
          ];
          const randomPraise = virtuosoPraises[Math.floor(Math.random() * virtuosoPraises.length)];
          speechGuide.speak(randomPraise, { emotion: 'excited' });
        }
      };

      if (instant) {
        // 0ms advance for MIDI so fast passages never drop notes
        isAdvancingRef.current = false;
        finishAdvance();
      } else {
        isAdvancingRef.current = true;
        setTimeout(finishAdvance, 220);
      }
    },
    [currentNoteIndex, notes.length, selectedCategory, currentPiece.title]
  );

  // Note miss handler
  const handleNoteMiss = useCallback(
    (playedNoteName: string) => {
      setComboStreak(0);
      setTotalErrors((prev) => prev + 1);
      setCharacterMood('encouraging');
      setMascotText(`剛才聽到了 ${playedNoteName}，目標是 ${currentTargetNote?.noteName} 喔！`);
      setMascotEn(`Target is ${currentTargetNote?.noteName}`);
    },
    [currentTargetNote]
  );

  // Subscribe to live audio or MIDI inputs
  useEffect(() => {
    let unsubNote: (() => void) | undefined;
    let unsubPitch: (() => void) | undefined;

    const handleIncomingNote = (event: PianoNoteEvent) => {
      setLiveActiveMidi(event.midiNote);
      setDetectedNoteName(event.noteName);
      setLiveFreq(event.frequencyHz || 0);
      setLiveCents(event.centsOff || 0);

      const isMidi = event.source === 'midi';

      // If currently advancing (microphone settling), ignore trailing acoustic waves
      if (!isMidi && isAdvancingRef.current) return;

      // Prevent duplicate processing of the exact same physical strike
      if (event.onsetId !== undefined && event.onsetId === lastHandledOnsetIdRef.current) {
        return;
      }

      const now = Date.now();

      // Acoustic Resonance & Double-Hit Safeguard:
      // ONLY apply the 380ms / 220ms reverb cooldown for microphone!
      // For MIDI, cooldown is 0ms so fast passages never drop notes.
      if (event.source === 'microphone') {
        const isSameAsLastSuccess =
          lastSuccessMidiRef.current !== null &&
          (event.midiNote === lastSuccessMidiRef.current ||
            event.midiNote % 12 === lastSuccessMidiRef.current % 12);
        const minCooldown = isSameAsLastSuccess ? 380 : 220;

        if (now - lastSuccessTimeRef.current < minCooldown) {
          return;
        }
      }

      if (!currentTargetNote) return;

      const isOctaveEquivalent =
        currentTargetNote.allowOctaveShift &&
        event.midiNote % 12 === currentTargetNote.midiNote % 12;
      const isTargetMatch =
        event.midiNote === currentTargetNote.midiNote || isOctaveEquivalent;

      if (isTargetMatch) {
        if (event.onsetId !== undefined) {
          lastHandledOnsetIdRef.current = event.onsetId;
        }
        lastSuccessTimeRef.current = now;
        lastSuccessMidiRef.current = currentTargetNote.midiNote;
        handleNoteSuccess(isMidi);
      } else {
        if (event.source === 'microphone') {
          if (event.midiNote < 48 || event.midiNote > 88) return;
          if ((event.confidence ?? 1) < 0.55) return;
          if (now - lastMissTimeRef.current < 650) return;
        }
        lastMissTimeRef.current = now;
        handleNoteMiss(event.noteName);
      }

      setTimeout(() => {
        setLiveActiveMidi(undefined);
      }, 200);
    };

    if (inputMode === 'microphone') {
      unsubNote = micAdapter.subscribe(handleIncomingNote);
      unsubPitch = micAdapter.subscribePitchMonitor?.((data) => {
        setLiveRms(data.rms);
        setIsAboveThreshold(!!data.isAboveThreshold);
        if (data.threshold !== undefined) {
          setNoiseThreshold(data.threshold);
        }
        if (data.frequency > 0) {
          setDetectedNoteName(data.noteName);
          setLiveFreq(data.frequency);
          setLiveCents(data.cents);
          if (Math.abs(data.cents) > 25 && Math.abs(data.cents) <= 48) {
            setIsNoteWobbly(true);
          } else {
            setIsNoteWobbly(false);
          }
        }
      });
    } else if (inputMode === 'midi') {
      unsubNote = midiAdapter.subscribe(handleIncomingNote);
    }

    return () => {
      unsubNote?.();
      unsubPitch?.();
    };
  }, [inputMode, currentTargetNote, currentNoteIndex, handleNoteSuccess, handleNoteMiss]);

  // Sliding window for long sheet music so notes don't get squished (window size 8 notes)
  const windowSize = 8;
  const windowStartIndex = Math.max(
    0,
    Math.min(notes.length - windowSize, Math.floor(currentNoteIndex / windowSize) * windowSize)
  );
  const visibleNotes = notes.slice(windowStartIndex, windowStartIndex + windowSize);
  const relativeIndex = currentNoteIndex - windowStartIndex;

  const currentMeasureNumber = (currentTargetNote?.measureIndex ?? 0) + 1;
  const progressPercent = Math.round((currentNoteIndex / Math.max(1, notes.length)) * 100);

  return (
    <div
      className={`w-full min-h-[calc(100vh-44px)] md:h-screen flex flex-col select-none overflow-y-auto md:overflow-hidden pb-20 md:pb-2 ${className}`}
    >
      {/* Option B: Sleek 48px Royal Theatre Top Control Bar */}
      <header className="min-h-[48px] shrink-0 px-3 md:px-5 py-1.5 bg-[#0e132b]/95 border-b border-[#e6c27a]/35 backdrop-blur-md flex flex-wrap items-center justify-between gap-2 z-20">
        {/* Left: Back + Category Toggle + Piece Picker Trigger */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToMap}
            className="px-2.5 py-1.5 rounded-xl bg-[#171e42] hover:bg-[#1f2854] text-[#e6c27a] text-xs font-black border border-[#e6c27a]/40 transition active:scale-95 shrink-0"
            title="返回課程地圖"
          >
            ←
          </button>

          {/* Compact Song / Hanon Toggle */}
          <div className="flex items-center bg-[#171e42] p-0.5 rounded-xl border border-[#e6c27a]/30 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('song');
                const pieces =
                  selectedAge === 'all'
                    ? FULL_SONGS_COLLECTION
                    : FULL_SONGS_COLLECTION.filter((p) => p.targetAge === selectedAge);
                handleSelectPiece(pieces[0] || FULL_SONGS_COLLECTION[0]);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-black transition ${
                selectedCategory === 'song'
                  ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] shadow-xs'
                  : 'text-[#fffbf2]/75 hover:text-white'
              }`}
            >
              🎵 名曲
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('hanon');
                const pieces =
                  selectedAge === 'all'
                    ? HANON_TECHNIQUES_COLLECTION
                    : HANON_TECHNIQUES_COLLECTION.filter((p) => p.targetAge === selectedAge);
                handleSelectPiece(pieces[0] || HANON_TECHNIQUES_COLLECTION[0]);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-black transition ${
                selectedCategory === 'hanon'
                  ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] shadow-xs'
                  : 'text-[#fffbf2]/75 hover:text-white'
              }`}
            >
              🎹 哈農
            </button>
          </div>

          {/* Slide-Over Piece Picker Button */}
          <button
            type="button"
            onClick={() => setIsPieceDrawerOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] font-black text-xs sm:text-sm border border-[#fde68a] shadow-sm hover:brightness-105 transition active:scale-95 truncate max-w-[200px] sm:max-w-[290px]"
          >
            <span className="truncate">切換曲目：{currentPiece.title.replace(/[《》]/g, '')}</span>
            <span className="shrink-0 text-[11px]">▾</span>
          </button>
        </div>

        {/* Right: BPM, Metronome, Restart, Calibration, Progress/Combo */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Metronome */}
          <button
            type="button"
            onClick={() => setIsMetronomeActive(!isMetronomeActive)}
            className={`px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-black border transition active:scale-95 ${
              isMetronomeActive
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-[#171e42] text-[#fffbf2]/80 border-[#e6c27a]/30 hover:text-white'
            }`}
            title="切換節拍器"
          >
            ⏱️ {isMetronomeActive ? '開' : '關'}
          </button>

          {/* Compact BPM Control */}
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#171e42] border border-[#e6c27a]/30 text-xs">
            <span className="text-[#e6c27a] font-mono font-bold text-[11px]">BPM</span>
            <input
              type="range"
              min="50"
              max="130"
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="w-16 accent-amber-400 cursor-pointer"
            />
            <span className="font-mono font-black text-[#fffbf2] w-7 text-right">{bpm}</span>
          </div>

          <button
            type="button"
            onClick={handleRestartPiece}
            className="px-2.5 py-1 rounded-xl bg-[#171e42] hover:bg-[#1f2854] text-[#e6c27a] text-[11px] sm:text-xs font-black border border-[#e6c27a]/35 transition active:scale-95"
            title="重頭彈奏"
          >
            🔄
          </button>

          <button
            type="button"
            onClick={() => setShowScaleModal(true)}
            className="hidden sm:inline-flex px-2.5 py-1 rounded-xl bg-[#171e42] hover:bg-[#1f2854] text-sky-300 text-xs font-black border border-sky-400/35 transition active:scale-95"
            title="音階聽辨調校"
          >
            🎵 調校
          </button>

          {/* Progress & Combo */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#171e42] border border-[#e6c27a]/30 text-[11px] sm:text-xs font-mono font-black text-[#fffbf2]">
            <span>
              {currentNoteIndex}/{notes.length}
            </span>
            {comboStreak > 0 && (
              <span className="text-amber-300">· 🔥{comboStreak}</span>
            )}
          </div>
        </div>
      </header>

      {/* Main Performance Stage (1-Screen Fit on iPad) */}
      <main className="flex-1 min-h-0 w-full max-w-6xl mx-auto px-2.5 sm:px-4 md:px-5 py-2 md:py-2.5 flex flex-col justify-between gap-2">
        {/* Compact Status & Hint Toggles Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 ivory-card rounded-2xl px-3 py-1.5 text-xs shadow-xs shrink-0">
          {/* Compact Kai Speech & Piece Meta */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="hidden sm:block scale-75 -my-4 -mx-2 shrink-0">
              <KaiCharacter
                mood={characterMood}
                comboStreak={comboStreak}
                lastHitTimestamp={lastHitTimestamp}
                speechText=""
                speechEn=""
                size="sm"
                portrait="repertoire"
              />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-black text-amber-950 truncate">{mascotText}</span>
              <span className="hidden xl:inline text-[11px] font-mono text-slate-500">
                第 {currentMeasureNumber} 小節 · {progressPercent}%
              </span>
            </div>
          </div>

          {/* Right: Mic Activate (if needed) + 4 Hint Toggles */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {inputMode === 'microphone' && !isMicRunning && (
              <button
                type="button"
                onClick={handleActivateMic}
                className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black text-[11px] shadow-sm animate-pulse active:scale-95"
                title={micError || '開啟麥克風聽琴'}
              >
                🎙️ 開啟聽琴
              </button>
            )}

            {inputMode === 'midi' && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-purple-100 text-purple-900 border border-purple-300 font-black text-[11px]">
                🎹 MIDI 0ms
              </span>
            )}

            <div className="flex items-center gap-1">
              {(
                [
                  { key: 'staff', label: '五線譜' },
                  { key: 'numbered', label: '簡譜' },
                  { key: 'letter', label: '音名' },
                  { key: 'keyboard', label: '琴鍵' },
                ] as const
              ).map((h) => (
                <button
                  key={h.key}
                  type="button"
                  onClick={() => setHints({ ...hints, [h.key]: !hints[h.key] })}
                  className={`px-2 py-1 rounded-lg text-[11px] font-black transition ${
                    hints[h.key]
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Enlarged Sheet Music Card */}
        <div className="flex-1 min-h-0 ivory-card rounded-3xl px-3 sm:px-4 py-2 flex flex-col justify-center gap-1.5 shadow-md overflow-y-auto scrollbar-thin">
          {hints.staff && (
            <div className="shrink-0">
              <MusicStaff
                notes={visibleNotes}
                currentIndex={relativeIndex}
                isNoteCorrect={isNoteCorrect}
                isNoteWobbly={isNoteWobbly}
                timeSignature={currentPiece.timeSignature || [4, 4]}
              />
            </div>
          )}

          {hints.numbered && (
            <NumberedNotation
              notes={visibleNotes}
              currentIndex={relativeIndex}
              className="shrink-0 !py-2"
            />
          )}

          {hints.letter && (
            <LetterNotation
              notes={visibleNotes}
              currentIndex={relativeIndex}
              className="shrink-0 !py-1.5"
            />
          )}
        </div>

        {/* Compact Pitch Monitor */}
        <div className="shrink-0">
          <PitchMonitorBar
            currentDetectedNoteName={detectedNoteName}
            centsOff={liveCents}
            frequencyHz={liveFreq}
            rmsLevel={liveRms}
            isStable={!isNoteWobbly && isNoteCorrect}
            targetNoteName={currentTargetNote?.noteName}
            isListening={inputMode === 'microphone' ? isMicRunning : true}
            onActivateMic={inputMode === 'microphone' ? handleActivateMic : undefined}
            noiseThreshold={noiseThreshold}
            isAboveThreshold={isAboveThreshold}
          />
        </div>

        {/* Enlarged Bottom Piano Keyboard */}
        {hints.keyboard && (
          <div className="shrink-0">
            <DynamicKeyboard
              currentTargetNote={currentTargetNote}
              liveActiveMidiNote={liveActiveMidi}
              showFingerNumbers={true}
              notes={currentPiece.notes}
              minMidi={Math.min(...currentPiece.notes.map((n) => n.midiNote))}
              maxMidi={Math.max(...currentPiece.notes.map((n) => n.midiNote))}
              targetMidiNotes={currentPiece.notes.map((n) => n.midiNote)}
              expectedMidi={currentTargetNote?.midiNote}
              showRangeControls={true}
              onKeyPress={(midiNote) => {
                setLiveActiveMidi(midiNote);
                if (currentTargetNote && midiNote === currentTargetNote.midiNote) {
                  handleNoteSuccess(true);
                } else {
                  handleNoteMiss(`音符 ${midiNote}`);
                }
                setTimeout(() => setLiveActiveMidi(undefined), 200);
              }}
            />
          </div>
        )}
      </main>

      {/* ================================================================= */}
      {/* Slide-Over Piece Picker Drawer (iPad/Desktop) + Bottom Sheet (Mobile) */}
      {/* ================================================================= */}
      {isPieceDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-stretch justify-start bg-slate-950/65 backdrop-blur-xs animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="選擇演奏曲目"
          onClick={() => setIsPieceDrawerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full md:w-[340px] max-h-[76vh] md:max-h-none md:h-full bg-gradient-to-b from-[#171e42] via-[#111736] to-[#0e132b] border-t-2 md:border-t-0 md:border-r-2 border-[#e6c27a]/60 rounded-t-3xl md:rounded-none shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Mobile drag handle */}
            <div className="md:hidden flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1.5 rounded-full bg-[#e6c27a]/40" />
            </div>

            {/* Drawer Header */}
            <div className="px-4 py-3 border-b border-[#e6c27a]/30 flex items-center justify-between shrink-0">
              <div className="text-left">
                <div className="text-sm font-black text-[#fcd34d]">
                  🎼 演奏殿堂曲庫 ({filteredPieces.length} 首)
                </div>
                <div className="text-[11px] font-bold text-[#fffbf2]/70">
                  點選曲目立即載入譜面與鍵盤
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPieceDrawerOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-[#fffbf2] flex items-center justify-center font-black text-sm transition"
              >
                ✕
              </button>
            </div>

            {/* Category & Age Filters inside Drawer */}
            <div className="p-3 border-b border-[#e6c27a]/20 flex flex-col gap-2 shrink-0">
              <div className="grid grid-cols-2 gap-1.5 bg-[#0e132b]/80 p-1 rounded-xl border border-[#e6c27a]/25">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('song')}
                  className={`py-1.5 rounded-lg text-xs font-black transition ${
                    selectedCategory === 'song'
                      ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b]'
                      : 'text-[#fffbf2]/80 hover:text-white'
                  }`}
                >
                  🎵 全曲名曲 ({FULL_SONGS_COLLECTION.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('hanon')}
                  className={`py-1.5 rounded-lg text-xs font-black transition ${
                    selectedCategory === 'hanon'
                      ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b]'
                      : 'text-[#fffbf2]/80 hover:text-white'
                  }`}
                >
                  🎹 哈農跑動 ({HANON_TECHNIQUES_COLLECTION.length})
                </button>
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                {(['all', 4, 5, 6, 7] as const).map((ag) => (
                  <button
                    key={ag}
                    type="button"
                    onClick={() => setSelectedAge(ag)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition ${
                      selectedAge === ag
                        ? 'bg-[#fcd34d] text-[#0e132b]'
                        : 'bg-[#0e132b]/70 text-[#fffbf2]/80 border border-[#e6c27a]/25 hover:text-white'
                    }`}
                  >
                    {ag === 'all' ? '🌈 全部' : `${ag} 歲`}
                  </button>
                ))}
              </div>
            </div>

            {/* Pieces List */}
            <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2 scrollbar-thin">
              {filteredPieces.map((piece) => {
                const isSelected = currentPiece.id === piece.id;
                return (
                  <button
                    key={piece.id}
                    type="button"
                    onClick={() => handleSelectPiece(piece)}
                    className={`w-full p-3 rounded-2xl border-2 text-left transition active:scale-[0.98] ${
                      isSelected
                        ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] border-[#fde68a] text-[#0e132b] shadow-md'
                        : 'bg-[#171e42]/80 hover:bg-[#1f2854] border-[#e6c27a]/25 text-[#fffbf2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black truncate">
                        {piece.title.replace(/[《》]/g, '')}
                      </span>
                      <span
                        className={`text-[11px] font-mono font-black shrink-0 ${
                          isSelected ? 'text-[#0e132b]' : 'text-amber-300'
                        }`}
                      >
                        {'★'.repeat(piece.difficulty)}
                      </span>
                    </div>
                    <div
                      className={`text-[11px] font-bold mt-0.5 flex items-center justify-between ${
                        isSelected ? 'text-[#0e132b]/80' : 'text-[#fffbf2]/65'
                      }`}
                    >
                      <span className="truncate">
                        {piece.targetAge}歲 · {piece.composerOrOrigin}
                      </span>
                      <span className="font-mono shrink-0">
                        {piece.bpm} BPM · {piece.notes.length}音
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Full Piece Completion Celebration Modal */}
      {showCompletionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white border-4 border-amber-400 rounded-3xl p-6 md:p-8 max-w-md w-full text-center flex flex-col items-center gap-4 shadow-2xl text-slate-900">
            <span className="text-6xl animate-bounce">🏆</span>
            <div>
              <span className="px-4 py-1.5 rounded-full text-xs font-black bg-amber-100 text-amber-900 border-2 border-[#e6c27a]">
                {selectedCategory === 'song' ? '全曲演奏大師！' : '哈農手指流暢大師！'}
              </span>
              <h2 className="text-2xl md:text-3xl font-black text-slate-900 mt-3">
                恭喜完整彈奏《{currentPiece.title}》！
              </h2>
              <p className="text-sm text-slate-700 font-bold mt-2 leading-relaxed">
                從頭到尾零中斷彈奏，你的手指力量與敏捷度大幅提升！
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 w-full pt-2">
              <div className="bg-amber-50 p-3 rounded-2xl border-2 border-amber-200 flex flex-col items-center shadow-xs">
                <span className="text-xs text-slate-600 font-bold">完成音符</span>
                <span className="text-lg font-black text-emerald-600 font-mono">{notes.length}</span>
              </div>
              <div className="bg-amber-50 p-3 rounded-2xl border-2 border-amber-200 flex flex-col items-center shadow-xs">
                <span className="text-xs text-slate-600 font-bold">最高連擊</span>
                <span className="text-lg font-black text-amber-600 font-mono">{maxCombo} 🔥</span>
              </div>
              <div className="bg-amber-50 p-3 rounded-2xl border-2 border-amber-200 flex flex-col items-center shadow-xs">
                <span className="text-xs text-slate-600 font-bold">失誤次數</span>
                <span className="text-lg font-black text-blue-600 font-mono">{totalErrors}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full pt-3">
              <button
                type="button"
                onClick={() => {
                  speechGuide.stop();
                  handleRestartPiece();
                }}
                className="flex-1 py-3 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-black text-sm transition border-2 border-[#e6c27a] shadow-sm active:scale-95"
              >
                🔄 再彈一次
              </button>
              <button
                type="button"
                onClick={() => {
                  speechGuide.stop();
                  setShowCompletionModal(false);
                  const currentIndex = filteredPieces.findIndex((p) => p.id === currentPiece.id);
                  const nextPiece = filteredPieces[(currentIndex + 1) % filteredPieces.length];
                  if (nextPiece) {
                    handleSelectPiece(nextPiece);
                  }
                }}
                className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-sm transition shadow-lg active:scale-95"
              >
                下一首曲目 →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scale Recognition Diagnostic Modal */}
      <ScaleRecognitionModal isOpen={showScaleModal} onClose={() => setShowScaleModal(false)} />
    </div>
  );
};
