import React, { useState, useEffect } from 'react';
import { DynamicKeyboard } from '../piano/DynamicKeyboard';
import { PitchMonitorBar } from '../piano/PitchMonitorBar';
import { micAdapter } from '../../audio/microphoneAdapter';
import { midiAdapter } from '../../audio/midiAdapter';
import { pianoSynth } from '../../audio/pianoSynthesizer';
import { InputMode, PianoNoteEvent } from '../../types/piano';
import { KaiCharacter } from '../mascot/KaiCharacter';
import { ScaleRecognitionModal } from '../modals/ScaleRecognitionModal';

interface FreePlayViewProps {
  inputMode: InputMode;
  className?: string;
}

const SCALE_NOTES = [
  { midi: 60, name: 'C4', solfege: 'Do', num: '1' },
  { midi: 62, name: 'D4', solfege: 'Re', num: '2' },
  { midi: 64, name: 'E4', solfege: 'Mi', num: '3' },
  { midi: 65, name: 'F4', solfege: 'Fa', num: '4' },
  { midi: 67, name: 'G4', solfege: 'Sol', num: '5' },
  { midi: 69, name: 'A4', solfege: 'La', num: '6' },
  { midi: 71, name: 'B4', solfege: 'Ti', num: '7' },
  { midi: 72, name: 'C5', solfege: '高音Do', num: '1̇' },
];

export const FreePlayView: React.FC<FreePlayViewProps> = ({
  inputMode,
  className = '',
}) => {
  const [detectedNote, setDetectedNote] = useState('');
  const [liveFreq, setLiveFreq] = useState(0);
  const [liveCents, setLiveCents] = useState(0);
  const [liveRms, setLiveRms] = useState(0);
  const [liveMidi, setLiveMidi] = useState<number | undefined>(undefined);
  const [noteHistory, setNoteHistory] = useState<string[]>([]);
  const [isMetronome, setIsMetronome] = useState(false);
  const [bpm, setBpm] = useState(80);

  const [isMicRunning, setIsMicRunning] = useState(micAdapter.getIsRunning());
  const [micError, setMicError] = useState<string | null>(null);
  const [showScaleModal, setShowScaleModal] = useState(false);
  const [isAboveThreshold, setIsAboveThreshold] = useState(false);
  const [noiseThreshold, setNoiseThreshold] = useState(micAdapter.getNoiseGateThreshold());

  useEffect(() => {
    setIsMicRunning(micAdapter.getIsRunning());
    setNoiseThreshold(micAdapter.getNoiseGateThreshold());
    const unsubStatus = micAdapter.subscribeStatus((st) => {
      setIsMicRunning(st.isListening);
      if (st.error) setMicError(st.error);
    });
    return unsubStatus;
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

  useEffect(() => {
    let unsubNote: (() => void) | undefined;
    let unsubPitch: (() => void) | undefined;

    const handleEvent = (ev: PianoNoteEvent) => {
      setLiveMidi(ev.midiNote);
      setDetectedNote(ev.noteName);
      setLiveFreq(ev.frequencyHz || 0);
      setLiveCents(ev.centsOff || 0);
      setNoteHistory((prev) => [ev.noteName, ...prev.slice(0, 11)]);

      setTimeout(() => setLiveMidi(undefined), 200);
    };

    if (inputMode === 'microphone') {
      unsubNote = micAdapter.subscribe(handleEvent);
      unsubPitch = micAdapter.subscribePitchMonitor?.((data) => {
        setLiveRms(data.rms);
        setIsAboveThreshold(!!data.isAboveThreshold);
        if (data.threshold !== undefined) {
          setNoiseThreshold(data.threshold);
        }
        if (data.frequency > 0) {
          setDetectedNote(data.noteName);
          setLiveFreq(data.frequency);
          setLiveCents(data.cents);
        }
      });
    } else if (inputMode === 'midi') {
      unsubNote = midiAdapter.subscribe(handleEvent);
    }

    return () => {
      unsubNote?.();
      unsubPitch?.();
    };
  }, [inputMode]);

  // Metronome
  useEffect(() => {
    if (!isMetronome) return;
    const interval = (60 / bpm) * 1000;
    let beat = 0;
    const timer = setInterval(() => {
      beat = (beat + 1) % 4;
      pianoSynth.playMetronomeTick(beat === 0);
    }, interval);

    return () => clearInterval(timer);
  }, [isMetronome, bpm]);

  return (
    <div className={`velvet-proscenium min-h-[calc(100vh-44px)] md:h-screen w-full px-2.5 pb-20 pt-2 md:px-4 md:pb-3 select-none flex flex-col md:overflow-hidden ${className}`}>
      <div className="mx-auto w-full max-w-[1380px] flex-1 min-h-0 flex flex-col justify-between gap-2.5">
        {/* Option B: Slim 48px Royal Theatre Top Bar (Replaces bulky header deck!) */}
        <div className="concert-ribbon flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-[#e6c27a] bg-[#171e42] shrink-0">
              <img
                src={`${import.meta.env.BASE_URL}images/kai/kai_play.png`}
                alt="Kai"
                className="w-full h-full object-cover object-top"
                draggable={false}
              />
            </div>
            <h2 className="font-display text-sm sm:text-base font-extrabold text-[#e6c27a] truncate">
              自由彈奏與音階調音
            </h2>
            {detectedNote && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-mono font-black text-xs">
                🎵 {detectedNote}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {inputMode === 'microphone' && !isMicRunning && (
              <button
                onClick={handleActivateMic}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black rounded-xl shadow-sm transition active:scale-95 whitespace-nowrap"
                title={micError || '點擊啟動麥克風聽琴'}
              >
                🎙️ 開啟聽琴
              </button>
            )}

            <button
              onClick={() => setShowScaleModal(true)}
              className="px-3 py-1.5 bg-[#171e42] hover:bg-[#1d2452] text-[#fde68a] border border-[#e6c27a]/55 text-xs font-black rounded-xl shadow-xs transition flex items-center gap-1.5 active:scale-95"
            >
              <span>🎵</span>
              <span>音階診斷室</span>
            </button>

            {/* Compact Metronome Control */}
            <div className="flex items-center gap-2 bg-[#0e132b]/80 px-2.5 py-1 rounded-xl border border-[#e6c27a]/40">
              <button
                onClick={() => setIsMetronome(!isMetronome)}
                className={`px-2 py-0.5 rounded-lg text-xs font-black transition ${
                  isMetronome ? 'bg-emerald-500 text-white' : 'bg-white/10 text-[#fffbf2]/85 hover:bg-white/20'
                }`}
              >
                ⏱️ {isMetronome ? '開' : '關'}
              </button>
              <span className="text-xs font-mono font-black text-[#fde68a]">{bpm}</span>
              <input
                type="range"
                min="50"
                max="140"
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-16 accent-amber-400 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Compact C Major Scale Step Ladder */}
        <div className="ivory-card rounded-2xl p-2.5 md:p-3 flex flex-col gap-1.5 shrink-0">
          <div className="flex items-center justify-between text-xs font-black text-amber-950 px-1">
            <span>🎹 C 大調音階即時發光階梯 (點擊或彈奏驗證)</span>
            <span className="text-amber-800 hidden sm:inline">
              {detectedNote ? `✨ Kai：你彈了 ${detectedNote}！音色真清脆！` : '✨ 彈彈看中央 C 或任意旋律吧！'}
            </span>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {SCALE_NOTES.map((s) => {
              const isTargetActive = liveMidi === s.midi || (liveMidi !== undefined && liveMidi % 12 === s.midi % 12);
              return (
                <div
                  key={s.name}
                  onClick={() => {
                    pianoSynth.playNote(s.midi, 0.8, 0.6);
                    setLiveMidi(s.midi);
                    setTimeout(() => setLiveMidi(undefined), 250);
                  }}
                  className={`py-2 px-1.5 rounded-xl border-2 flex flex-col items-center justify-center cursor-pointer transition-all active:scale-95 shadow-xs ${
                    isTargetActive
                      ? 'bg-gradient-to-t from-emerald-500 to-teal-400 border-white text-white scale-105 shadow-lg ring-3 ring-emerald-300'
                      : 'bg-gradient-to-b from-[#fffdf8] to-[#faf3e0] hover:brightness-98 border-[#e6c27a] text-[#1e1b3a] shadow-[0_3px_0_#d8b468]'
                  }`}
                >
                  <span className="text-sm md:text-base font-black leading-tight">{s.solfege}</span>
                  <span className="text-[11px] font-mono font-bold opacity-80">{s.name} · {s.num}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Compact Pitch Monitor + Recent Note History Side-by-Side Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 shrink-0 items-center">
          <div className="lg:col-span-2">
            <PitchMonitorBar
              currentDetectedNoteName={detectedNote}
              centsOff={liveCents}
              frequencyHz={liveFreq}
              rmsLevel={liveRms}
              isStable={true}
              isListening={inputMode === 'microphone' ? isMicRunning : true}
              onActivateMic={inputMode === 'microphone' ? handleActivateMic : undefined}
              noiseThreshold={noiseThreshold}
              isAboveThreshold={isAboveThreshold}
            />
          </div>

          <div className="ivory-card flex items-center gap-2 rounded-2xl px-3.5 py-2.5 overflow-x-auto shadow-sm">
            <span className="text-xs font-black text-amber-950 shrink-0">最近彈奏:</span>
            {noteHistory.length > 0 ? (
              noteHistory.slice(0, 6).map((n, idx) => (
                <span
                  key={`${n}-${idx}`}
                  className={`px-2.5 py-0.5 rounded-lg font-mono font-black text-xs shrink-0 ${
                    idx === 0
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white'
                      : 'bg-amber-100 text-amber-900 border border-amber-200'
                  }`}
                >
                  {n}
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-400 italic">尚無彈奏紀錄</span>
            )}
          </div>
        </div>

        {/* Enlarged Full-Width Interactive Piano Keyboard (Front & Center!) */}
        <div className="w-full mt-auto shrink-0">
          <DynamicKeyboard
            liveActiveMidiNote={liveMidi}
            showFingerNumbers={false}
            showRangeControls={true}
            onKeyPress={(m) => {
              setLiveMidi(m);
              setTimeout(() => setLiveMidi(undefined), 200);
            }}
          />
        </div>
      </div>

      {/* Scale Recognition Modal */}
      <ScaleRecognitionModal
        isOpen={showScaleModal}
        onClose={() => setShowScaleModal(false)}
      />
    </div>
  );
};

