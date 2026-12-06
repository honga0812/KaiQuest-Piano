import React, { useState, useEffect } from 'react';
import { TECHNIQUE_GAMES, TechniqueGameDef } from '../../data/techniqueGames';
import { AnimalMentor } from '../mascot/AnimalMentor';
import { MusicStaff } from '../piano/MusicStaff';
import { DynamicKeyboard } from '../piano/DynamicKeyboard';
import { TargetNote, InputMode, PianoNoteEvent } from '../../types/piano';
import { micAdapter } from '../../audio/microphoneAdapter';
import { midiAdapter } from '../../audio/midiAdapter';
import confetti from 'canvas-confetti';
import { pianoSynth } from '../../audio/pianoSynthesizer';

interface TechniqueGymViewProps {
  onBackToMap: () => void;
  inputMode?: InputMode;
  onOpenRhythm?: () => void;
  className?: string;
}

export const TechniqueGymView: React.FC<TechniqueGymViewProps> = ({
  inputMode = 'microphone',
  onOpenRhythm,
  className = '',
}) => {
  const [selectedGame, setSelectedGame] = useState<TechniqueGameDef>(TECHNIQUE_GAMES[0]);
  const [currentNoteIdx, setCurrentNoteIdx] = useState(0);
  const [isGameCompleted, setIsGameCompleted] = useState(false);
  const [tempo, setTempo] = useState(selectedGame.bpm);
  const [liveDetectedNote, setLiveDetectedNote] = useState('');
  const [liveMidiNote, setLiveMidiNote] = useState<number | undefined>(undefined);
  const [isMicRunning, setIsMicRunning] = useState(micAdapter.getIsRunning());
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    setIsMicRunning(micAdapter.getIsRunning());
    const unsubStatus = micAdapter.subscribeStatus((st) => {
      setIsMicRunning(st.isListening);
    });
    return unsubStatus;
  }, []);

  // Close drawer on Escape
  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDrawerOpen]);

  const handleActivateMic = async () => {
    try {
      await micAdapter.start();
      setIsMicRunning(true);
    } catch {
      // ignore
    }
  };

  const handleSelectGame = (game: TechniqueGameDef) => {
    setSelectedGame(game);
    setCurrentNoteIdx(0);
    setIsGameCompleted(false);
    setTempo(game.bpm);
    setIsDrawerOpen(false);
  };

  const handleNextGame = () => {
    const idx = TECHNIQUE_GAMES.findIndex((g) => g.id === selectedGame.id);
    const next = TECHNIQUE_GAMES[(idx + 1) % TECHNIQUE_GAMES.length];
    if (next) handleSelectGame(next);
  };

  const handleKeyTrigger = (midiNote: number) => {
    const target = selectedGame.notes[currentNoteIdx];
    if (!target) return;

    setLiveMidiNote(midiNote);
    setTimeout(() => setLiveMidiNote(undefined), 250);

    const isMatch =
      midiNote === target.midiNote ||
      (target.allowOctaveShift && midiNote % 12 === target.midiNote % 12);

    if (isMatch) {
      pianoSynth.playCorrectHitSound();
      const next = currentNoteIdx + 1;
      if (next < selectedGame.notes.length) {
        setCurrentNoteIdx(next);
      } else {
        setIsGameCompleted(true);
        pianoSynth.playFanfare();
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.6 },
        });
      }
    }
  };

  // Subscribe to microphone and MIDI
  useEffect(() => {
    let unsubNote: (() => void) | undefined;

    const handleEvent = (ev: PianoNoteEvent) => {
      setLiveDetectedNote(ev.noteName);
      handleKeyTrigger(ev.midiNote);
    };

    if (inputMode === 'microphone') {
      unsubNote = micAdapter.subscribe(handleEvent);
    } else if (inputMode === 'midi') {
      unsubNote = midiAdapter.subscribe(handleEvent);
    }

    return () => {
      unsubNote?.();
    };
  }, [inputMode, currentNoteIdx, selectedGame]);

  const currentTarget: TargetNote | undefined = selectedGame.notes[currentNoteIdx];
  const progressPercent = Math.round((currentNoteIdx / Math.max(1, selectedGame.notes.length)) * 100);

  return (
    <div
      className={`relative w-full min-h-[calc(100vh-44px)] md:h-screen flex flex-col select-none overflow-hidden pb-16 md:pb-2 ${className}`}
    >
      {/* Option B: 44px Royal Theatre Top Control Bar */}
      <header className="h-12 md:h-11 shrink-0 px-3 md:px-5 bg-[#0e132b]/95 border-b border-[#e6c27a]/35 flex items-center justify-between gap-2 z-20 backdrop-blur-md">
        {/* Left: Game Switcher Trigger */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] font-black text-xs sm:text-sm border border-[#fde68a] shadow-md hover:brightness-105 transition active:scale-95 truncate max-w-[230px] sm:max-w-[320px]"
            aria-label="切換技巧特訓關卡"
          >
            <span className="shrink-0">🎪</span>
            <span className="truncate">切換特訓：{selectedGame.name}</span>
            <span className="shrink-0 text-[11px]">▾</span>
          </button>

          <span className="hidden lg:inline-flex items-center px-2.5 py-1 rounded-lg bg-[#171e42] border border-[#e6c27a]/30 text-[11px] font-bold text-[#e6c27a]">
            {selectedGame.category}
          </span>
        </div>

        {/* Center/Right: Progress, BPM, Mic/MIDI status & Rhythm Catch CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#171e42] border border-[#e6c27a]/30 text-[11px] sm:text-xs font-mono font-black text-[#fffbf2]">
            <span className="text-[#e6c27a]">進度</span>
            <span>
              {currentNoteIdx}/{selectedGame.notes.length}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#171e42] border border-[#e6c27a]/30 text-xs font-mono font-black text-[#e6c27a]">
            <span>⏱️</span>
            <span>{tempo} BPM</span>
          </div>

          {inputMode === 'microphone' &&
            (!isMicRunning ? (
              <button
                type="button"
                onClick={handleActivateMic}
                className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] sm:text-xs transition active:scale-95 shadow-sm"
              >
                🎙️ 開啟聽琴
              </button>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/70 border border-emerald-400/40 text-[11px] font-mono font-bold text-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                {liveDetectedNote ? `聽到 ${liveDetectedNote}` : '聆聽中'}
              </span>
            ))}

          {inputMode === 'midi' && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-950/70 border border-purple-400/40 text-[11px] font-mono font-bold text-purple-200">
              <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
              🎹 MIDI{liveDetectedNote ? `: ${liveDetectedNote}` : ''}
            </span>
          )}

          {onOpenRhythm && (
            <button
              type="button"
              onClick={onOpenRhythm}
              className="px-2.5 sm:px-3 py-1 rounded-lg border border-[#e6c27a]/55 bg-[#171e42] hover:bg-[#1f2854] text-[#fcd34d] text-[11px] sm:text-xs font-black transition active:scale-95 whitespace-nowrap"
            >
              ⚡ 節奏捕捉
            </button>
          )}
        </div>
      </header>

      {/* Instant 100% Full-Stage Game Area (Fits in 1 Screen with ZERO Scrolling) */}
      <main className="flex-1 min-h-0 w-full max-w-6xl mx-auto px-2.5 sm:px-4 md:px-6 py-2.5 md:py-3 flex flex-col justify-between gap-2.5 md:gap-3">
        {/* Compact Mentor Tip Strip + Target Note Pill */}
        <div className="ivory-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-sm shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 text-left">
            <div className="shrink-0 scale-90 -my-1">
              <AnimalMentor type={selectedGame.mentor} size="sm" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs sm:text-sm font-black text-amber-950">
                  {selectedGame.mentorName}老師：
                </span>
                <span className="text-[11px] font-black bg-amber-200/90 text-amber-950 px-2 py-0.5 rounded-full">
                  {selectedGame.badgeIcon} {selectedGame.badgeName}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-800 font-bold leading-snug line-clamp-2 mt-0.5">
                {selectedGame.instruction}
              </p>
            </div>
          </div>

          {currentTarget && !isGameCompleted && (
            <div className="shrink-0 flex flex-col items-end gap-1">
              <span className="font-black text-amber-950 font-mono text-xs sm:text-sm bg-amber-100 px-2.5 py-1 rounded-xl border border-[#e6c27a] whitespace-nowrap">
                目標 {currentTarget.noteName} · 指法 {currentTarget.fingerNumber}
              </span>
              <div className="w-24 sm:w-28 h-1.5 bg-amber-100 rounded-full overflow-hidden border border-[#e6c27a]/60">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Enlarged Interactive Music Staff Stage */}
        <div className="flex-1 min-h-0 ivory-card rounded-3xl px-3 sm:px-5 py-3 md:py-4 flex flex-col justify-center gap-2 shadow-md relative overflow-hidden">
          <div className="flex items-center justify-between text-xs font-black text-amber-950/80 px-1">
            <span>🎼 五線譜指法目標（{selectedGame.name}）</span>
            <button
              type="button"
              onClick={() => {
                setCurrentNoteIdx(0);
                setIsGameCompleted(false);
              }}
              className="text-[11px] font-black text-amber-900 bg-amber-100/90 hover:bg-amber-200 px-2.5 py-0.5 rounded-lg border border-[#e6c27a]/70 transition active:scale-95"
            >
              🔄 重來
            </button>
          </div>

          <div className="w-full my-auto">
            <MusicStaff
              notes={selectedGame.notes}
              currentIndex={currentNoteIdx}
              isNoteCorrect={false}
              isNoteWobbly={false}
            />
          </div>

          {/* Completion Overlay Banner inside Staff Card */}
          {isGameCompleted && (
            <div className="absolute inset-0 z-10 bg-emerald-950/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
              <div className="bg-white border-4 border-amber-400 rounded-3xl p-5 max-w-md w-full flex flex-col items-center text-center gap-3 shadow-2xl">
                <span className="text-5xl animate-bounce">{selectedGame.badgeIcon}</span>
                <div>
                  <div className="text-lg sm:text-xl font-black text-emerald-950">
                    特訓大成功！獲得「{selectedGame.badgeName}」
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-emerald-800 mt-1">
                    你的手指敏捷度與音準大幅提升！
                  </div>
                </div>
                <div className="flex items-center gap-2.5 w-full pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentNoteIdx(0);
                      setIsGameCompleted(false);
                    }}
                    className="flex-1 py-2.5 bg-amber-100 hover:bg-amber-200 text-amber-950 text-sm font-black rounded-2xl border-2 border-[#e6c27a] transition active:scale-95"
                  >
                    再練一次 🔄
                  </button>
                  <button
                    type="button"
                    onClick={handleNextGame}
                    className="flex-1 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-black rounded-2xl shadow transition active:scale-95"
                  >
                    下一關特訓 ➔
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Enlarged Interactive Piano Keyboard */}
        <div className="shrink-0 w-full">
          <DynamicKeyboard
            currentTargetNote={currentTarget}
            liveActiveMidiNote={liveMidiNote}
            notes={selectedGame.notes}
            onKeyPress={handleKeyTrigger}
          />
        </div>
      </main>

      {/* ================================================================= */}
      {/* Slide-Over Theatre Curtain Drawer (iPad/Desktop) + Bottom Sheet (Mobile) */}
      {/* ================================================================= */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-stretch justify-start bg-slate-950/65 backdrop-blur-xs animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="選擇技巧特訓關卡"
          onClick={() => setIsDrawerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full md:w-[300px] max-h-[72vh] md:max-h-none md:h-full bg-gradient-to-b from-[#171e42] via-[#111736] to-[#0e132b] border-t-2 md:border-t-0 md:border-r-2 border-[#e6c27a]/60 rounded-t-3xl md:rounded-none shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Mobile drag handle */}
            <div className="md:hidden flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1.5 rounded-full bg-[#e6c27a]/40" />
            </div>

            {/* Drawer Header */}
            <div className="px-4 py-3 border-b border-[#e6c27a]/30 flex items-center justify-between shrink-0">
              <div className="text-left">
                <div className="text-sm font-black text-[#fcd34d] flex items-center gap-1.5">
                  <span>🎪</span>
                  <span>動物導師技巧道場</span>
                </div>
                <div className="text-[11px] font-bold text-[#fffbf2]/70">
                  點選任一特訓立即進入全幅舞台（共 {TECHNIQUE_GAMES.length} 關）
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-[#fffbf2] flex items-center justify-center font-black text-sm transition active:scale-95"
                title="關閉"
              >
                ✕
              </button>
            </div>

            {/* 10 Animal Mentor Games List */}
            <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2 scrollbar-thin">
              {TECHNIQUE_GAMES.map((game, index) => {
                const isSelected = selectedGame.id === game.id;
                return (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => handleSelectGame(game)}
                    className={`w-full p-3 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-2.5 text-left active:scale-[0.98] ${
                      isSelected
                        ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] border-[#fde68a] text-[#0e132b] shadow-md'
                        : 'bg-[#171e42]/80 hover:bg-[#1f2854] border-[#e6c27a]/25 text-[#fffbf2]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="shrink-0 scale-90">
                        <AnimalMentor type={game.mentor} size="sm" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-mono font-black px-1.5 py-0.5 rounded ${
                              isSelected
                                ? 'bg-[#0e132b]/15 text-[#0e132b]'
                                : 'bg-[#e6c27a]/20 text-[#e6c27a]'
                            }`}
                          >
                            #{index + 1}
                          </span>
                          <h3
                            className={`text-sm font-black truncate ${
                              isSelected ? 'text-[#0e132b]' : 'text-[#fffbf2]'
                            }`}
                          >
                            {game.name}
                          </h3>
                        </div>
                        <span
                          className={`text-[11px] font-bold block mt-0.5 truncate ${
                            isSelected ? 'text-[#0e132b]/80' : 'text-[#fffbf2]/65'
                          }`}
                        >
                          {game.mentorName} · {game.category} · {game.bpm} BPM
                        </span>
                      </div>
                    </div>
                    <span className="text-xl shrink-0" title={game.badgeName}>
                      {game.badgeIcon}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
