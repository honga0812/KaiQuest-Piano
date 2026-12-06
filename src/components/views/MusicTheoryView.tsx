import React, { useState, useEffect, useRef } from 'react';
import { pianoSynth } from '../../audio/pianoSynthesizer';
import { midiAdapter } from '../../audio/midiAdapter';
import { InputMode, PianoNoteEvent } from '../../types/piano';
import { FoxPracticeCorner } from '../mascot/FoxPracticeCorner';
import { TheoryStaffInteractive, ClefType, TheoryStaffNoteItem } from '../piano/TheoryStaffInteractive';
import { MusicStaffComponent, MusicStaffItem } from '../piano/MusicStaffComponent';
import {
  WholeNoteSvg,
  HalfNoteSvg,
  QuarterNoteSvg,
  EighthNoteSvg,
  SixteenthNoteSvg,
  DottedHalfNoteSvg,
  BeamedEighthNotesSvg,
  BeamedSixteenthNotesSvg,
  TrebleClefSvg,
  BassClefSvg,
  AltoClefSvg,
  WholeRestSvg,
  HalfRestSvg,
  QuarterRestSvg,
  EighthRestSvg,
  SharpSvg,
  FlatSvg,
  NaturalSvg,
  BeatDurationBar,
} from '../piano/MusicSvgSymbols';

type TheorySubTab = 'overview' | 'beats' | 'treble' | 'bass' | 'alto' | 'quiz';

interface QuizQuestion {
  question: string;
  options: string[];
  correctIdx: number;
  explanation: string;
  midiHint: number;
  auxStaff: {
    clef: ClefType;
    highlightLine?: number;
    highlightSpace?: number;
    highlightMidi?: number;
    caption: string;
    sampleNotes?: TheoryStaffNoteItem[];
  };
}

interface MusicTheoryViewProps {
  inputMode?: InputMode;
}

const TREBLE_MIDI_TO_POS: Record<number, { line?: number; space?: number }> = {
  64: { line: 1 },
  65: { space: 1 },
  67: { line: 2 },
  69: { space: 2 },
  71: { line: 3 },
  72: { space: 3 },
  74: { line: 4 },
  76: { space: 4 },
  77: { line: 5 },
};

const BASS_MIDI_TO_POS: Record<number, { line?: number; space?: number }> = {
  43: { line: 1 },
  45: { space: 1 },
  47: { line: 2 },
  48: { space: 2 },
  50: { line: 3 },
  52: { space: 3 },
  53: { line: 4 },
  55: { space: 4 },
  57: { line: 5 },
};

const ALTO_MIDI_TO_LINE: Record<number, number> = {
  53: 1,
  57: 2,
  60: 3,
  64: 4,
  67: 5,
};

export const MusicTheoryView: React.FC<MusicTheoryViewProps> = ({
  inputMode = 'microphone',
}) => {
  const [activeTab, setActiveTab] = useState<TheorySubTab>('overview');
  const [liveMidiLabel, setLiveMidiLabel] = useState<string>('');
  const [selectedGrandMidi, setSelectedGrandMidi] = useState<number | undefined>(undefined);

  // Metronome for Rhythm unit
  const [bpm, setBpm] = useState(80);
  const [isPlayingBeat, setIsPlayingBeat] = useState(false);
  const [activeBeat, setActiveBeat] = useState(0);
  const [timeSignatureMode, setTimeSignatureMode] = useState<4 | 3 | 2>(4);
  const beatTimerRef = useRef<number | null>(null);

  // Staff highlight states for Treble & Bass & Alto
  const [trebleHighlightLine, setTrebleHighlightLine] = useState<number | undefined>(undefined);
  const [trebleHighlightSpace, setTrebleHighlightSpace] = useState<number | undefined>(undefined);
  const [selectedTrebleMidi, setSelectedTrebleMidi] = useState<number | undefined>(undefined);

  const [bassHighlightLine, setBassHighlightLine] = useState<number | undefined>(undefined);
  const [bassHighlightSpace, setBassHighlightSpace] = useState<number | undefined>(undefined);
  const [selectedBassMidi, setSelectedBassMidi] = useState<number | undefined>(undefined);

  const [altoHighlightLine, setAltoHighlightLine] = useState<number | undefined>(3);
  const [selectedAltoMidi, setSelectedAltoMidi] = useState<number | undefined>(60);

  // Grand staff selected note
  const [selectedStaffNote, setSelectedStaffNote] = useState<MusicStaffItem | TheoryStaffNoteItem | null>(null);

  // Subscribe to external MIDI keyboard so playing highlights & triggers notes on the active theory staff/piano
  useEffect(() => {
    if (inputMode === 'midi') {
      midiAdapter.ensureStarted?.().catch(() => {
        // ignore if unsupported or blocked before gesture
      });
    }

    let clearLabelTimer: number | undefined;
    const unsubMidi = midiAdapter.subscribe((ev: PianoNoteEvent) => {
      setLiveMidiLabel(`${ev.noteName} (${ev.solfege})`);
      if (clearLabelTimer) window.clearTimeout(clearLabelTimer);
      clearLabelTimer = window.setTimeout(() => setLiveMidiLabel(''), 2000);

      // Highlight across relevant staves
      setSelectedGrandMidi(ev.midiNote);
      setSelectedTrebleMidi(ev.midiNote);
      setSelectedBassMidi(ev.midiNote);
      setSelectedAltoMidi(ev.midiNote);

      const treblePos = TREBLE_MIDI_TO_POS[ev.midiNote];
      if (treblePos) {
        setTrebleHighlightLine(treblePos.line);
        setTrebleHighlightSpace(treblePos.space);
      }

      const bassPos = BASS_MIDI_TO_POS[ev.midiNote];
      if (bassPos) {
        setBassHighlightLine(bassPos.line);
        setBassHighlightSpace(bassPos.space);
      }

      const altoLine = ALTO_MIDI_TO_LINE[ev.midiNote];
      if (altoLine !== undefined) {
        setAltoHighlightLine(altoLine);
      }
    });

    return () => {
      unsubMidi();
      if (clearLabelTimer) window.clearTimeout(clearLabelTimer);
    };
  }, [inputMode]);

  // Quiz state
  const [quizScore, setQuizScore] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [isAnswerCorrect, setIsAnswerCorrect] = useState<boolean | null>(null);

  // Metronome effect
  useEffect(() => {
    if (!isPlayingBeat) {
      if (beatTimerRef.current) clearInterval(beatTimerRef.current);
      setActiveBeat(0);
      return;
    }

    const intervalMs = (60 / bpm) * 1000;
    beatTimerRef.current = window.setInterval(() => {
      setActiveBeat((prev) => {
        const next = (prev + 1) % timeSignatureMode;
        pianoSynth.playMetronomeTick(next === 0);
        return next;
      });
    }, intervalMs);

    return () => {
      if (beatTimerRef.current) clearInterval(beatTimerRef.current);
    };
  }, [isPlayingBeat, bpm, timeSignatureMode]);

  // Quiz Questions with Auxiliary Visual 5-Line Staff
  const quizQuestions: QuizQuestion[] = [
    {
      question: '請看輔助五線譜：高音譜號（G譜號）起筆環繞的是哪一條線？',
      options: ['第一線 (E4)', '第二線 (G4 / Sol)', '第三線 (B4)', '下加一線 (C4)'],
      correctIdx: 1,
      explanation: '高音譜號又稱 G 譜號，它的中心螺旋正好圈住第二線的 G (Sol)！看輔助五線譜上高亮的第二線！',
      midiHint: 67,
      auxStaff: {
        clef: 'treble',
        highlightLine: 2,
        highlightMidi: 67,
        caption: '🎼 高音五線譜輔助：金色高亮處即為高音譜號環繞的「第 2 線 (G4 / Sol)」',
      },
    },
    {
      question: '請看輔助五線譜：四分音符（實心有符幹）在 4/4 拍中佔幾拍？',
      options: ['4 拍', '2 拍', '1 拍 (標準一拍)', '½ 拍'],
      correctIdx: 2,
      explanation: '四分音符是音樂世界的基石，在 4/4 拍中剛好佔 1 拍！',
      midiHint: 60,
      auxStaff: {
        clef: 'treble',
        highlightMidi: 60,
        caption: '🎼 四分音符輔助：實心黑符頭 + 符幹，在 4/4 拍中代表 1 拍',
        sampleNotes: [
          { id: 'q-n1', noteName: 'C4', solfege: 'Do', midiNote: 60, positionLabel: '下加1線 (1拍)', lineOrSpace: 'ledger', indexNum: 0 },
        ],
      },
    },
    {
      question: '請看輔助五線譜：八分音符（實心帶 1 個符尾）的時值是多少拍？',
      options: ['2 拍', '1 拍', '½ 拍 (二分之一拍)', '¼ 拍 (四分之一拍)'],
      correctIdx: 2,
      explanation: '八分音符有一條可愛的單符尾，長度正好是半拍（½ 拍），兩個八分音符等於一個四分音符！',
      midiHint: 64,
      auxStaff: {
        clef: 'treble',
        highlightMidi: 64,
        caption: '🎵 八分音符輔助：帶單條符尾，長度是 ½ 拍（二分之一拍）',
        sampleNotes: [
          { id: 'q-n2', noteName: 'E4', solfege: 'Mi', midiNote: 64, positionLabel: '第1線 (½拍)', lineOrSpace: 'line', indexNum: 1 },
        ],
      },
    },
    {
      question: '請看輔助五線譜：十六分音符（帶 2 條平行雙符尾）的長度是多少拍？',
      options: ['¼ 拍 (四分之一拍)', '½ 拍', '1 拍', '2 拍'],
      correctIdx: 0,
      explanation: '十六分音符有雙符尾，長度是 ¼ 拍，四個十六分音符加起來才等於 1 拍！',
      midiHint: 67,
      auxStaff: {
        clef: 'treble',
        highlightMidi: 67,
        caption: '⚡ 十六分音符輔助：帶兩條平行符尾，長度是 ¼ 拍（四分之一拍）',
        sampleNotes: [
          { id: 'q-n3', noteName: 'G4', solfege: 'Sol', midiNote: 67, positionLabel: '第2線 (¼拍)', lineOrSpace: 'line', indexNum: 2 },
        ],
      },
    },
    {
      question: '請看輔助五線譜：低音譜號（F 譜號）的兩個小圓點，夾在哪一條線上？',
      options: ['第一線', '第二線', '第三線', '第四線 (F3 / Fa)'],
      correctIdx: 3,
      explanation: '低音譜號兩點穩穩夾在第四線，標誌著低音區的 F (Fa)！看輔助五線譜第四線！',
      midiHint: 53,
      auxStaff: {
        clef: 'bass',
        highlightLine: 4,
        highlightMidi: 53,
        caption: '🐻 低音五線譜輔助：金色高亮處即為低音譜號兩點所夾的「第 4 線 (F3 / Fa)」',
      },
    },
    {
      question: '請看輔助大譜表：連接高音譜表與低音譜表的「橋梁」是哪個音？',
      options: ['中央 C (C4 / Do)', '低音 C (C3)', '高音 C (C5)', '標準音 A (A4)'],
      correctIdx: 0,
      explanation: '中央 C (Middle C) 既是高音譜表的下加一線，也是低音譜表的上加一線，是雙手相會的樞紐！',
      midiHint: 60,
      auxStaff: {
        clef: 'grand',
        highlightMidi: 60,
        caption: '🌌 大譜表輔助：正中央的彩虹橋音符即為「中央 C4 (Do)」',
      },
    },
    {
      question: '請看輔助中音譜表：C 譜號（中音譜號）的中心凹口正對著哪一條線？',
      options: ['第一線', '第二線', '第三線 (中央 C4)', '第五線'],
      correctIdx: 2,
      explanation: '中音譜號是 C 譜號的一種，它的中心凹口指著哪一條線，那一條線就是中央 C！在中音譜表上它正對「第三線」！',
      midiHint: 60,
      auxStaff: {
        clef: 'alto',
        highlightLine: 3,
        highlightMidi: 60,
        caption: '🎻 中音五線譜輔助：中心凹口精準對齊「第 3 線 = 中央 C4」',
      },
    },
    {
      question: '請看輔助五線譜：附點二分音符（空心符頭有符幹加一個點）算幾拍？',
      options: ['2 拍', '3 拍 (2 + 1 = 3拍)', '4 拍', '1.5 拍'],
      correctIdx: 1,
      explanation: '附點增加音符時值的一半！二分音符(2拍) + 一半(1拍) = 3 拍！',
      midiHint: 65,
      auxStaff: {
        clef: 'treble',
        highlightMidi: 65,
        caption: '🌟 附點二分音符輔助：2拍 + 附點1拍 = 3 拍',
        sampleNotes: [
          { id: 'q-n4', noteName: 'F4', solfege: 'Fa', midiNote: 65, positionLabel: '第1間 (3拍)', lineOrSpace: 'space', indexNum: 1 },
        ],
      },
    },
  ];

  const currentQuiz = quizQuestions[currentQuizIndex];

  const handleAnswerQuiz = (optionIdx: number) => {
    setSelectedAnswer(optionIdx);
    const correct = optionIdx === currentQuiz.correctIdx;
    setIsAnswerCorrect(correct);
    if (correct) {
      pianoSynth.playCelebrationChime();
      setQuizScore((prev) => prev + 1);
      setQuizStreak((prev) => prev + 1);
    } else {
      pianoSynth.playCorrectHitSound();
      setQuizStreak(0);
    }
  };

  const handleNextQuiz = () => {
    setSelectedAnswer(null);
    setIsAnswerCorrect(null);
    setCurrentQuizIndex((prev) => (prev + 1) % quizQuestions.length);
  };

  const theoryTabs: { id: TheorySubTab; label: string; shortLabel: string; icon: string }[] = [
    { id: 'overview', label: '大譜表與中央 C', shortLabel: '大譜表', icon: '🌌' },
    { id: 'beats', label: '拍子與時值', shortLabel: '拍子時值', icon: '⏱️' },
    { id: 'treble', label: '高音譜 (右手)', shortLabel: '高音譜', icon: '🎼' },
    { id: 'bass', label: '低音譜 (左手)', shortLabel: '低音譜', icon: '🐻' },
    { id: 'alto', label: '中音譜 (C譜號)', shortLabel: '中音譜', icon: '🎻' },
    { id: 'quiz', label: '樂理闖關測驗', shortLabel: '闖關測驗', icon: '🏆' },
  ];

  return (
    <div className="w-full pb-20 md:pb-10 select-none">
      {/* Option B: Sleek 48px Royal Theatre Header Bar */}
      <header className="sticky top-0 z-20 min-h-[48px] px-3 md:px-5 py-1.5 bg-[#0e132b]/95 border-b border-[#e6c27a]/35 backdrop-blur-md flex flex-wrap items-center justify-between gap-2">
        {/* Left: Brand Title & Live MIDI Pill */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-display text-sm sm:text-base font-black text-[#fcd34d] flex items-center gap-1.5 whitespace-nowrap">
            <span>🎼</span>
            <span>魔法樂理劇場</span>
          </span>
          {(inputMode === 'midi' || liveMidiLabel) && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-950/80 border border-purple-400/50 text-[11px] font-mono font-bold text-purple-200">
              <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
              <span>🎹 {liveMidiLabel ? `MIDI ${liveMidiLabel}` : 'MIDI 就緒'}</span>
            </span>
          )}
        </div>

        {/* Center: Compact 6-Unit Pill Switcher (Desktop/iPad) & Select Dropdown (Mobile) */}
        <div className="flex items-center gap-2 flex-1 justify-end md:justify-center min-w-0">
          {/* Mobile compact dropdown */}
          <select
            aria-label="切換樂理單元"
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value as TheorySubTab)}
            className="md:hidden bg-[#171e42] text-[#fcd34d] border border-[#e6c27a]/50 rounded-xl px-2.5 py-1 text-xs font-black outline-none"
          >
            {theoryTabs.map((t) => (
              <option key={t.id} value={t.id}>
                {t.icon} {t.shortLabel}
              </option>
            ))}
          </select>

          {/* Tablet/Desktop compact pill bar */}
          <nav className="hidden md:flex items-center gap-1 bg-[#171e42]/80 p-1 rounded-2xl border border-[#e6c27a]/30 overflow-x-auto">
            {theoryTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 lg:px-3 py-1 rounded-xl font-black text-xs transition-all flex items-center gap-1 whitespace-nowrap active:scale-95 ${
                  activeTab === tab.id
                    ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] shadow-sm'
                    : 'text-[#fffbf2]/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.shortLabel}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Right: Quiz Score & Streak Badge */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('quiz')}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#171e42] border border-[#e6c27a]/35 text-[11px] sm:text-xs font-black text-[#e6c27a] hover:bg-[#1f2854] transition"
            title="前往樂理闖關測驗"
          >
            <span>⭐ {quizScore}</span>
            {quizStreak > 0 && <span className="text-amber-300">· 🔥{quizStreak}</span>}
          </button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-3 pt-3 md:px-5 md:pt-4">

      {/* ============================================================== */}
      {/* Tab 1: Grand Staff & Overview (大譜表與中央 C 宇宙) */}
      {/* ============================================================== */}
      {activeTab === 'overview' && (
        <div className="flex flex-col gap-4 text-left">
          <div className="ivory-card rounded-3xl p-4 md:p-5 shadow-md flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">🌌</span>
                <div>
                  <h2 className="text-base md:text-lg font-black text-amber-950">
                    大譜表 (The Grand Staff)：高音右手 + 低音左手 + 中央 C 彩虹橋
                  </h2>
                </div>
              </div>
              {selectedStaffNote && (
                <span className="text-xs font-black bg-amber-100 text-amber-950 border border-[#e6c27a] px-2.5 py-1 rounded-xl font-mono">
                  已選：{selectedStaffNote.noteName} ({selectedStaffNote.solfege}) · {selectedStaffNote.positionLabel}
                </span>
              )}
            </div>

            {/* Interactive Dynamic MusicStaffComponent for Grand Staff */}
            <MusicStaffComponent
              clef="grand"
              title="🌟 互動大譜表 (The Grand Staff)"
              subtitle="點擊譜面音符或彈奏外接 MIDI 鍵盤，即時高亮五線譜與鋼琴琴鍵！"
              selectedMidi={selectedGrandMidi}
              onNoteClick={(note) => {
                setSelectedGrandMidi(note.midiNote);
                setSelectedStaffNote(note);
              }}
            />
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* Tab 2: Beats & Note Values (拍子與時值、四分之一拍與二分之一拍) */}
      {/* ============================================================== */}
      {activeTab === 'beats' && (
        <div className="flex flex-col gap-6 text-left">
          {/* Note Values Family Card - Bright & Cheerful */}
          <div className="ivory-card rounded-3xl p-6 md:p-8 shadow-md flex flex-col gap-6 text-slate-900">
            <div className="flex items-center justify-between flex-wrap gap-3 border-b-2 border-amber-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-100 rounded-2xl border border-[#e6c27a] shadow-xs flex items-center justify-center">
                  <QuarterNoteSvg size={38} color="#D97706" />
                </div>
                <div>
                  <h2 className="text-xl md:text-2xl font-black text-amber-950">
                    音符時值家族 (Note Values & Durations)
                  </h2>
                  <p className="text-base text-slate-700 font-bold mt-1">
                    音符就像不同大小的容器，決定了聲音持續多久的時間！
                  </p>
                </div>
              </div>
              <div className="text-sm bg-amber-100 border-2 border-[#e6c27a] text-amber-950 font-black px-4 py-1.5 rounded-full shadow-sm">
                以 4/4 拍為例
              </div>
            </div>

            {/* Note Types Grid (Including 1/2 beat & 1/4 beat explicitly explained) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Whole Note */}
              <div className="bg-amber-50/80 border-2 border-[#e6c27a] rounded-2xl p-5 flex flex-col justify-between shadow-sm hover:shadow-md transition">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-16 h-12 bg-amber-100 rounded-xl border border-[#e6c27a] flex items-center justify-center shadow-xs">
                      <WholeNoteSvg size={44} color="#D97706" />
                    </div>
                    <span className="px-3 py-1 rounded-full text-sm font-black bg-amber-200 text-amber-950">
                      4 拍
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-amber-950">全音符 (Whole Note)</h3>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed font-bold">
                    長相特徵：<strong>空心符頭，沒有符幹</strong>。<br />
                    口訣：「一、二、三、四」，像一顆圓滾滾的大麵包，吃四口才吃完！
                  </p>
                  <BeatDurationBar beats={4} colorClass="bg-amber-400" label="4 拍 (滿小節)" />
                </div>
                <button
                  onClick={() => pianoSynth.playPianoNote(60, 0.9, 2.5)}
                  className="mt-4 w-full py-2.5 bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-500 hover:to-orange-500 text-sm font-black text-slate-950 rounded-xl shadow-sm transition active:scale-95"
                >
                  聽長度 (4 拍) 🔊
                </button>
              </div>

              {/* Half Note */}
              <div className="bg-sky-50/80 border-2 border-sky-300 rounded-2xl p-5 flex flex-col justify-between shadow-sm hover:shadow-md transition">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-16 h-14 bg-sky-100 rounded-xl border border-sky-300 flex items-center justify-center shadow-xs">
                      <HalfNoteSvg size={48} color="#0284C7" />
                    </div>
                    <span className="px-3 py-1 rounded-full text-sm font-black bg-sky-200 text-sky-950">
                      2 拍
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-sky-950">二分音符 (Half Note)</h3>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed font-bold">
                    長相特徵：<strong>空心符頭，長出一條符幹</strong>。<br />
                    口訣：「一、二」，正好是全音符切一半的長度！
                  </p>
                  <BeatDurationBar beats={2} colorClass="bg-sky-400" label="2 拍 (佔半個小節)" />
                </div>
                <button
                  onClick={() => pianoSynth.playPianoNote(64, 0.9, 1.4)}
                  className="mt-4 w-full py-2.5 bg-gradient-to-r from-sky-400 to-blue-500 hover:from-sky-500 hover:to-blue-600 text-sm font-black text-white rounded-xl shadow-sm transition active:scale-95"
                >
                  聽長度 (2 拍) 🔊
                </button>
              </div>

              {/* Quarter Note */}
              <div className="bg-emerald-50/80 border-2 border-emerald-300 rounded-2xl p-5 flex flex-col justify-between shadow-sm hover:shadow-md transition">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-16 h-14 bg-emerald-100 rounded-xl border border-emerald-300 flex items-center justify-center shadow-xs">
                      <QuarterNoteSvg size={48} color="#059669" />
                    </div>
                    <span className="px-3 py-1 rounded-full text-sm font-black bg-emerald-200 text-emerald-950">
                      1 拍
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-emerald-950">四分音符 (Quarter Note)</h3>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed font-bold">
                    長相特徵：<strong>實心黑符頭，有符幹</strong>。<br />
                    口訣：「嗒！」，像心跳或走路的每一步，最標準的一拍！
                  </p>
                  <BeatDurationBar beats={1} colorClass="bg-emerald-400" label="1 拍 (標準基準拍)" />
                </div>
                <button
                  onClick={() => pianoSynth.playPianoNote(67, 0.9, 0.7)}
                  className="mt-4 w-full py-2.5 bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-500 hover:to-teal-600 text-sm font-black text-white rounded-xl shadow-sm transition active:scale-95"
                >
                  聽長度 (1 拍) 🔊
                </button>
              </div>

              {/* Eighth Note (1/2 beat) */}
              <div className="bg-pink-50/80 border-3 border-pink-300 rounded-2xl p-5 flex flex-col justify-between shadow-md">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="px-3 py-1.5 bg-pink-100 rounded-xl border border-pink-300 flex items-center justify-center gap-2 shadow-xs">
                      <EighthNoteSvg size={44} color="#DB2777" />
                      <span className="text-xs font-black text-pink-500">或</span>
                      <BeamedEighthNotesSvg size={40} color="#DB2777" />
                    </div>
                    <span className="px-3 py-1 rounded-full text-sm font-black bg-pink-200 text-pink-950">
                      ½ 拍 (二分之一拍)
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-pink-950 flex items-center gap-2">
                    <span>八分音符</span>
                    <span className="text-sm font-bold text-pink-600">(單符尾 / 連梁)</span>
                  </h3>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed font-bold">
                    長相特徵：<strong>實心黑符頭 + 符幹 + 單條小尾巴（或雙音符連梁）</strong>！<br />
                    口訣：「提、提」，速度比四分音符快一倍，<strong>兩個八分音符 = 1 個四分音符</strong>！
                  </p>
                  <BeatDurationBar beats={0.5} colorClass="bg-pink-400" label="½ 拍 (2個八分音符=1拍)" />
                </div>
                <button
                  onClick={() => {
                    pianoSynth.playPianoNote(60, 0.9, 0.35);
                    setTimeout(() => pianoSynth.playPianoNote(62, 0.9, 0.35), 350);
                  }}
                  className="mt-4 w-full py-2.5 bg-gradient-to-r from-pink-400 to-rose-500 hover:from-pink-500 hover:to-rose-600 text-sm font-black text-white rounded-xl shadow-md transition active:scale-95"
                >
                  聽兩個八分音符 (各 ½ 拍) 🔊
                </button>
              </div>

              {/* Sixteenth Note (1/4 beat) */}
              <div className="bg-teal-50/80 border-3 border-teal-300 rounded-2xl p-5 flex flex-col justify-between shadow-md">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="px-2.5 py-1.5 bg-teal-100 rounded-xl border border-teal-300 flex items-center justify-center gap-1.5 shadow-xs">
                      <SixteenthNoteSvg size={44} color="#0D9488" />
                      <span className="text-xs font-black text-teal-500">或</span>
                      <BeamedSixteenthNotesSvg size={38} color="#0D9488" />
                    </div>
                    <span className="px-3 py-1 rounded-full text-sm font-black bg-teal-200 text-teal-950">
                      ¼ 拍 (四分之一拍)
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-teal-950 flex items-center gap-2">
                    <span>十六分音符</span>
                    <span className="text-sm font-bold text-teal-600">(雙符尾 / 雙連梁)</span>
                  </h3>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed font-bold">
                    長相特徵：<strong>實心黑符頭 + 符幹 + 兩條平行尾巴（雙符尾）</strong>！<br />
                    口訣：「嘀哩哩哩」，像小鳥急速拍翅膀，<strong>四個十六分音符 = 1 個四分音符</strong>！
                  </p>
                  <BeatDurationBar beats={0.25} colorClass="bg-teal-400" label="¼ 拍 (4個十六分音符=1拍)" />
                </div>
                <button
                  onClick={() => {
                    [0, 180, 360, 540].forEach((delay, idx) => {
                      setTimeout(() => pianoSynth.playPianoNote(60 + idx * 2, 0.9, 0.2), delay);
                    });
                  }}
                  className="mt-4 w-full py-2.5 bg-gradient-to-r from-teal-400 to-emerald-500 hover:from-teal-500 hover:to-emerald-600 text-sm font-black text-white rounded-xl shadow-md transition active:scale-95"
                >
                  聽四個十六分音符 (各 ¼ 拍) 🔊
                </button>
              </div>

              {/* Dotted Notes */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between hover:border-purple-400/60 transition shadow-sm">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-16 h-14 bg-purple-900/60 rounded-xl border border-purple-500/40 flex items-center justify-center shadow-xs">
                      <DottedHalfNoteSvg size={48} color="#C084FC" />
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-purple-500/20 text-purple-300 border border-purple-400/40">
                      附點 +50%
                    </span>
                  </div>
                  <h3 className="text-base font-black text-white">附點家族 (Dotted Notes)</h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    附點是什麼？<strong>附點增加前面音符時值的一半！</strong><br />
                    • 附點二分音符 = 2拍 + 1拍 = <strong>3 拍</strong><br />
                    • 附點四分音符 = 1拍 + 半拍 = <strong>1.5 拍</strong>
                  </p>
                  <BeatDurationBar beats={3} colorClass="bg-purple-500" label="3 拍 (2拍 + 1拍)" />
                </div>
                <button
                  onClick={() => pianoSynth.playPianoNote(67, 0.9, 1.9)}
                  className="mt-3 w-full py-1.5 bg-slate-900 hover:bg-slate-800 text-xs font-bold text-purple-300 rounded-xl border border-slate-700 transition"
                >
                  聽附點二分音符 (3 拍) 🔊
                </button>
              </div>
            </div>
          </div>

          {/* Rest Symbols Family Card (休止符家族：靜音也是音樂的一種魔法) */}
          <div className="ivory-card rounded-3xl p-6 md:p-8 shadow-md flex flex-col gap-6 text-slate-900">
            <div className="flex items-center justify-between flex-wrap gap-3 border-b-2 border-amber-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-100 rounded-2xl border border-indigo-300 shadow-xs flex items-center justify-center">
                  <QuarterRestSvg size={36} color="#4338CA" />
                </div>
                <div>
                  <h2 className="text-xl md:text-2xl font-black text-amber-950">
                    休止符家族 (Musical Rest Symbols)
                  </h2>
                  <p className="text-base text-slate-700 font-bold mt-1">
                    音樂裡的「安靜休息」！休止符代表該拍子內完全保持安靜、不彈奏任何聲音。
                  </p>
                </div>
              </div>
              <div className="text-sm bg-indigo-100 border-2 border-indigo-300 text-indigo-950 font-black px-4 py-1.5 rounded-full shadow-sm">
                安靜魔法 🤫
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Whole Rest */}
              <div className="bg-amber-50/80 border-2 border-[#e6c27a] rounded-2xl p-4 flex flex-col items-center text-center shadow-xs">
                <div className="w-20 h-14 bg-white rounded-xl border border-[#e6c27a] flex items-center justify-center mb-2 shadow-xs">
                  <WholeRestSvg size={44} color="#D97706" />
                </div>
                <h4 className="text-base font-black text-amber-950">全休止符</h4>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-200 text-amber-950 mt-1">
                  休息 4 拍
                </span>
                <p className="text-xs text-slate-600 mt-2 font-bold leading-relaxed">
                  像帽子倒掛在第 4 線下方！代表整個小節都完全保持安靜。
                </p>
              </div>

              {/* Half Rest */}
              <div className="bg-sky-50/80 border-2 border-sky-300 rounded-2xl p-4 flex flex-col items-center text-center shadow-xs">
                <div className="w-20 h-14 bg-white rounded-xl border border-sky-300 flex items-center justify-center mb-2 shadow-xs">
                  <HalfRestSvg size={44} color="#0284C7" />
                </div>
                <h4 className="text-base font-black text-sky-950">二分休止符</h4>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-sky-200 text-sky-950 mt-1">
                  休息 2 拍
                </span>
                <p className="text-xs text-slate-600 mt-2 font-bold leading-relaxed">
                  像一頂禮帽端坐在第 3 線上方！代表安靜休息 2 拍。
                </p>
              </div>

              {/* Quarter Rest */}
              <div className="bg-emerald-50/80 border-2 border-emerald-300 rounded-2xl p-4 flex flex-col items-center text-center shadow-xs">
                <div className="w-20 h-16 bg-white rounded-xl border border-emerald-300 flex items-center justify-center mb-2 shadow-xs">
                  <QuarterRestSvg size={40} color="#059669" />
                </div>
                <h4 className="text-base font-black text-emerald-950">四分休止符</h4>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-200 text-emerald-950 mt-1">
                  休息 1 拍
                </span>
                <p className="text-xs text-slate-600 mt-2 font-bold leading-relaxed">
                  帥氣的閃電形符號！是最常見的 1 拍休息標記。
                </p>
              </div>

              {/* Eighth Rest */}
              <div className="bg-pink-50/80 border-2 border-pink-300 rounded-2xl p-4 flex flex-col items-center text-center shadow-xs">
                <div className="w-20 h-16 bg-white rounded-xl border border-pink-300 flex items-center justify-center mb-2 shadow-xs">
                  <EighthRestSvg size={38} color="#DB2777" />
                </div>
                <h4 className="text-base font-black text-pink-950">八分休止符</h4>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-pink-200 text-pink-950 mt-1">
                  休息 ½ 拍
                </span>
                <p className="text-xs text-slate-600 mt-2 font-bold leading-relaxed">
                  像數字「7」頂端帶小圓點！代表短暫安靜半拍。
                </p>
              </div>
            </div>
          </div>

          {/* Accidentals Family Card (變音記號家族：升、降、本位記號) */}
          <div className="ivory-card rounded-3xl p-6 md:p-8 shadow-md flex flex-col gap-6 text-slate-900">
            <div className="flex items-center justify-between flex-wrap gap-3 border-b-2 border-amber-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-2xl border border-purple-300 shadow-xs flex items-center justify-center">
                  <SharpSvg size={32} color="#7C3AED" />
                </div>
                <div>
                  <h2 className="text-xl md:text-2xl font-black text-amber-950">
                    變音記號家族 (Accidentals: ♯ ♭ ♮)
                  </h2>
                  <p className="text-base text-slate-700 font-bold mt-1">
                    改變鋼琴琴鍵音高半音的魔法符號！讓音樂色彩更加豐富生動。
                  </p>
                </div>
              </div>
              <div className="text-sm bg-purple-100 border-2 border-purple-300 text-purple-950 font-black px-4 py-1.5 rounded-full shadow-sm">
                半音變奏 🎹
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {/* Sharp */}
              <div className="bg-purple-50/80 border-2 border-purple-300 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-16 h-14 bg-white rounded-xl border border-purple-300 flex items-center justify-center shadow-xs">
                      <SharpSvg size={36} color="#7C3AED" />
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-black bg-purple-200 text-purple-950">
                      + 半音 (升高)
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-purple-950">升記號 (Sharp ♯)</h3>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed font-bold">
                    長相特徵：像井字號，橫線微微往右上傾斜。<br />
                    作用：將原本的音符<strong>往右移一格半音</strong>（通常彈奏右上方黑鍵）！
                  </p>
                </div>
                <button
                  onClick={() => pianoSynth.playPianoNote(61, 0.9, 1.2)}
                  className="mt-4 w-full py-2 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-xs font-black text-white rounded-xl shadow-xs transition active:scale-95"
                >
                  聽 C# (升 Do) 🔊
                </button>
              </div>

              {/* Flat */}
              <div className="bg-rose-50/80 border-2 border-rose-300 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-16 h-14 bg-white rounded-xl border border-rose-300 flex items-center justify-center shadow-xs">
                      <FlatSvg size={36} color="#E11D48" />
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-black bg-rose-200 text-rose-950">
                      - 半音 (降低)
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-rose-950">降記號 (Flat ♭)</h3>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed font-bold">
                    長相特徵：像小寫字母 b，右下肚子圓鼓鼓。<br />
                    作用：將原本的音符<strong>往左移一格半音</strong>（通常彈奏左上方黑鍵）！
                  </p>
                </div>
                <button
                  onClick={() => pianoSynth.playPianoNote(63, 0.9, 1.2)}
                  className="mt-4 w-full py-2 bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-xs font-black text-white rounded-xl shadow-xs transition active:scale-95"
                >
                  聽 Eb (降 Mi) 🔊
                </button>
              </div>

              {/* Natural */}
              <div className="bg-amber-50/80 border-2 border-[#e6c27a] rounded-2xl p-5 flex flex-col justify-between shadow-xs">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-16 h-14 bg-white rounded-xl border border-[#e6c27a] flex items-center justify-center shadow-xs">
                      <NaturalSvg size={36} color="#D97706" />
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-black bg-amber-200 text-amber-950">
                      還原原音
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-amber-950">本位記號 (Natural ♮)</h3>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed font-bold">
                    長相特徵：雙邊折線方框結構。<br />
                    作用：<strong>取消升記號或降記號的魔法</strong>，立即還原彈奏原本的白鍵！
                  </p>
                </div>
                <button
                  onClick={() => pianoSynth.playPianoNote(64, 0.9, 1.2)}
                  className="mt-4 w-full py-2 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600 text-xs font-black text-slate-950 rounded-xl shadow-xs transition active:scale-95"
                >
                  聽 E (本位 Mi) 🔊
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Rhythm Metronome & Beat Box */}
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border-2 border-amber-400/60 rounded-3xl p-6 shadow-xl flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 font-black text-xl flex items-center justify-center">
                  ⏱️
                </span>
                <div>
                  <h3 className="text-base md:text-lg font-black text-white">
                    節拍機打拍小試煉 (Rhythm Beat Trainer)
                  </h3>
                  <p className="text-xs text-amber-200">
                    選好拍號，啟動節拍機，跟著小狐狸一起拍手感受拍點！
                  </p>
                </div>
              </div>

              {/* Time signature pills */}
              <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                {([4, 3, 2] as const).map((ts) => (
                  <button
                    key={ts}
                    onClick={() => {
                      setTimeSignatureMode(ts);
                      setActiveBeat(0);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-black transition ${
                      timeSignatureMode === ts
                        ? 'bg-amber-400 text-slate-950 shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {ts}/4 拍
                  </button>
                ))}
              </div>
            </div>

            {/* Visual Beat Balls */}
            <div className="flex items-center justify-center gap-4 py-4">
              {Array.from({ length: timeSignatureMode }).map((_, idx) => {
                const isActive = activeBeat === idx && isPlayingBeat;
                const isStrong = idx === 0;

                return (
                  <div
                    key={idx}
                    className={`w-16 h-16 md:w-20 md:h-20 rounded-2xl flex flex-col items-center justify-center border-2 transition-all duration-150 transform ${
                      isActive
                        ? isStrong
                          ? 'bg-amber-400 border-white text-slate-950 scale-115 shadow-2xl drop-shadow-[0_0_15px_rgba(245,158,11,0.8)]'
                          : 'bg-blue-500 border-white text-white scale-110 shadow-xl'
                        : isStrong
                        ? 'bg-amber-950/40 border-amber-500/40 text-amber-300'
                        : 'bg-slate-900 border-slate-800 text-slate-500'
                    }`}
                  >
                    <span className="text-xl md:text-2xl font-black">
                      第 {idx + 1} 拍
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      {isStrong ? '強拍 (咚!)' : idx === 2 && timeSignatureMode === 4 ? '次強拍' : '弱拍 (嗒)'}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Metronome Control Row */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80 pt-3">
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400 font-bold">速度 (BPM): {bpm}</span>
                <input
                  type="range"
                  min="50"
                  max="140"
                  value={bpm}
                  onChange={(e) => setBpm(Number(e.target.value))}
                  className="accent-amber-400 w-32 cursor-pointer"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsPlayingBeat(!isPlayingBeat)}
                  className={`px-5 py-2 rounded-xl text-xs md:text-sm font-black transition-all shadow-lg flex items-center gap-2 ${
                    isPlayingBeat
                      ? 'bg-rose-500 hover:bg-rose-600 text-white animate-pulse'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  }`}
                >
                  <span>{isPlayingBeat ? '⏹ 停止打拍' : '▶ 啟動節拍機'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* Tab 3: Treble Clef in Depth (高音譜表深度解說 + 輔助五線譜) */}
      {/* ============================================================== */}
      {activeTab === 'treble' && (
        <div className="flex flex-col gap-4 text-left">
          <div className="ivory-card rounded-3xl p-4 md:p-5 shadow-md flex flex-col gap-4 text-slate-900">
            <div className="flex items-center gap-3 pb-2 border-b border-amber-200/80">
              <div className="p-1.5 bg-amber-100 rounded-xl border border-[#e6c27a] shadow-xs flex items-center justify-center shrink-0">
                <TrebleClefSvg size={32} color="#D97706" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base md:text-lg font-black text-amber-950">
                  高音五線譜 (Treble Staff / G 譜號)
                </h2>
                <p className="text-xs md:text-sm text-slate-600 font-bold truncate">
                  由下往上數 5 條線、4 個間，點擊譜面或彈奏 MIDI 鍵盤即時試聽對照！
                </p>
              </div>
            </div>

            {/* Interactive SVG Five-Line Treble Staff using MusicStaffComponent */}
            <MusicStaffComponent
              clef="treble"
              title="🌸 互動高音五線譜 (Treble Staff / G 譜號)"
              subtitle="起筆圍繞在第 2 線 (G4 / Sol)！點擊音符聆聽音高並同步對照下方鋼琴琴鍵"
              highlightLine={trebleHighlightLine}
              highlightSpace={trebleHighlightSpace}
              selectedMidi={selectedTrebleMidi}
              onNoteClick={(note) => {
                setSelectedTrebleMidi(note.midiNote);
                if (note.lineOrSpace === 'line') {
                  setTrebleHighlightLine(note.indexNum);
                  setTrebleHighlightSpace(undefined);
                } else {
                  setTrebleHighlightSpace(note.indexNum);
                  setTrebleHighlightLine(undefined);
                }
              }}
            />

            {/* Treble Formula Mnemonic Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Lines Mnemonic */}
              <div className="bg-amber-50/80 border-2 border-[#e6c27a] rounded-2xl p-5 flex flex-col gap-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-base font-black text-amber-950">
                    🎵 五條線上的音 (Lines: E - G - B - D - F)
                  </span>
                  <span className="text-xs bg-amber-200 text-amber-950 px-2.5 py-1 rounded-full font-black">
                    點擊高亮五線譜
                  </span>
                </div>
                <div className="flex items-center justify-between text-center gap-2">
                  {[
                    { lineNum: 1, label: '第 1 線', note: 'E4', sol: 'Mi', midi: 64 },
                    { lineNum: 2, label: '第 2 線', note: 'G4', sol: 'Sol', midi: 67 },
                    { lineNum: 3, label: '第 3 線', note: 'B4', sol: 'Ti', midi: 71 },
                    { lineNum: 4, label: '第 4 線', note: 'D5', sol: 'Re', midi: 74 },
                    { lineNum: 5, label: '第 5 線', note: 'F5', sol: 'Fa', midi: 77 },
                  ].map((item) => (
                    <button
                      key={item.label}
                      onClick={() => {
                        setTrebleHighlightLine(item.lineNum);
                        setTrebleHighlightSpace(undefined);
                        setSelectedTrebleMidi(item.midi);
                        pianoSynth.playPianoNote(item.midi, 0.9, 0.7);
                      }}
                      className={`flex-1 p-3 rounded-2xl transition flex flex-col items-center border-2 active:scale-95 shadow-sm ${
                        trebleHighlightLine === item.lineNum
                          ? 'bg-amber-400 border-white text-slate-950 shadow-md scale-105'
                          : 'bg-white hover:bg-amber-100 border-amber-200 text-slate-900'
                      }`}
                    >
                      <span className="text-xs text-slate-600 font-black">{item.label}</span>
                      <span className="text-lg font-black text-slate-950 mt-0.5">{item.note}</span>
                      <span className="text-sm text-blue-700 font-black">{item.sol}</span>
                    </button>
                  ))}
                </div>
                <p className="text-sm text-slate-700 mt-1 leading-relaxed font-bold">
                  💡 記憶口訣：<strong>Every Good Boy Does Fine</strong> (每個好男孩都表現好) 或「米-索-西-來-發」！第 2 線是 G 譜號起筆中心！
                </p>
              </div>

              {/* Spaces Mnemonic */}
              <div className="bg-sky-50/80 border-2 border-sky-300 rounded-2xl p-5 flex flex-col gap-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-base font-black text-sky-950">
                    🎶 四個間裡的音 (Spaces: F - A - C - E)
                  </span>
                  <span className="text-xs bg-sky-200 text-sky-950 px-2.5 py-1 rounded-full font-black">
                    點擊高亮五線譜
                  </span>
                </div>
                <div className="flex items-center justify-between text-center gap-2">
                  {[
                    { spaceNum: 1, label: '第 1 間', note: 'F4', sol: 'Fa', midi: 65 },
                    { spaceNum: 2, label: '第 2 間', note: 'A4', sol: 'La', midi: 69 },
                    { spaceNum: 3, label: '第 3 間', note: 'C5', sol: 'Do', midi: 72 },
                    { spaceNum: 4, label: '第 4 間', note: 'E5', sol: 'Mi', midi: 76 },
                  ].map((item) => (
                    <button
                      key={item.label}
                      onClick={() => {
                        setTrebleHighlightSpace(item.spaceNum);
                        setTrebleHighlightLine(undefined);
                        setSelectedTrebleMidi(item.midi);
                        pianoSynth.playPianoNote(item.midi, 0.9, 0.7);
                      }}
                      className={`flex-1 p-3 rounded-2xl transition flex flex-col items-center border-2 active:scale-95 shadow-sm ${
                        trebleHighlightSpace === item.spaceNum
                          ? 'bg-sky-400 border-white text-slate-950 shadow-md scale-105'
                          : 'bg-white hover:bg-sky-100 border-sky-200 text-slate-900'
                      }`}
                    >
                      <span className="text-xs text-slate-600 font-black">{item.label}</span>
                      <span className="text-lg font-black text-slate-950 mt-0.5">{item.note}</span>
                      <span className="text-sm text-blue-700 font-black">{item.sol}</span>
                    </button>
                  ))}
                </div>
                <p className="text-sm text-slate-700 mt-1 leading-relaxed font-bold">
                  💡 記憶口訣：四個間正好拼成英文字 <strong>F-A-C-E (臉龐 Face)</strong>，由下往上一目了然！
                </p>
              </div>
            </div>

            {/* Origin Story */}
            <div className="bg-amber-100/70 border-2 border-[#e6c27a] rounded-2xl p-5 text-sm md:text-base text-amber-950 font-bold flex items-start gap-3 shadow-sm">
              <span className="text-3xl shrink-0">📖</span>
              <div>
                <strong className="text-amber-950 font-black">高音譜號（G譜號）的小故事：</strong>
                高音譜號長得像華麗的花體字母「G」。數百年前的音樂家寫譜時，隨手畫個花體 G 圍繞在第二線，標示「這裡是 G 音！」，久而久之就演變成了今天大家看到的漂亮高音譜號！
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* Tab 4: Bass Clef in Depth (低音譜表深度解說 + 輔助五線譜) */}
      {/* ============================================================== */}
      {activeTab === 'bass' && (
        <div className="flex flex-col gap-4 text-left">
          <div className="ivory-card rounded-3xl p-4 md:p-5 shadow-md flex flex-col gap-4 text-slate-900">
            <div className="flex items-center gap-3 pb-2 border-b border-amber-200/80">
              <div className="p-1.5 bg-purple-100 rounded-xl border border-purple-300 shadow-xs flex items-center justify-center shrink-0">
                <BassClefSvg size={30} color="#7C3AED" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base md:text-lg font-black text-amber-950">
                  低音五線譜 (Bass Staff / F 譜號)
                </h2>
                <p className="text-xs md:text-sm text-slate-600 font-bold truncate">
                  左手低音伴奏好夥伴，兩顆圓點夾住第 4 線 Fa (F3)！
                </p>
              </div>
            </div>

            {/* Interactive SVG Five-Line Bass Staff using MusicStaffComponent */}
            <MusicStaffComponent
              clef="bass"
              title="🐻 互動低音五線譜 (Bass Staff / F 譜號)"
              subtitle="兩顆圓點夾住第 4 線 (F3 / Fa)！左手低音伴奏必備，點擊音符即時彈奏對照鍵盤"
              highlightLine={bassHighlightLine}
              highlightSpace={bassHighlightSpace}
              selectedMidi={selectedBassMidi}
              onNoteClick={(note) => {
                setSelectedBassMidi(note.midiNote);
                if (note.lineOrSpace === 'line') {
                  setBassHighlightLine(note.indexNum);
                  setBassHighlightSpace(undefined);
                } else {
                  setBassHighlightSpace(note.indexNum);
                  setBassHighlightLine(undefined);
                }
              }}
            />

            {/* Bass Formula Mnemonic Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Lines Mnemonic */}
              <div className="bg-purple-50/80 border-2 border-purple-300 rounded-2xl p-5 flex flex-col gap-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-base font-black text-purple-950">
                    🎵 五條線上的音 (Lines: G - B - D - F - A)
                  </span>
                  <span className="text-xs bg-purple-200 text-purple-950 px-2.5 py-1 rounded-full font-black">
                    點擊高亮五線譜
                  </span>
                </div>
                <div className="flex items-center justify-between text-center gap-2">
                  {[
                    { lineNum: 1, label: '第 1 線', note: 'G2', sol: 'Sol', midi: 43 },
                    { lineNum: 2, label: '第 2 線', note: 'B2', sol: 'Ti', midi: 47 },
                    { lineNum: 3, label: '第 3 線', note: 'D3', sol: 'Re', midi: 50 },
                    { lineNum: 4, label: '第 4 線', note: 'F3', sol: 'Fa', midi: 53 },
                    { lineNum: 5, label: '第 5 線', note: 'A3', sol: 'La', midi: 57 },
                  ].map((item) => (
                    <button
                      key={item.label}
                      onClick={() => {
                        setBassHighlightLine(item.lineNum);
                        setBassHighlightSpace(undefined);
                        setSelectedBassMidi(item.midi);
                        pianoSynth.playPianoNote(item.midi, 0.9, 0.7);
                      }}
                      className={`flex-1 p-3 rounded-2xl transition flex flex-col items-center border-2 active:scale-95 shadow-sm ${
                        bassHighlightLine === item.lineNum
                          ? 'bg-purple-400 border-white text-slate-950 shadow-md scale-105'
                          : 'bg-white hover:bg-purple-100 border-purple-200 text-slate-900'
                      }`}
                    >
                      <span className="text-xs text-slate-600 font-black">{item.label}</span>
                      <span className="text-lg font-black text-slate-950 mt-0.5">{item.note}</span>
                      <span className="text-sm text-purple-700 font-black">{item.sol}</span>
                    </button>
                  ))}
                </div>
                <p className="text-sm text-slate-700 mt-1 leading-relaxed font-bold">
                  💡 記憶口訣：<strong>Good Boys Do Fine Always</strong> (好男孩永遠都很棒)！第四線被兩點夾住，就是 Fa (F3)！
                </p>
              </div>

              {/* Spaces Mnemonic */}
              <div className="bg-amber-50/80 border-2 border-[#e6c27a] rounded-2xl p-5 flex flex-col gap-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-base font-black text-amber-950">
                    🎶 四個間裡的音 (Spaces: A - C - E - G)
                  </span>
                  <span className="text-xs bg-amber-200 text-amber-950 px-2.5 py-1 rounded-full font-black">
                    點擊高亮五線譜
                  </span>
                </div>
                <div className="flex items-center justify-between text-center gap-2">
                  {[
                    { spaceNum: 1, label: '第 1 間', note: 'A2', sol: 'La', midi: 45 },
                    { spaceNum: 2, label: '第 2 間', note: 'C3', sol: 'Do', midi: 48 },
                    { spaceNum: 3, label: '第 3 間', note: 'E3', sol: 'Mi', midi: 52 },
                    { spaceNum: 4, label: '第 4 間', note: 'G3', sol: 'Sol', midi: 55 },
                  ].map((item) => (
                    <button
                      key={item.label}
                      onClick={() => {
                        setBassHighlightSpace(item.spaceNum);
                        setBassHighlightLine(undefined);
                        setSelectedBassMidi(item.midi);
                        pianoSynth.playPianoNote(item.midi, 0.9, 0.7);
                      }}
                      className={`flex-1 p-3 rounded-2xl transition flex flex-col items-center border-2 active:scale-95 shadow-sm ${
                        bassHighlightSpace === item.spaceNum
                          ? 'bg-amber-400 border-white text-slate-950 shadow-md scale-105'
                          : 'bg-white hover:bg-amber-100 border-amber-200 text-slate-900'
                      }`}
                    >
                      <span className="text-xs text-slate-600 font-black">{item.label}</span>
                      <span className="text-lg font-black text-slate-950 mt-0.5">{item.note}</span>
                      <span className="text-sm text-purple-700 font-black">{item.sol}</span>
                    </button>
                  ))}
                </div>
                <p className="text-sm text-slate-700 mt-1 leading-relaxed font-bold">
                  💡 記憶口訣：<strong>All Cows Eat Grass</strong> (所有的乳牛都吃草)！
                </p>
              </div>
            </div>

            {/* Origin Story */}
            <div className="bg-purple-100/70 border-2 border-purple-300 rounded-2xl p-5 text-sm md:text-base text-purple-950 font-bold flex items-start gap-3 shadow-sm">
              <span className="text-3xl shrink-0">📖</span>
              <div>
                <strong className="text-purple-950 font-black">低音譜號（F譜號）的小故事：</strong>
                低音譜號由古體字母「F」演變而來。譜號的大弧線起筆在第四線，後方上下各有一顆小圓點，正好把第四線夾在中間，宣示這條線就是 F (Fa) 音！
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ============================================================== */}
      {/* Tab 5: Alto Clef in Depth (中音譜表深度解說 + 輔助五線譜) */}
      {/* ============================================================== */}
      {activeTab === 'alto' && (
        <div className="flex flex-col gap-4 text-left">
          <div className="ivory-card rounded-3xl p-4 md:p-5 shadow-md flex flex-col gap-4 text-slate-900">
            <div className="flex items-center gap-3 pb-2 border-b border-amber-200/80">
              <div className="p-1.5 bg-amber-100 rounded-xl border border-[#e6c27a] shadow-xs flex items-center justify-center shrink-0">
                <AltoClefSvg size={30} color="#D97706" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base md:text-lg font-black text-amber-950">
                  中音五線譜 (Alto Staff / C 譜號)
                </h2>
                <p className="text-xs md:text-sm text-slate-600 font-bold truncate">
                  中心凹口精準對準第 3 線 = 中央 C (C4)，點擊或彈奏 MIDI 即時對照！
                </p>
              </div>
            </div>

            {/* Interactive Dynamic MusicStaffComponent for Alto Staff */}
            <MusicStaffComponent
              clef="alto"
              title="🎻 互動中音五線譜 (Alto Staff / C 譜號)"
              subtitle="C 譜號中心凹口精準對齊第 3 線（中央 C4）！點擊音符即時發聲並同步對照琴鍵位置"
              selectedMidi={selectedAltoMidi}
              highlightLine={altoHighlightLine}
              onNoteClick={(note) => {
                setSelectedAltoMidi(note.midiNote);
                if (note.lineOrSpace === 'line') {
                  setAltoHighlightLine(note.indexNum);
                }
              }}
            />

            {/* Alto Clef Explanation Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-amber-50/80 border-2 border-[#e6c27a] rounded-2xl p-5 flex flex-col gap-3 shadow-sm">
                <span className="text-base font-black text-amber-950">
                  🎯 為什麼叫 C 譜號？核心解密
                </span>
                <p className="text-sm md:text-base text-slate-800 leading-relaxed font-bold">
                  C 譜號的符號形狀像兩個對稱的「C」字背靠背，中間有一個<strong>凹進去的箭頭缺口</strong>。<br />
                  這個缺口正正好好夾在五線譜的<strong>「第 3 線」</strong>上！因此在中音譜表中：<br />
                  <strong className="text-amber-900 text-lg block mt-1">第 3 線 = 中央 C (C4 / Do)！</strong>
                </p>
                <div className="bg-white p-3 rounded-xl border border-amber-200 text-sm text-amber-950 font-bold shadow-xs">
                  由中央 C 向上或向下推理：第 3 線是 Do，第 3 間是 Re，第 4 線是 Mi，第 4 間是 Fa，第 5 線是 Sol！
                </div>
              </div>

              <div className="bg-sky-50/80 border-2 border-sky-300 rounded-2xl p-5 flex flex-col gap-3 shadow-sm">
                <span className="text-base font-black text-sky-950">
                  🎻 哪些樂器使用中音譜表？
                </span>
                <p className="text-sm md:text-base text-slate-800 leading-relaxed font-bold">
                  管弦樂團中的<strong>中提琴（Viola）</strong>是最著名的代表！中提琴的音域恰好介於小提琴（高音）與大提琴（低音）之間。<br />
                  如果用高音譜寫，會有很多下加線；如果用低音譜寫，會有許多上加線。因此使用中音譜表，常用音符正好舒適地落在五條線正中央！
                </p>
                <div className="flex items-center gap-2 mt-auto">
                  <span className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-950 font-black text-sm border border-[#e6c27a]">
                    🎻 中提琴專屬
                  </span>
                  <span className="px-3 py-1.5 rounded-xl bg-sky-100 text-sky-950 font-black text-sm border border-sky-300">
                    🎺 英國管 / 長號中音區
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* Tab 6: Interactive Quiz & Mini Challenge with Visual Staff */}
      {/* ============================================================== */}
      {activeTab === 'quiz' && (
        <div className="flex flex-col gap-6 text-left">
          <div className="ivory-card rounded-3xl p-6 md:p-8 shadow-md flex flex-col gap-6 text-slate-900">
            {/* Quiz Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-amber-200 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-4xl">🏆</span>
                <div>
                  <h2 className="text-xl md:text-2xl font-black text-amber-950">
                    樂理五線譜小大師通關挑戰 (Visual Staff Quiz)
                  </h2>
                  <p className="text-base text-slate-700 font-bold mt-1">
                    每道題目均配有<strong>輔助五線譜視覺圖解</strong>，讓小朋友看得清清楚楚、輕鬆判斷！
                  </p>
                </div>
              </div>

              {/* Score & Streak */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 bg-amber-100 border-2 border-[#e6c27a] px-4 py-2 rounded-2xl text-amber-950 font-black text-base shadow-sm">
                  <span>⭐ 總得分:</span>
                  <span className="text-blue-700">{quizScore} 題</span>
                </div>
                {quizStreak > 1 && (
                  <div className="flex items-center gap-1.5 bg-rose-500 text-white px-3.5 py-1.5 rounded-2xl font-black text-sm animate-bounce shadow-md">
                    <span>🔥 連對 {quizStreak} 題!</span>
                  </div>
                )}
              </div>
            </div>

            {/* Quiz Card */}
            <div className="bg-amber-50/70 border-2 border-[#e6c27a] rounded-3xl p-6 md:p-8 flex flex-col gap-5 shadow-sm">
              <div className="flex items-center justify-between text-sm md:text-base text-amber-950 font-black">
                <span>題目 {currentQuizIndex + 1} / {quizQuestions.length}</span>
                {currentQuiz.midiHint && (
                  <button
                    onClick={() => pianoSynth.playPianoNote(currentQuiz.midiHint, 0.9, 0.8)}
                    className="flex items-center gap-2 text-slate-950 bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-500 hover:to-orange-500 px-4 py-2 rounded-2xl border-2 border-white shadow-sm transition active:scale-95"
                  >
                    <span>🔊 聽題目提示琴音</span>
                  </button>
                )}
              </div>

              {/* Auxiliary Visual Five-Line Staff for Quiz Question */}
              <div className="flex flex-col gap-2.5 bg-white border-2 border-amber-200 rounded-2xl p-4 shadow-sm">
                <span className="text-sm font-black text-amber-900 flex items-center gap-1.5">
                  <span>👀 譜面圖解提示：</span>
                  <span>{currentQuiz.auxStaff.caption}</span>
                </span>
                <TheoryStaffInteractive
                  clef={currentQuiz.auxStaff.clef}
                  highlightLine={currentQuiz.auxStaff.highlightLine}
                  highlightSpace={currentQuiz.auxStaff.highlightSpace}
                  highlightMidi={currentQuiz.auxStaff.highlightMidi}
                  notes={currentQuiz.auxStaff.sampleNotes}
                  compact={true}
                  interactive={true}
                />
              </div>

              <h3 className="text-xl md:text-2xl font-black text-amber-950 leading-relaxed">
                {currentQuiz.question}
              </h3>

              {/* Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {currentQuiz.options.map((option, idx) => {
                  const isSelected = selectedAnswer === idx;
                  const isCorrectAnswer = idx === currentQuiz.correctIdx;

                  let btnStyle = 'bg-white border-2 border-amber-200 text-slate-900 hover:border-amber-400 hover:bg-amber-100/60 shadow-sm';
                  if (selectedAnswer !== null) {
                    if (isCorrectAnswer) {
                      btnStyle = 'bg-emerald-500 border-2 border-emerald-600 text-white font-black shadow-lg scale-[1.02]';
                    } else if (isSelected) {
                      btnStyle = 'bg-rose-500 border-2 border-rose-600 text-white font-black';
                    } else {
                      btnStyle = 'bg-white/50 border-slate-200 text-slate-400 opacity-60';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      disabled={selectedAnswer !== null}
                      onClick={() => handleAnswerQuiz(idx)}
                      className={`p-5 rounded-2xl border-2 text-left font-black text-base md:text-lg transition-all duration-200 flex items-center justify-between active:scale-95 ${btnStyle}`}
                    >
                      <span>{option}</span>
                      {selectedAnswer !== null && isCorrectAnswer && (
                        <span className="text-2xl">✅</span>
                      )}
                      {selectedAnswer !== null && isSelected && !isCorrectAnswer && (
                        <span className="text-2xl">❌</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Feedback and Explanation */}
              {selectedAnswer !== null && (
                <div className={`p-5 rounded-2xl border-2 flex flex-col gap-2.5 animate-fade-in ${
                  isAnswerCorrect
                    ? 'bg-emerald-100 border-emerald-300 text-emerald-950'
                    : 'bg-rose-100 border-rose-300 text-rose-950'
                }`}>
                  <div className="flex items-center gap-2 font-black text-base md:text-lg">
                    <span>{isAnswerCorrect ? '🎉 答對了！太厲害了！' : '💡 再接再厲！看五線譜小解說：'}</span>
                  </div>
                  <p className="text-sm md:text-base leading-relaxed font-bold">
                    {currentQuiz.explanation}
                  </p>
                  <div className="pt-2 flex justify-end">
                    <button
                      onClick={handleNextQuiz}
                      className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-base font-black rounded-2xl shadow-lg transition active:scale-95"
                    >
                      下一題 ➔
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Corner Fox Mentor */}
      <FoxPracticeCorner
        currentNoteIndex={quizScore}
        totalNotes={quizQuestions.length}
        comboStreak={quizStreak}
        consecutiveErrors={isAnswerCorrect === false ? 1 : 0}
        isNoteCorrect={isAnswerCorrect === true}
        isNoteWobbly={false}
        accuracyPercent={quizQuestions.length > 0 ? Math.round((quizScore / Math.max(1, currentQuizIndex + 1)) * 100) : 100}
        customMessage={
          activeTab === 'treble'
            ? '高音譜的第二線就是 G (Sol)！看著五線譜點點看各個音符吧！'
            : activeTab === 'bass'
            ? '低音譜兩點夾著第四線 Fa！低沉溫厚是左手的好夥伴！'
            : activeTab === 'alto'
            ? '中音譜是 C 譜號，中心凹口直直對準第三線中央 C！'
            : activeTab === 'overview'
            ? '中央 C4 就像大譜表的彩虹橋，右手彈高音、左手彈低音！'
            : undefined
        }
      />
      </div>
    </div>
  );
};
