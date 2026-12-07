import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import confetti from 'canvas-confetti';
import { Lesson, Challenge, TargetNote, HintToggles, InputMode, PianoNoteEvent, CharacterFriend } from '../../types/piano';
import { micAdapter } from '../../audio/microphoneAdapter';
import { midiAdapter } from '../../audio/midiAdapter';
import { pianoSynth } from '../../audio/pianoSynthesizer';
import { KaiCharacter, CharacterMood } from '../mascot/KaiCharacter';
import { EliLionSvg, KabutoBeetleSvg, PicoDolphinSvg, RexDinoSvg } from '../mascot/AnimalFriends';
import { MusicStaff } from '../piano/MusicStaff';
import { NumberedNotation } from '../piano/NumberedNotation';
import { LetterNotation } from '../piano/LetterNotation';
import { DynamicKeyboard } from '../piano/DynamicKeyboard';
import { ScaleRecognitionModal } from '../modals/ScaleRecognitionModal';
import { ThematicCelebrationModal } from '../celebration/ThematicCelebrationModal';
import { getStandardizedLessonStages, STAGE_METAS } from '../../utils/curriculumStagesHelper';
import { speechGuide } from '../../utils/speechGuide';

interface LessonInteractiveViewProps {
  lesson: Lesson;
  inputMode: InputMode;
  onBackToMap: () => void;
  onCompleteLesson: (stars: number, score: number, bpm: number, badgeId?: string) => void;
  className?: string;
}

export const LessonInteractiveView: React.FC<LessonInteractiveViewProps> = ({
  lesson,
  inputMode,
  onBackToMap,
  onCompleteLesson,
  className = '',
}) => {
  // Standardized 4-Stage Pedagogical Progression for every lesson:
  // Stage 1: 技巧初探 -> Stage 2: 歌曲主歌 -> Stage 3: 歌曲副歌 -> Stage 4: 全曲大挑戰
  const allChallenges = useMemo(() => getStandardizedLessonStages(lesson), [lesson]);

  const [activeChallengeIndex, setActiveChallengeIndex] = useState(0);
  const currentChallenge: Challenge = allChallenges[activeChallengeIndex] || allChallenges[0];

  // Note progress state
  const [currentNoteIndex, setCurrentNoteIndex] = useState(0);
  const [comboStreak, setComboStreak] = useState(0);
  const [consecutiveErrors, setConsecutiveErrors] = useState(0);

  // Accuracy calculation state
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [successfulHits, setSuccessfulHits] = useState(0);

  // Traveling Companion Mentor state (🦁 Eli, 🪲 Kabuto, 🐬 Pico, 🦖 Rex)
  const [activeMentor, setActiveMentor] = useState<CharacterFriend>(() => {
    if (currentChallenge.character === 'eli_lion') return 'eli_lion';
    if (currentChallenge.character === 'kabuto_beetle' || currentChallenge.character === 'sanjuro') return 'kabuto_beetle';
    if (currentChallenge.character === 'pico_dolphin' || currentChallenge.character === 'gaga_duck') return 'pico_dolphin';
    if (currentChallenge.character === 'rex_dino') return 'rex_dino';
    return 'eli_lion';
  });

  // Metronome and Tempo state
  const [bpm, setBpm] = useState(currentChallenge.bpm || 80);
  const [isMetronomeActive, setIsMetronomeActive] = useState(false);
  const [isPlayingDemo, setIsPlayingDemo] = useState(false);

  // Feedback states
  const [characterMood, setCharacterMood] = useState<CharacterMood>('listening');
  const [mascotText, setMascotText] = useState(currentChallenge.characterPrompt);
  const [mascotEn, setMascotEn] = useState(currentChallenge.characterPromptEn);
  const [isNoteCorrect, setIsNoteCorrect] = useState(false);
  const [isNoteWobbly, setIsNoteWobbly] = useState(false);

  // Real-time Pitch Monitor state
  const [detectedNoteName, setDetectedNoteName] = useState('');
  const [liveCents, setLiveCents] = useState(0);
  const [liveFreq, setLiveFreq] = useState(0);
  const [liveRms, setLiveRms] = useState(0);
  const [liveActiveMidi, setLiveActiveMidi] = useState<number | undefined>(undefined);
  const [lastHitTimestamp, setLastHitTimestamp] = useState<number>(0);
  const isAdvancingRef = useRef(false);
  const lastHandledOnsetIdRef = useRef<number | null>(null);
  const lastSuccessTimeRef = useRef<number>(0);
  const lastSuccessMidiRef = useRef<number | null>(null);

  // Real-time Rhythm Accuracy & Cartoon Note Mascot state
  const [rhythmAccuracy, setRhythmAccuracy] = useState<number>(92);
  const [isRhythmStable, setIsRhythmStable] = useState<boolean>(true);
  const [noteSwayDirection, setNoteSwayDirection] = useState<'left' | 'right'>('left');
  const lastHitTimeRef = useRef<number>(0);
  const isChallengeClearedRef = useRef<boolean>(false);
  const hasCelebratedRef = useRef<boolean>(false);

  // Mic state & scale tester modal
  const [isMicRunning, setIsMicRunning] = useState(micAdapter.getIsRunning());
  const [micError, setMicError] = useState<string | null>(null);
  const [showScaleModal, setShowScaleModal] = useState(false);

  // Challenge Complete modal
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [starsAwarded, setStarsAwarded] = useState(3);
  const [showLessonTools, setShowLessonTools] = useState(false);

  // 4 Hint toggles (default: clean layout with Staff + Keyboard)
  const [hints, setHints] = useState<HintToggles>({
    staff: true,
    numbered: false,
    letter: false,
    keyboard: true,
  });

  const metronomeTimerRef = useRef<number | null>(null);
  const beatCountRef = useRef(0);
  const lastMissTimeRef = useRef(0);

  const notes = currentChallenge.notes;
  const currentTargetNote: TargetNote | undefined = notes[currentNoteIndex];

  // Calculate real-time accuracy percentage
  const accuracyRate = totalAttempts > 0 ? Math.round((successfulHits / totalAttempts) * 100) : 100;

  // Instantly cut off any ongoing AI voice tour from map or preview modals
  useEffect(() => {
    speechGuide.stop();
    return () => {
      speechGuide.stop();
    };
  }, []);

  // Listen for microphone status changes & auto-ensure mic running in mic mode
  useEffect(() => {
    setIsMicRunning(micAdapter.getIsRunning());
    const unsub = micAdapter.subscribeStatus((st) => {
      setIsMicRunning(st.isListening);
      if (st.error) setMicError(st.error);
    });

    if (inputMode === 'microphone') {
      micAdapter.ensureRunning().catch(() => {});
    }

    return unsub;
  }, [inputMode]);

  const handleActivateMic = async () => {
    try {
      setMicError(null);
      await micAdapter.start();
      setIsMicRunning(true);
    } catch (err) {
      setMicError((err as Error).message || '啟動麥克風失敗，請檢查瀏覽器權限');
    }
  };

  // Switch challenge when index changes
  const switchChallenge = (idx: number) => {
    setActiveChallengeIndex(idx);
    const newChallenge = allChallenges[idx];
    setBpm(newChallenge.bpm);
    setCurrentNoteIndex(0);
    setComboStreak(0);
    setConsecutiveErrors(0);
    setTotalAttempts(0);
    setSuccessfulHits(0);
    setCharacterMood('listening');
    setMascotText(newChallenge.characterPrompt);
    setMascotEn(newChallenge.characterPromptEn);
    setShowCompletionModal(false);
    setRhythmAccuracy(92);
    setIsRhythmStable(true);
    lastHitTimeRef.current = 0;
    isChallengeClearedRef.current = false;
    hasCelebratedRef.current = false;
    isAdvancingRef.current = false;

    if (newChallenge.character === 'eli_lion') setActiveMentor('eli_lion');
    else if (newChallenge.character === 'kabuto_beetle' || newChallenge.character === 'sanjuro') setActiveMentor('kabuto_beetle');
    else if (newChallenge.character === 'pico_dolphin' || newChallenge.character === 'gaga_duck') setActiveMentor('pico_dolphin');
    else if (newChallenge.character === 'rex_dino') setActiveMentor('rex_dino');
  };

  // Metronome tick loop
  useEffect(() => {
    if (!isMetronomeActive) {
      if (metronomeTimerRef.current) clearInterval(metronomeTimerRef.current);
      return;
    }
    const intervalMs = (60 / bpm) * 1000;
    metronomeTimerRef.current = window.setInterval(() => {
      beatCountRef.current = (beatCountRef.current + 1) % 4;
      pianoSynth.playMetronomeTick(beatCountRef.current === 0);
      setNoteSwayDirection((prev) => (prev === 'left' ? 'right' : 'left'));
    }, intervalMs);

    return () => {
      if (metronomeTimerRef.current) clearInterval(metronomeTimerRef.current);
    };
  }, [isMetronomeActive, bpm]);

  // Subscribe to live audio or MIDI inputs
  useEffect(() => {
    let unsubNote: (() => void) | undefined;
    let unsubPitch: (() => void) | undefined;

    const handleIncomingNote = (event: PianoNoteEvent) => {
      setLiveActiveMidi(event.midiNote);
      setDetectedNoteName(event.noteName);
      setLiveFreq(event.frequencyHz || 0);
      setLiveCents(event.centsOff || 0);

      if (isAdvancingRef.current || isChallengeClearedRef.current) return;

      const now = Date.now();
      if (event.onsetId && event.onsetId === lastHandledOnsetIdRef.current) return;

      if (
        now - lastSuccessTimeRef.current < 260 &&
        lastSuccessMidiRef.current === event.midiNote
      ) {
        return;
      }

      if (event.onsetId) {
        lastHandledOnsetIdRef.current = event.onsetId;
      }

      if (!currentTargetNote) return;

      const isMatch =
        event.midiNote === currentTargetNote.midiNote ||
        (currentTargetNote.allowOctaveShift &&
          (event.midiNote === currentTargetNote.midiNote + 12 ||
            event.midiNote === currentTargetNote.midiNote - 12));

      if (isMatch) {
        lastSuccessTimeRef.current = now;
        lastSuccessMidiRef.current = event.midiNote;
        handleNoteSuccess();
      } else {
        // Microphone Noise Safeguards:
        // When sound comes from microphone, prevent ambient noise or speech from accumulating false errors
        if (event.source === 'microphone') {
          // 1. Ignore out-of-range sub-bass rumble (<48) or ultra-high squeaks (>88)
          if (event.midiNote < 48 || event.midiNote > 88) return;
          // 2. Reject low-confidence non-piano timbre
          if ((event.confidence ?? 1) < 0.55) return;
          // 3. Debounce miss penalties: at least 650ms cooldown so a single room noise never counts as multiple misses
          if (now - lastMissTimeRef.current < 650) return;
        }

        const targetOctaveDiff = Math.abs(event.midiNote - currentTargetNote.midiNote);
        if (targetOctaveDiff <= 2 && Math.abs(event.centsOff ?? 0) > 35) {
          setIsNoteWobbly(true);
          setTimeout(() => setIsNoteWobbly(false), 300);
        } else {
          lastMissTimeRef.current = now;
          handleNoteMiss(event.noteName);
        }
      }
    };

    if (inputMode === 'midi') {
      unsubNote = midiAdapter.subscribe(handleIncomingNote);
    } else {
      unsubNote = micAdapter.subscribe(handleIncomingNote);
      unsubPitch = micAdapter.subscribePitch((data) => {
        setLiveFreq(data.frequencyHz);
        setLiveCents(data.centsOff);
        setLiveRms(data.rmsLevel);
        setDetectedNoteName(data.closestNoteName);
      });
    }

    return () => {
      if (unsubNote) unsubNote();
      if (unsubPitch) unsubPitch();
    };
  }, [inputMode, currentTargetNote]);

  // Handle note success with Accompanying Mentor live encouragement
  const handleNoteSuccess = useCallback(() => {
    if (isAdvancingRef.current || isChallengeClearedRef.current) return;
    isAdvancingRef.current = true;

    const hitTime = Date.now();
    setLastHitTimestamp(hitTime);
    setIsNoteCorrect(true);
    setIsNoteWobbly(false);
    setConsecutiveErrors(0);

    // Calculate real-time rhythm stability
    if (lastHitTimeRef.current > 0) {
      const delta = hitTime - lastHitTimeRef.current;
      const expectedMs = (currentTargetNote?.durationBeats || 1) * (60 / bpm) * 1000;
      const diffRatio = Math.abs(delta - expectedMs) / expectedMs;
      let instantRhythm = 100;
      if (diffRatio <= 0.20) {
        instantRhythm = 100;
      } else if (diffRatio <= 0.38) {
        instantRhythm = 88;
      } else if (diffRatio <= 0.58) {
        instantRhythm = 70;
      } else {
        instantRhythm = 50;
      }
      setRhythmAccuracy((prev) => Math.min(100, Math.max(30, Math.round(prev * 0.55 + instantRhythm * 0.45))));
      setIsRhythmStable(instantRhythm >= 80);
    } else {
      setIsRhythmStable(true);
    }
    lastHitTimeRef.current = hitTime;
    setNoteSwayDirection((prev) => (prev === 'left' ? 'right' : 'left'));

    setSuccessfulHits((prev) => prev + 1);
    setTotalAttempts((prev) => prev + 1);

    const newStreak = comboStreak + 1;
    setComboStreak(newStreak);

    pianoSynth.playCorrectHitSound();

    // Minor confetti celebration on streak
    if (newStreak >= 4 && newStreak % 3 === 0) {
      confetti({
        particleCount: 18,
        spread: 50,
        origin: { y: 0.6 },
        colors: ['#FBBF24', '#34D399', '#60A5FA', '#F43F5E'],
        disableForReducedMotion: true,
      });
    }

    // Dynamic Companion Mentor Speech Encouragement
    const mentorName =
      activeMentor === 'eli_lion'
        ? '獅子 Eli'
        : activeMentor === 'kabuto_beetle'
        ? '甲蟲 Kabuto'
        : activeMentor === 'pico_dolphin'
        ? '海豚 Pico'
        : '恐龍 Rex';

    const nextIndex = currentNoteIndex + 1;

    // Check if challenge is completed on this last note!
    if (nextIndex >= notes.length) {
      if (hasCelebratedRef.current) return;
      hasCelebratedRef.current = true;
      isChallengeClearedRef.current = true;
      isAdvancingRef.current = true;
      setTimeout(() => {
        setIsNoteCorrect(false);
        handleChallengeClear();
      }, 250);
      return;
    }

    setTimeout(() => {
      setIsNoteCorrect(false);
      isAdvancingRef.current = false;
      if (nextIndex < notes.length) {
        setCurrentNoteIndex(nextIndex);
        setCharacterMood('listening');

        if (newStreak >= 8) {
          setMascotText(`${mentorName}：太神啦！大師級五線譜連擊！`);
          setMascotEn(`Super Combo x${newStreak}! 👑`);
        } else if (newStreak >= 5) {
          setMascotText(`${mentorName}：火焰連擊！手感節奏太棒了！`);
          setMascotEn(`Fire Combo x${newStreak}! 🔥`);
        } else if (newStreak >= 3) {
          setMascotText(`${mentorName}：連續命中！保持這個旋律！`);
          setMascotEn(`Awesome Streak x${newStreak}! ⭐`);
        } else {
          setMascotText(`${mentorName}：彈對了！好棒的音符～`);
          setMascotEn('Great note! ♪');
        }
      }
    }, 280);
  }, [currentNoteIndex, notes.length, comboStreak, activeMentor, currentTargetNote, bpm]);

  // Handle note miss with non-punitive gentle guidance
  const handleNoteMiss = useCallback((playedNoteName: string) => {
    setIsNoteWobbly(true);
    setTotalAttempts((prev) => prev + 1);

    const mentorName =
      activeMentor === 'eli_lion'
        ? '獅子 Eli'
        : activeMentor === 'kabuto_beetle'
        ? '甲蟲 Kabuto'
        : activeMentor === 'pico_dolphin'
        ? '海豚 Pico'
        : '恐龍 Rex';

    setConsecutiveErrors((prev) => {
      const next = prev + 1;
      if (next >= 3) {
        setBpm((currBpm) => Math.max(60, currBpm - 4));
        setHints((prevHints) => ({ ...prevHints, keyboard: true }));
        setMascotText(`${mentorName}：沒關係慢慢來！看著發光的琴鍵，我們一起彈～`);
        setMascotEn('Take your time! Look at the glowing key!');
        setCharacterMood('encouraging');
      } else {
        setMascotText(`${mentorName}：你彈了 ${playedNoteName}，目標是 ${currentTargetNote?.noteName} 喔！`);
        setMascotEn(`Target is ${currentTargetNote?.noteName}!`);
        setCharacterMood('holding');
      }
      return next;
    });

    setTimeout(() => {
      setIsNoteWobbly(false);
    }, 450);
  }, [currentTargetNote, activeMentor]);

  // Challenge Clear Celebration
  const handleChallengeClear = () => {
    setCharacterMood('celebrating');
    pianoSynth.playFanfare();

    confetti({
      particleCount: 80,
      spread: 80,
      origin: { y: 0.55 },
      colors: ['#F59E0B', '#10B981', '#3B82F6', '#EC4899', '#8B5CF6'],
    });

    let stars = 1;
    if (accuracyRate >= 85 && consecutiveErrors === 0) stars = 3;
    else if (accuracyRate >= 65) stars = 2;

    setStarsAwarded(stars);
    setShowCompletionModal(true);

    onCompleteLesson(stars, Math.round(accuracyRate * 10), bpm, lesson.badgeId);
  };

  // Play audio demonstration
  const playDemo = async () => {
    if (isPlayingDemo) return;
    setIsPlayingDemo(true);
    setCharacterMood('excited');
    setMascotText('請仔細聽隨行導師的示範演奏喔！');
    setMascotEn('Listen carefully to the demonstration!');

    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      setCurrentNoteIndex(i);
      setLiveActiveMidi(n.midiNote);
      pianoSynth.playPianoNote(n.midiNote, 0.85, 0.7);
      await new Promise((res) => setTimeout(res, (60 / bpm) * 1000 * (n.durationBeats || 1)));
    }

    setLiveActiveMidi(undefined);
    setIsPlayingDemo(false);
    setCurrentNoteIndex(0);
    setCharacterMood('excited');
    setMascotText('輪到你演奏囉！Ready, Go!');
    setMascotEn('Your Turn! Ready, Go!');
  };

  return (
    <div className={`velvet-proscenium flex flex-col min-h-[calc(100vh-44px)] md:h-screen w-full px-2.5 md:px-4 pt-1.5 pb-4 md:pb-2.5 select-none overflow-y-auto md:overflow-hidden justify-between gap-1.5 ${className}`}>
    <div className="mx-auto flex w-full max-w-[1380px] flex-1 min-h-0 flex-col justify-between gap-1.5">
      {/* ========================================================================= */}
      {/* 1. Option B Slim 44px Top Theatre Bar (Zero wasted vertical chrome!)      */}
      {/* ========================================================================= */}
      <div className="concert-ribbon flex flex-wrap items-center justify-between gap-1.5 rounded-2xl px-2.5 py-1.5 shrink-0">
        {/* Back Button & Single-Line Song Info */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onBackToMap}
            className="flex items-center gap-1 px-2.5 py-1 bg-[#171e42] hover:bg-[#1d2452] text-[#e6c27a] text-xs font-black rounded-xl border border-[#e6c27a]/45 transition shadow-xs active:scale-95 shrink-0"
          >
            <span>←</span>
            <span>返回</span>
          </button>
          <h2 className="font-display text-sm sm:text-base font-extrabold text-[#e6c27a] tracking-tight leading-tight truncate max-w-[160px] sm:max-w-[260px] md:max-w-[340px]">
            {lesson.songName} · {currentChallenge.title}
          </h2>
        </div>

        {/* 4 Compact Pedagogical Stage Pills */}
        <div className="flex items-center bg-[#0e132b]/75 rounded-xl p-0.5 border border-[#e6c27a]/35">
          {allChallenges.map((ch, idx) => {
            const meta = STAGE_METAS[(idx + 1) as 1 | 2 | 3 | 4] || {
              shortLabel: `${idx + 1}. 關卡`,
              tabTitle: `${idx + 1}. 關卡`,
              icon: '⭐',
              description: '',
            };
            const isActive = activeChallengeIndex === idx;

            return (
              <button
                key={ch.id}
                onClick={() => switchChallenge(idx)}
                className={`flex items-center gap-1 px-2 py-1 md:px-2.5 rounded-lg text-[11px] md:text-xs font-black transition-all whitespace-nowrap active:scale-95 ${
                  isActive
                    ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] shadow-xs font-black'
                    : 'text-[#fffbf2]/85 hover:bg-white/10'
                }`}
                title={meta.description}
              >
                <span className="hidden sm:inline">{meta.icon}</span>
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Progress Pill + Inline Compact Mic Button + Top-Bar Studio Tools Popover (Never overlaps Piano!) */}
        <div className="flex items-center gap-1.5 shrink-0 relative">
          {inputMode === 'microphone' && !isMicRunning && (
            <button
              onClick={handleActivateMic}
              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black rounded-xl shadow-xs transition active:scale-95 whitespace-nowrap"
              title={micError || '點擊開啟麥克風聽琴'}
            >
              🎙️ 開啟聽琴
            </button>
          )}
          <div className="flex items-center gap-1.5 bg-[#0e132b]/75 border border-[#e6c27a]/40 px-2.5 py-1 rounded-xl text-xs font-black text-[#e6c27a] shadow-xs">
            <span className="font-mono text-xs md:text-sm font-black">
              {currentNoteIndex} / {notes.length}
            </span>
            {comboStreak > 1 && (
              <span className="bg-rose-500 text-white px-1.5 py-0.2 rounded-full font-black text-[10px] shadow-xs">
                🔥{comboStreak}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowLessonTools((p) => !p)}
            className={`px-2.5 py-1 rounded-xl border text-xs font-black transition active:scale-95 whitespace-nowrap ${
              showLessonTools
                ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] border-[#fde68a]'
                : 'bg-[#171e42] hover:bg-[#1d2452] text-[#fde68a] border-[#e6c27a]/45'
            }`}
            title="示範演奏・節拍器・簡譜顯示・導師切換"
          >
            🎛️ <span className="hidden sm:inline">工具</span>
          </button>

          {showLessonTools && (
            <div className="absolute right-0 top-full mt-2 w-72 bg-[#0e132b] border-2 border-[#e6c27a] rounded-2xl p-3 shadow-2xl z-50 text-[#fffbf2] text-left space-y-2.5 animate-fade-in">
              <div className="flex items-center justify-between border-b border-[#e6c27a]/25 pb-1.5">
                <span className="text-xs font-black text-[#fde68a]">🎛️ 練琴輔助工具箱</span>
                <button
                  type="button"
                  onClick={() => setShowLessonTools(false)}
                  className="w-6 h-6 rounded-full bg-white/10 text-xs font-black"
                >
                  ✕
                </button>
              </div>

              {/* Demo & Metronome */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playDemo();
                    setShowLessonTools(false);
                  }}
                  disabled={isPlayingDemo}
                  className="px-2.5 py-1.5 rounded-xl bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] text-xs font-black active:scale-95 disabled:opacity-50"
                >
                  {isPlayingDemo ? '🎵 示範中…' : '▶️ 聽示範演奏'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsMetronomeActive(!isMetronomeActive)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-black border active:scale-95 ${
                    isMetronomeActive
                      ? 'bg-emerald-500 text-white border-emerald-300'
                      : 'bg-[#171e42] text-[#fffbf2] border-[#e6c27a]/40'
                  }`}
                >
                  ⏱️ 節拍器 {isMetronomeActive ? '開' : '關'}
                </button>
              </div>

              {/* BPM Slider */}
              <div className="flex items-center gap-2 bg-[#171e42] px-2.5 py-1.5 rounded-xl border border-[#e6c27a]/25">
                <span className="text-[11px] font-black text-[#fde68a] font-mono shrink-0">{bpm} BPM</span>
                <input
                  type="range"
                  min="45"
                  max="130"
                  value={bpm}
                  onChange={(e) => setBpm(Number(e.target.value))}
                  className="flex-1 accent-amber-400 cursor-pointer"
                />
              </div>

              {/* Hint Toggles */}
              <div>
                <div className="text-[10px] font-black text-[#e6c27a]/80 mb-1">譜面提示開關</div>
                <div className="grid grid-cols-4 gap-1">
                  {([
                    { key: 'staff', label: '五線譜' },
                    { key: 'numbered', label: '簡譜' },
                    { key: 'letter', label: '音名' },
                    { key: 'keyboard', label: '琴鍵' },
                  ] as const).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setHints((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                      className={`py-1 rounded-lg text-[11px] font-black border transition ${
                        hints[item.key]
                          ? 'bg-amber-400 text-[#0e132b] border-amber-200'
                          : 'bg-[#171e42] text-[#fffbf2]/70 border-white/15'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scale Diagnostic */}
              <button
                type="button"
                onClick={() => {
                  setShowLessonTools(false);
                  setShowScaleModal(true);
                }}
                className="w-full py-1.5 rounded-xl bg-[#171e42] hover:bg-[#1d2452] border border-[#e6c27a]/40 text-xs font-black text-[#fde68a]"
              >
                🎵 開啟音階闖關診斷室
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. Middle Enlarged Musical Staff Stage + Compact Floating Kai Hint Pill   */}
      {/* ========================================================================= */}
      <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5 overflow-hidden">
        {/* Compact Single-Row Floating Kai Hint Pill + High-Contrast Target Chip */}
        <div className="flex items-center justify-between gap-2 shrink-0 px-0.5">
          <div className="flex items-center gap-2 min-w-0 bg-[#0e132b]/85 border border-[#e6c27a]/45 rounded-full pl-1 pr-3 py-1 shadow-sm max-w-[60%] sm:max-w-[65%]">
            <div className="w-7 h-7 rounded-full overflow-hidden border border-[#e6c27a] bg-[#171e42] shrink-0">
              <img
                src={`${import.meta.env.BASE_URL}images/kai/kai_play.png`}
                alt="Kai"
                className="w-full h-full object-cover object-top"
                draggable={false}
              />
            </div>
            <span className="text-[11px] sm:text-xs font-bold text-[#fffbf2] truncate">
              {mascotText}
            </span>
            {isRhythmStable && (
              <span className="hidden lg:inline-flex items-center gap-1 text-[10px] font-black bg-amber-400/20 text-[#fde68a] border border-[#e6c27a]/40 px-2 py-0.5 rounded-full shrink-0">
                🎵 {rhythmAccuracy}%
              </span>
            )}
          </div>

          {/* Current Target Focus Chip - High Impact for Left Hand vs Right Hand */}
          {currentTargetNote && (
            <div
              className={`flex items-center gap-1.5 md:gap-2 border-2 border-white px-2.5 py-1 md:px-3.5 md:py-1.5 rounded-2xl shadow-md shrink-0 transition-all ${
                currentTargetNote.hand === 'left'
                  ? 'bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 text-white ring-2 ring-blue-300'
                  : 'bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 text-slate-950 ring-2 ring-amber-300'
              }`}
            >
              <span className="text-xs md:text-sm font-black flex items-center gap-1">
                <span>{currentTargetNote.hand === 'left' ? '🖐️ 左手' : '✋ 右手'}</span>
              </span>
              <span
                className={`w-6 h-6 md:w-7 md:h-7 rounded-full font-black flex items-center justify-center text-sm md:text-base border-2 border-white shadow-xs shrink-0 ${
                  currentTargetNote.hand === 'left'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-blue-600 text-white'
                }`}
              >
                {currentTargetNote.fingerNumber}
              </span>
              <span className="text-xs md:text-sm font-black font-mono">
                {currentTargetNote.noteName} ({currentTargetNote.solfege})
              </span>
            </div>
          )}
        </div>

        {/* 1. Enlarged 五線譜 (Staff) - Generous height for immediate visual clarity */}
        {hints.staff && (
          <div className="flex-1 min-h-0 flex items-center">
            <MusicStaff
              notes={notes}
              currentIndex={currentNoteIndex}
              isNoteCorrect={isNoteCorrect}
              isNoteWobbly={isNoteWobbly}
              timeSignature={currentChallenge.timeSignature || [4, 4]}
              activeMidi={liveActiveMidi}
              lastHitTimestamp={lastHitTimestamp}
              bpm={bpm}
              isMetronomeActive={isMetronomeActive}
              mentorId={activeMentor}
              accuracyRate={accuracyRate}
              comboStreak={comboStreak}
              clef={lesson.ageBand >= 6 ? 'grand' : undefined}
              className="w-full"
            />
          </div>
        )}

        {/* 2 & 3. 簡譜與字母音名 (僅在磁吸抽屜中開啟時顯示，保持畫面純淨) */}
        {(hints.numbered || hints.letter) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 animate-fade-in">
            {hints.numbered && (
              <NumberedNotation
                notes={notes}
                currentIndex={currentNoteIndex}
              />
            )}
            {hints.letter && (
              <LetterNotation
                notes={notes}
                currentIndex={currentNoteIndex}
              />
            )}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 3. Bottom Dynamic Keyboard (底部鋼琴琴鍵)                                  */}
      {/* ========================================================================= */}
      {hints.keyboard && (
        <div className="shrink-0 pt-1">
          <DynamicKeyboard
            currentTargetNote={currentTargetNote}
            liveActiveMidiNote={liveActiveMidi}
            showFingerNumbers={true}
            notes={notes}
            minMidi={notes.length > 0 ? Math.min(...notes.map((n) => n.midiNote)) : undefined}
            maxMidi={notes.length > 0 ? Math.max(...notes.map((n) => n.midiNote)) : undefined}
            targetMidiNotes={notes.map((n) => n.midiNote)}
            expectedMidi={currentTargetNote?.midiNote}
            showRangeControls={true}
            onKeyPress={(midiNote) => {
              setLiveActiveMidi(midiNote);
              if (currentTargetNote && midiNote === currentTargetNote.midiNote) {
                handleNoteSuccess();
              } else {
                handleNoteMiss(`音符 ${midiNote}`);
              }
              setTimeout(() => setLiveActiveMidi(undefined), 250);
            }}
          />
        </div>
      )}

      {/* Scale Recognition Modal */}
      <ScaleRecognitionModal
        isOpen={showScaleModal}
        onClose={() => setShowScaleModal(false)}
      />

      {/* Thematic Bespoke Level Celebration Modal */}
      {showCompletionModal && (
        <ThematicCelebrationModal
          lesson={lesson}
          activeMentor={activeMentor}
          starsAwarded={starsAwarded}
          accuracyRate={accuracyRate}
          bpm={bpm}
          stageNumber={(activeChallengeIndex + 1) as 1 | 2 | 3 | 4}
          stageTitle={allChallenges[activeChallengeIndex]?.title}
          proceedLabel={
            activeChallengeIndex < allChallenges.length - 1
              ? `前往：${STAGE_METAS[(activeChallengeIndex + 2) as 1 | 2 | 3 | 4]?.shortLabel || '下一關'}`
              : '👑 全曲通關！返回地圖'
          }
          onRetry={() => {
            hasCelebratedRef.current = false;
            isChallengeClearedRef.current = false;
            isAdvancingRef.current = false;
            setShowCompletionModal(false);
            setCurrentNoteIndex(0);
            setComboStreak(0);
            setTotalAttempts(0);
            setSuccessfulHits(0);
          }}
          onProceed={() => {
            hasCelebratedRef.current = false;
            isChallengeClearedRef.current = false;
            isAdvancingRef.current = false;
            setShowCompletionModal(false);
            if (activeChallengeIndex < allChallenges.length - 1) {
              switchChallenge(activeChallengeIndex + 1);
            } else {
              onBackToMap();
            }
          }}
        />
      )}
    </div>
    </div>
  );
};
