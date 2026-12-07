import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  ShooterStage,
  ShooterNoteDefinition,
} from '../../data/staffShooterSongs';
import {
  ALL_80_SHOOTER_STAGES,
  ExtendedShooterStage,
} from '../../data/gameLibraryBridge';
import {
  getPieceStars,
  getRewardsSnapshot,
  recordGameCompletion,
  RecordGameCompletionResult,
  RewardsSnapshot,
  subscribeRewards,
} from '../../utils/musicianRewards';
import { InputMode, PianoNoteEvent } from '../../types/piano';
import { micAdapter } from '../../audio/microphoneAdapter';
import { midiAdapter } from '../../audio/midiAdapter';
import { pianoSynth } from '../../audio/pianoSynthesizer';
import { speechGuide } from '../../utils/speechGuide';
import { getStaffDiatonicStep, midiToSolfege } from '../../utils/musicMath';
import confetti from 'canvas-confetti';

interface StaffShooterViewProps {
  onBackToMap: () => void;
  inputMode?: InputMode;
  className?: string;
}

interface ActiveLaser {
  id: string;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number; // 0 to 1
  color: string;
  midiNote: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  radius: number;
  alpha: number;
  decay: number;
}

interface FloatingScore {
  id: string;
  text: string;
  x: number;
  y: number;
  alpha: number;
  color: string;
}

// Live note tracking in 60fps loop
interface ActiveMovingNote extends ShooterNoteDefinition {
  spawnTimeMs: number;
  currentHp: number;
  isDestroyed: boolean;
  isMissed: boolean;
  x: number;
  y: number;
  flashTimer: number; // for hit recoil flash
}

// Rainbow Pitch Color Scheme matching Kodaly / Orff method
const NOTE_PITCH_COLORS: Record<string, string> = {
  Do: '#EF4444', // Red
  Re: '#F97316', // Orange
  Mi: '#EAB308', // Yellow
  Fa: '#10B981', // Green
  Sol: '#0EA5E9', // Sky Blue
  La: '#6366F1', // Indigo
  Ti: '#A855F7', // Purple
};

export const StaffShooterView: React.FC<StaffShooterViewProps> = ({
  onBackToMap,
  inputMode: initialInputMode = 'microphone',
  className = '',
}) => {
  // 80-stage full library selection (50 songs + 30 chords/Hanon)
  const [currentStage, setCurrentStage] = useState<ExtendedShooterStage>(ALL_80_SHOOTER_STAGES[0]);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'song' | 'hanon'>('all');
  const [ageFilter, setAgeFilter] = useState<'all' | 4 | 5 | 6 | 7>('all');
  const [isSongMenuOpen, setIsSongMenuOpen] = useState<boolean>(false);
  const [isSongDropdownOpen, setIsSongDropdownOpen] = useState<boolean>(false);
  const songDropdownRef = useRef<HTMLDivElement>(null);

  // Musician Rewards & Progression state
  const [rewardsSnapshot, setRewardsSnapshot] = useState<RewardsSnapshot>(() => getRewardsSnapshot());
  const [lastRewardResult, setLastRewardResult] = useState<RecordGameCompletionResult | null>(null);
  const hasRecordedCompletionRef = useRef<boolean>(false);

  useEffect(() => {
    return subscribeRewards((snap) => setRewardsSnapshot(snap));
  }, []);

  const filteredStages = useMemo(() => {
    return ALL_80_SHOOTER_STAGES.filter((stg) => {
      if (categoryFilter !== 'all' && stg.sourceCategory !== categoryFilter) return false;
      if (ageFilter !== 'all' && stg.targetAge !== ageFilter) return false;
      return true;
    });
  }, [categoryFilter, ageFilter]);

  // Staff Magnification Scale ('standard' | 'large' | 'huge', default 'large')
  const [staffZoom, setStaffZoom] = useState<'standard' | 'large' | 'huge'>('large');

  // Outside click listener for song dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (songDropdownRef.current && !songDropdownRef.current.contains(event.target as Node)) {
        setIsSongDropdownOpen(false);
      }
    }
    if (isSongDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isSongDropdownOpen]);

  // Settings & Input
  const [activeInputMode, setActiveInputMode] = useState<InputMode | 'keyboard'>(initialInputMode);
  const [isMicRunning, setIsMicRunning] = useState<boolean>(micAdapter.getIsRunning());
  const [lastDetectedPitch, setLastDetectedPitch] = useState<string>('');

  // Game Engine State Machine
  // Game Engine State Machine ('GAMEOVER' added)
  const [gameState, setGameState] = useState<'IDLE' | 'COUNTDOWN' | 'PLAYING' | 'PAUSED' | 'FINISHED' | 'GAMEOVER'>('IDLE');
  const [countdownNumber, setCountdownNumber] = useState<number>(3);

  // Score & Performance State
  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [shieldHp, setShieldHp] = useState<number>(100);
  const shieldHpRef = useRef<number>(100);
  const [destroyedCount, setDestroyedCount] = useState<number>(0);
  const [missCount, setMissCount] = useState<number>(0);
  const [starsEarned, setStarsEarned] = useState<number>(3);

  // High Scores in localStorage
  const [highScores, setHighScores] = useState<Record<string, number>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = localStorage.getItem('staff_shooter_high_scores');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  // Time & Animation Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const gameStartTimeRef = useRef<number>(0);
  const pauseTimeRef = useRef<number>(0);
  const pausedDurationRef = useRef<number>(0);
  const animFrameRef = useRef<number>(0);

  // 60fps Loop Entities
  const notesStateRef = useRef<ActiveMovingNote[]>([]);
  const lasersRef = useRef<ActiveLaser[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const floatingScoresRef = useRef<FloatingScore[]>([]);

  // Spaceship Defender tracking (Smooth leap to target note Y coordinate upon correct hit)
  const shipRef = useRef<{
    currentY: number;
    targetY: number;
    tilt: number;
    jumpPulse: number;
    flashTimer: number;
    lastHitMidi: number;
    thrusterSparks: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      alpha: number;
      color: string;
      size: number;
    }>;
  }>({
    currentY: -1,
    targetY: -1,
    tilt: 0,
    jumpPulse: 0,
    flashTimer: 0,
    lastHitMidi: 60,
    thrusterSparks: [],
  });

  // Travel time from left spawn to defense line (e.g. 4000ms at 60 BPM)
  const travelDurationMs = Math.round((60000 / currentStage.bpm) * 4.5);

  // Sync activeInputMode with global inputMode prop & ensure MIDI starts
  useEffect(() => {
    setActiveInputMode(initialInputMode);
    if (initialInputMode === 'midi') {
      midiAdapter.ensureStarted?.().catch(() => {
        // ignore if unsupported or waiting for user gesture
      });
    }
  }, [initialInputMode]);

  const handleSelectInputMode = useCallback(
    async (mode: InputMode | 'keyboard') => {
      setActiveInputMode(mode);
      if (mode === 'microphone' && !isMicRunning) {
        try {
          await micAdapter.start();
          setIsMicRunning(true);
        } catch {
          // ignore
        }
      } else if (mode === 'midi') {
        try {
          await midiAdapter.ensureStarted();
        } catch {
          // ignore
        }
      }
    },
    [isMicRunning]
  );

  // Check microphone status
  useEffect(() => {
    setIsMicRunning(micAdapter.getIsRunning());
    const unsub = micAdapter.subscribeStatus((st) => {
      setIsMicRunning(st.isListening);
    });
    return unsub;
  }, []);

  // Prepare notes for active stage
  const prepareStageNotes = useCallback(
    (stage: ShooterStage) => {
      const msPerBeat = 60000 / stage.bpm;
      const leadInMs = 2400; // time before first note spawns

      notesStateRef.current = stage.notes.map((n) => ({
        ...n,
        spawnTimeMs: leadInMs + n.timeBeat * msPerBeat,
        currentHp: n.maxHp,
        isDestroyed: false,
        isMissed: false,
        x: -200,
        y: 0,
        flashTimer: 0,
      }));

      lasersRef.current = [];
      particlesRef.current = [];
      floatingScoresRef.current = [];
      shieldHpRef.current = 100;
      setShieldHp(100);
      setStarsEarned(3);
      // Reset spaceship position to center of staff
      shipRef.current.currentY = -1;
      shipRef.current.targetY = -1;
      shipRef.current.thrusterSparks = [];
    },
    []
  );

  // When stage changes, reset notes
  useEffect(() => {
    prepareStageNotes(currentStage);
    setGameState('IDLE');
  }, [currentStage, prepareStageNotes]);

  // Particle explosion helper
  const spawnExplosion = (x: number, y: number, color: string, count = 22) => {
    const particles = particlesRef.current;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = Math.random() * 6 + 2.5;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        radius: Math.random() * 4.5 + 2,
        alpha: 1,
        decay: Math.random() * 0.03 + 0.02,
      });
    }
  };

  // Spaceship thruster spark emitter when leaping to a new note position
  const spawnShipThrusterBurst = (x: number, fromY: number, toY: number) => {
    const sparks = shipRef.current.thrusterSparks;
    const count = 16;
    for (let i = 0; i < count; i++) {
      const angle = (Math.random() - 0.5) * Math.PI * 0.85;
      const speed = Math.random() * 5 + 2.5;
      sparks.push({
        x: x + Math.random() * 6,
        y: fromY + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed + 2.5,
        vy: (Math.random() - 0.5) * 4 + (toY > fromY ? -1.8 : 1.8),
        alpha: 1,
        color: Math.random() > 0.4 ? '#38BDF8' : '#F59E0B',
        size: Math.random() * 3.5 + 1.5,
      });
    }
  };

  // Convert MIDI note to Grand Staff Y coordinate in pixels
  const getStaffNoteY = useCallback(
    (midiNote: number, staffHeight: number, hand?: 'right' | 'left'): number => {
      // Split staff vertically:
      // Top half: Treble Clef (Upper 5 lines)
      // Bottom half: Bass Clef (Lower 5 lines)
      const halfHeight = staffHeight / 2;
      const diatonicStep = getStaffDiatonicStep(midiNote); // C4 = 0, D4 = 1, E4 = 2...

      // Line Spacing (Magnified so staff lines, noteheads, and annotations are huge and distinct)
      let baseRatio = 12; // 'large' by default (amplified)
      if (staffZoom === 'standard') baseRatio = 15;
      else if (staffZoom === 'huge') baseRatio = 9.5;

      const minSpacing = staffZoom === 'standard' ? 24 : staffZoom === 'huge' ? 36 : 30;
      const maxSpacing = staffZoom === 'standard' ? 34 : staffZoom === 'huge' ? 54 : 44;
      const lineSpacing = Math.min(maxSpacing, Math.max(minSpacing, staffHeight / baseRatio));

      // Right hand explicitly on treble staff, left hand explicitly on bass staff
      const isTreble = hand ? hand === 'right' : (midiNote >= 60 || diatonicStep >= 0);

      if (isTreble) {
        // High Treble Staff Zone
        // Treble Line 1 (E4, diatonicStep 2) is at baseline
        const trebleLine1Y = halfHeight - lineSpacing * 1.5;
        // Each diatonic step is half a line spacing (line to space to line)
        const deltaSteps = diatonicStep - 2; // relative to E4
        return trebleLine1Y - deltaSteps * (lineSpacing / 2);
      } else {
        // Low Bass Staff Zone
        // Bass Line 5 (A3, diatonicStep -2)
        const bassLine5Y = halfHeight + lineSpacing * 1.5;
        const deltaSteps = diatonicStep - (-2); // relative to A3
        return bassLine5Y - deltaSteps * (lineSpacing / 2);
      }
    },
    [staffZoom]
  );

  // Core Fire / Shoot Mechanism (0ms instant response for MIDI/keyboard/touch)
  const handleFireNote = useCallback(
    (midiNote: number, source: 'keyboard' | 'touch' | 'microphone' | 'midi' = 'touch') => {
      // Play real Salamander Grand Piano timbre for keyboard/touch;
      // MIDI already routes NoteOn -> pianoSynth.noteOn in midiAdapter,
      // and microphone mode stays muted so acoustic piano doesn't echo into mic.
      if (source !== 'midi' && activeInputMode !== 'microphone') {
        pianoSynth.playNote(midiNote, 0.85, 0.65);
      }

      const canvas = canvasRef.current;
      if (!canvas) return;

      const dpr = window.devicePixelRatio || 1;
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;

      const defenseLineX = width - 130;
      const defaultY = getStaffNoteY(midiNote, height);

      // Find the foremost active moving note that matches this pitch
      const notes = notesStateRef.current;
      let targetNoteIndex = -1;
      let maxProgress = -1;

      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        if (!n.isDestroyed && !n.isMissed && n.x > 60 && n.x < defenseLineX + 60) {
          // Check pitch match (exact or octave)
          const isMatch = n.midiNote === midiNote || n.midiNote % 12 === midiNote % 12;
          if (isMatch) {
            if (n.x > maxProgress) {
              maxProgress = n.x;
              targetNoteIndex = i;
            }
          }
        }
      }

      const noteColor = NOTE_PITCH_COLORS[midiToSolfege(midiNote)] || '#38BDF8';
      const targetY = targetNoteIndex !== -1 ? notes[targetNoteIndex].y : defaultY;

      // Spawn photon star laser beam (originating from defense line near spaceship cannon)
      lasersRef.current.push({
        id: Math.random().toString(),
        startX: defenseLineX + 8,
        startY: targetY,
        targetX: targetNoteIndex !== -1 ? notes[targetNoteIndex].x : 100,
        targetY,
        progress: 0,
        color: noteColor,
        midiNote,
      });

      if (targetNoteIndex !== -1) {
        const targetNote = notes[targetNoteIndex];
        targetNote.flashTimer = 10;
        targetNote.currentHp -= 1;

        // 【使用者需求】：在彈奏正確的時候，射擊的飛船跳到那個音的位置去！
        shipRef.current.targetY = targetNote.y;
        shipRef.current.jumpPulse = 1.0;
        shipRef.current.flashTimer = 16;
        shipRef.current.lastHitMidi = midiNote;
        spawnShipThrusterBurst(defenseLineX + 32, shipRef.current.currentY, targetNote.y);

        if (targetNote.currentHp <= 0) {
          // Destroyed!
          targetNote.isDestroyed = true;
          setDestroyedCount((c) => c + 1);
          setCombo((c) => {
            const next = c + 1;
            setMaxCombo((m) => Math.max(m, next));
            return next;
          });

          const basePts = targetNote.maxHp * 100;
          setScore((s) => s + basePts);

          pianoSynth.playNoteExplosion();
          spawnExplosion(targetNote.x, targetNote.y, noteColor, 26);

          floatingScoresRef.current.push({
            id: Math.random().toString(),
            text: `+${basePts} 擊破!`,
            x: targetNote.x,
            y: targetNote.y - 20,
            alpha: 1,
            color: '#FDE047',
          });
        } else {
          // Cracked shield / Hit
          floatingScoresRef.current.push({
            id: Math.random().toString(),
            text: `連擊! 剩餘 ${targetNote.currentHp} 次`,
            x: targetNote.x,
            y: targetNote.y - 18,
            alpha: 1,
            color: '#38BDF8',
          });
          spawnExplosion(targetNote.x, targetNote.y, '#FFFFFF', 10);
        }
      }
    },
    [gameState, getStaffNoteY, activeInputMode]
  );

  // Keyboard Event Listeners for Computer Keyboard
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key.toUpperCase();

      // Keyboard Mapping:
      // A S D F G H J K L ; ' -> C4, D4, E4, F4, G4, A4, B4, C5...
      // Z X C V B N M -> Left Hand C3, D3, E3, F3, G3, A3, B3
      const keyMidiMap: Record<string, number> = {
        // Right hand treble (C4 to C5)
        A: 60, // C4 (Do)
        S: 62, // D4 (Re)
        D: 64, // E4 (Mi)
        F: 65, // F4 (Fa)
        G: 67, // G4 (Sol)
        H: 69, // A4 (La)
        J: 71, // B4 (Ti)
        K: 72, // C5 (High Do)

        // Numbers 1-7
        '1': 60,
        '2': 62,
        '3': 64,
        '4': 65,
        '5': 67,
        '6': 69,
        '7': 71,

        // Left hand bass (C3 to B3)
        Z: 48, // C3 (Low Do)
        X: 50, // D3 (Low Re)
        C: 52, // E3 (Low Mi)
        V: 53, // F3 (Low Fa)
        B: 55, // G3 (Low Sol)
        N: 57, // A3 (Low La)
        M: 59, // B3 (Low Ti)
      };

      if (keyMidiMap[key]) {
        e.preventDefault();
        handleFireNote(keyMidiMap[key], 'keyboard');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleFireNote]);

  // Microphone and MIDI subscription
  useEffect(() => {
    let unsubNote: (() => void) | undefined;

    const handleAcousticEvent = (ev: PianoNoteEvent) => {
      setLastDetectedPitch(ev.noteName);
      handleFireNote(ev.midiNote, ev.source === 'midi' ? 'midi' : 'microphone');
    };

    if (activeInputMode === 'microphone') {
      unsubNote = micAdapter.subscribe(handleAcousticEvent);
    } else if (activeInputMode === 'midi') {
      unsubNote = midiAdapter.subscribe(handleAcousticEvent);
    }

    return () => unsubNote?.();
  }, [activeInputMode, handleFireNote]);

  // Start / Restart Countdown
  const handleStartGame = () => {
    prepareStageNotes(currentStage);
    hasRecordedCompletionRef.current = false;
    setLastRewardResult(null);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    shieldHpRef.current = 100;
    setShieldHp(100);
    setStarsEarned(3);
    setDestroyedCount(0);
    setMissCount(0);
    setCountdownNumber(3);
    setGameState('COUNTDOWN');

    pianoSynth.playMetronomeTick(true);

    const t1 = setTimeout(() => {
      setCountdownNumber(2);
      pianoSynth.playMetronomeTick(false);
    }, 800);

    const t2 = setTimeout(() => {
      setCountdownNumber(1);
      pianoSynth.playMetronomeTick(false);
    }, 1600);

    const t3 = setTimeout(() => {
      setGameState('PLAYING');
      pianoSynth.playMetronomeTick(true);
      gameStartTimeRef.current = performance.now();
    }, 2400);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  };

  // Pause / Resume
  const handlePauseToggle = () => {
    if (gameState === 'PLAYING') {
      setGameState('PAUSED');
      pauseTimeRef.current = performance.now();
    } else if (gameState === 'PAUSED') {
      pausedDurationRef.current += performance.now() - pauseTimeRef.current;
      setGameState('PLAYING');
    }
  };

  // Canvas DPI Sync
  const syncCanvasDpi = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.floor(rect.width * dpr);
    const targetH = Math.floor(rect.height * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }, []);

  useEffect(() => {
    syncCanvasDpi();
    window.addEventListener('resize', syncCanvasDpi);
    return () => window.removeEventListener('resize', syncCanvasDpi);
  }, [syncCanvasDpi]);

  // Main 60fps Grand Staff Shooter Game Loop
  useEffect(() => {
    let isRunning = true;

    const gameLoop = () => {
      if (!isRunning) return;

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        const expectedW = Math.floor(rect.width * dpr);
        const expectedH = Math.floor(rect.height * dpr);

        if (canvas.width !== expectedW || canvas.height !== expectedH) {
          canvas.width = expectedW;
          canvas.height = expectedH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx && canvas.width > 0 && canvas.height > 0) {
          const width = canvas.width / dpr;
          const height = canvas.height / dpr;
          const halfHeight = height / 2;
          // Line Spacing (Magnified so staff lines, noteheads, and annotations are huge and distinct)
          let baseRatio = 12; // 'large' by default (amplified)
          if (staffZoom === 'standard') baseRatio = 15;
          else if (staffZoom === 'huge') baseRatio = 9.5;

          const minSpacing = staffZoom === 'standard' ? 24 : staffZoom === 'huge' ? 36 : 30;
          const maxSpacing = staffZoom === 'standard' ? 34 : staffZoom === 'huge' ? 54 : 44;
          const lineSpacing = Math.min(maxSpacing, Math.max(minSpacing, height / baseRatio));
          const defenseLineX = width - 130;
          const spawnStartX = 110;

          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, width, height);

          // -------------------------------------------------------------
          // 1. Two Distinct Color Blocks: Top (Treble) & Bottom (Bass)
          // -------------------------------------------------------------
          // Upper Block: Right Hand Treble Staff (Sky / Deep Indigo Nebula)
          const trebleBg = ctx.createLinearGradient(0, 0, width, halfHeight);
          trebleBg.addColorStop(0, 'rgba(15, 23, 42, 0.95)');
          trebleBg.addColorStop(0.5, 'rgba(30, 27, 75, 0.7)');
          trebleBg.addColorStop(1, 'rgba(15, 23, 42, 0.95)');
          ctx.fillStyle = trebleBg;
          ctx.fillRect(0, 0, width, halfHeight);

          // Lower Block: Left Hand Bass Staff (Emerald / Deep Teal Cosmic)
          const bassBg = ctx.createLinearGradient(0, halfHeight, width, height);
          bassBg.addColorStop(0, 'rgba(6, 78, 59, 0.25)');
          bassBg.addColorStop(0.5, 'rgba(13, 148, 136, 0.2)');
          bassBg.addColorStop(1, 'rgba(15, 23, 42, 0.95)');
          ctx.fillStyle = bassBg;
          ctx.fillRect(0, halfHeight, width, halfHeight);

          // Central Dividing Horizon between Upper and Lower Staffs
          ctx.strokeStyle = 'rgba(99, 102, 241, 0.6)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(0, halfHeight);
          ctx.lineTo(width, halfHeight);
          ctx.stroke();

          // -------------------------------------------------------------
          // 2. Draw Grand Staff Lines (5 on Treble, 5 on Bass)
          // -------------------------------------------------------------
          // Treble Lines (Line 1 to 5)
          const trebleLine1Y = halfHeight - lineSpacing * 1.5;
          ctx.strokeStyle = 'rgba(241, 245, 249, 0.9)';
          ctx.lineWidth = lineSpacing >= 36 ? 2.4 : 2.0;
          for (let l = 0; l < 5; l++) {
            const ly = trebleLine1Y - l * lineSpacing;
            ctx.beginPath();
            ctx.moveTo(70, ly);
            ctx.lineTo(width, ly);
            ctx.stroke();
          }

          // Bass Lines (Line 1 to 5)
          const bassLine5Y = halfHeight + lineSpacing * 1.5;
          for (let l = 0; l < 5; l++) {
            const ly = bassLine5Y + l * lineSpacing;
            ctx.beginPath();
            ctx.moveTo(70, ly);
            ctx.lineTo(width, ly);
            ctx.stroke();
          }

          // Middle C (C4) dashed ledger line guide (warm gold glow)
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
          ctx.lineWidth = 2.0;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.moveTo(70, halfHeight);
          ctx.lineTo(width, halfHeight);
          ctx.stroke();
          ctx.setLineDash([]);

          // -------------------------------------------------------------
          // 3. Clef Glyphs & Hand Badges on the Left
          // -------------------------------------------------------------
          // Treble Clef 𝄞
          ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.font = `${Math.round(lineSpacing * 3.6)}px serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('𝄞', 42, trebleLine1Y - lineSpacing * 2);

          // Treble Label
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.fillStyle = '#93C5FD';
          ctx.textAlign = 'left';
          ctx.fillText('右手高音區 (Treble)', 80, 22);

          // Bass Clef 𝄢
          ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.font = `${Math.round(lineSpacing * 2.8)}px serif`;
          ctx.textAlign = 'center';
          ctx.fillText('𝄢', 42, bassLine5Y + lineSpacing * 1.5);

          // Bass Label
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.fillStyle = '#6EE7B7';
          ctx.textAlign = 'left';
          ctx.fillText('左手低音區 (Bass)', 80, halfHeight + 20);

          // Central C4 Guide Indicator
          ctx.font = 'bold 11px monospace';
          ctx.fillStyle = '#FCD34D';
          ctx.fillText('中央 C (Middle C4)', 80, halfHeight - 6);

          // -------------------------------------------------------------
          // -------------------------------------------------------------
          // 4. Defense Line & Jumping Defender Starfighter on the Right
          // -------------------------------------------------------------
          const defenseGrad = ctx.createLinearGradient(defenseLineX, 0, defenseLineX, height);
          defenseGrad.addColorStop(0, 'rgba(56, 189, 248, 0.8)');
          defenseGrad.addColorStop(0.5, 'rgba(244, 63, 94, 0.8)');
          defenseGrad.addColorStop(1, 'rgba(16, 185, 129, 0.8)');
          ctx.strokeStyle = defenseGrad;
          ctx.lineWidth = 3;
          ctx.shadowColor = 'rgba(56, 189, 248, 0.7)';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.moveTo(defenseLineX, 0);
          ctx.lineTo(defenseLineX, height);
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Defender Space Fighter Animation & Jumping
          const ship = shipRef.current;
          if (ship.currentY < 0) {
            ship.currentY = halfHeight;
            ship.targetY = halfHeight;
          }
          // Smooth snappy vertical leap to target note Y position
          const shipDy = ship.targetY - ship.currentY;
          ship.currentY += shipDy * 0.32;
          ship.tilt = Math.max(-0.35, Math.min(0.35, shipDy * 0.025));
          if (ship.jumpPulse > 0) ship.jumpPulse -= 0.035;
          if (ship.flashTimer > 0) ship.flashTimer--;

          const shipX = defenseLineX + 32;
          const shipY = ship.currentY;

          // Draw Thruster Sparks
          for (let sIdx = ship.thrusterSparks.length - 1; sIdx >= 0; sIdx--) {
            const spark = ship.thrusterSparks[sIdx];
            spark.x += spark.vx;
            spark.y += spark.vy;
            spark.alpha -= 0.04;
            if (spark.alpha <= 0) {
              ship.thrusterSparks.splice(sIdx, 1);
            } else {
              ctx.save();
              ctx.globalAlpha = spark.alpha;
              ctx.fillStyle = spark.color;
              ctx.beginPath();
              ctx.arc(spark.x, spark.y, spark.size, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }

          // Aiming Laser Sight Guide extending from ship nose horizontally
          ctx.save();
          ctx.strokeStyle = ship.flashTimer > 0 ? 'rgba(254, 240, 138, 0.85)' : 'rgba(56, 189, 248, 0.4)';
          ctx.setLineDash([4, 6]);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(defenseLineX + 8, shipY);
          ctx.lineTo(defenseLineX - 90, shipY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          // Render Spaceship with Banking Tilt
          ctx.save();
          ctx.translate(shipX, shipY);
          ctx.rotate(ship.tilt);

          // Thruster Exhaust Flame (behind the ship, facing right +X)
          const flameLen = 14 + (ship.jumpPulse * 26) + Math.abs(shipDy) * 0.8;
          const flameGrad = ctx.createLinearGradient(14, 0, 14 + flameLen, 0);
          flameGrad.addColorStop(0, '#FFFFFF');
          flameGrad.addColorStop(0.3, '#38BDF8');
          flameGrad.addColorStop(0.7, '#F97316');
          flameGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');

          ctx.fillStyle = flameGrad;
          ctx.beginPath();
          ctx.moveTo(14, -6);
          ctx.lineTo(14 + flameLen, 0);
          ctx.lineTo(14, 6);
          ctx.closePath();
          ctx.fill();

          // Secondary Twin Thruster Jets
          ctx.fillStyle = 'rgba(56, 189, 248, 0.75)';
          ctx.beginPath();
          ctx.moveTo(12, -9);
          ctx.lineTo(12 + flameLen * 0.55, -9);
          ctx.lineTo(12, -6);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(12, 6);
          ctx.lineTo(12 + flameLen * 0.55, 9);
          ctx.lineTo(12, 9);
          ctx.closePath();
          ctx.fill();

          // Starfighter Delta Wings
          ctx.fillStyle = ship.flashTimer > 0 ? '#E0F2FE' : '#1E293B';
          ctx.strokeStyle = ship.flashTimer > 0 ? '#FFFFFF' : '#38BDF8';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-20, 0); // Ship Nose facing Left (-X)
          ctx.lineTo(12, -18); // Top Wingtip
          ctx.lineTo(8, -7);
          ctx.lineTo(14, -7);
          ctx.lineTo(14, 7);
          ctx.lineTo(8, 7);
          ctx.lineTo(12, 18); // Bottom Wingtip
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Wingtip Blaster Cannons
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(8, -19, 7, 2.5);
          ctx.fillRect(8, 16.5, 7, 2.5);

          // Central Fuselage
          const fuselageGrad = ctx.createLinearGradient(-16, 0, 10, 0);
          fuselageGrad.addColorStop(0, '#38BDF8');
          fuselageGrad.addColorStop(0.6, '#2563EB');
          fuselageGrad.addColorStop(1, '#1E1B4B');
          ctx.fillStyle = fuselageGrad;
          ctx.beginPath();
          ctx.ellipse(-1, 0, 13, 6.5, 0, 0, Math.PI * 2);
          ctx.fill();

          // Cockpit Glass Canopy
          ctx.fillStyle = ship.flashTimer > 0 ? '#FFFFFF' : '#67E8F9';
          ctx.beginPath();
          ctx.ellipse(-5, 0, 6.5, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();

          // Specular Reflection
          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.beginPath();
          ctx.ellipse(-7, -1, 2.5, 1.2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Jump Shockwave Ring
          if (ship.jumpPulse > 0.15) {
            ctx.strokeStyle = `rgba(56, 189, 248, ${ship.jumpPulse * 0.9})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, 22 + (1 - ship.jumpPulse) * 16, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.restore();

          // -------------------------------------------------------------
          // 5. Active Notes Simulation & Horizontal Movement
          // -------------------------------------------------------------
          if (gameState === 'PLAYING') {
            const now = performance.now();
            const elapsedMs = now - gameStartTimeRef.current - pausedDurationRef.current;
            const notes = notesStateRef.current;

            for (let i = 0; i < notes.length; i++) {
              const note = notes[i];
              if (note.isDestroyed || note.isMissed) continue;

              const timeSinceSpawn = elapsedMs - note.spawnTimeMs;
              // Note has not spawned yet
              if (timeSinceSpawn < 0) continue;

              // Calculate horizontal translation from left (spawnStartX) to defenseLineX
              const progress = timeSinceSpawn / travelDurationMs;
              note.x = spawnStartX + progress * (defenseLineX - spawnStartX);
              note.y = getStaffNoteY(note.midiNote, height, note.hand);

              // Check if note bypassed defense line without being destroyed
              if (note.x >= defenseLineX + 15) {
                note.isMissed = true;
                setMissCount((m) => m + 1);
                setCombo(0);

                // Reduce shield HP synchronously
                shieldHpRef.current = Math.max(0, shieldHpRef.current - 20);
                const nextHp = shieldHpRef.current;
                setShieldHp(nextHp);

                if (nextHp <= 50 && nextHp > 20) setStarsEarned(2);
                if (nextHp <= 20 && nextHp > 0) setStarsEarned(1);

                if (nextHp <= 0) {
                  // SHIELD BROKEN -> TRIGGER GAMEOVER IMMEDIATELY!
                  pianoSynth.playShieldBreached();
                  speechGuide.speak('防線護盾已歸零！別灰心，看清楚五線譜上的音符，調整呼吸再來挑戰一次！', {
                    emotion: 'encouraging',
                  });
                  setGameState('GAMEOVER');
                  spawnExplosion(defenseLineX, note.y, '#EF4444', 36);
                  spawnExplosion(defenseLineX + 32, shipRef.current.currentY, '#F97316', 30);
                  floatingScoresRef.current.push({
                    id: Math.random().toString(),
                    text: '💥 護盾耗盡！防線失守',
                    x: defenseLineX - 40,
                    y: note.y,
                    alpha: 1,
                    color: '#EF4444',
                  });
                  break; // Stop processing further notes this frame
                } else {
                  pianoSynth.playShieldWarning();
                  floatingScoresRef.current.push({
                    id: Math.random().toString(),
                    text: 'MISS! 護盾受損',
                    x: defenseLineX - 40,
                    y: note.y,
                    alpha: 1,
                    color: '#F43F5E',
                  });
                  continue;
                }
              }

              // Flash recoil countdown
              if (note.flashTimer > 0) note.flashTimer--;

              const diatonicStep = getStaffDiatonicStep(note.midiNote);
              const isTreble = note.hand ? note.hand === 'right' : (note.midiNote >= 60 || diatonicStep >= 0);

              // ---------------------------------------------------------
              // 1. Draw Authentic Grand Staff Ledger Lines (加線)
              // ---------------------------------------------------------
              ctx.save();
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
              ctx.lineWidth = 1.8;
              const ledgerHalfWidth = lineSpacing * 1.15;

              if (isTreble) {
                // Treble staff lines: Line 1 (step 2) to Line 5 (step 10)
                if (diatonicStep <= 0) {
                  // e.g. Step 0 (Middle C4): 1 ledger line below Line 1
                  const numLines = Math.floor((2 - diatonicStep) / 2);
                  for (let l = 1; l <= numLines; l++) {
                    const ly = trebleLine1Y + l * lineSpacing;
                    ctx.beginPath();
                    ctx.moveTo(note.x - ledgerHalfWidth, ly);
                    ctx.lineTo(note.x + ledgerHalfWidth, ly);
                    ctx.stroke();
                  }
                } else if (diatonicStep >= 12) {
                  // Ledger lines above Line 5 (step 10)
                  const numLines = Math.floor((diatonicStep - 10) / 2);
                  for (let l = 1; l <= numLines; l++) {
                    const ly = trebleLine1Y - (4 + l) * lineSpacing;
                    ctx.beginPath();
                    ctx.moveTo(note.x - ledgerHalfWidth, ly);
                    ctx.lineTo(note.x + ledgerHalfWidth, ly);
                    ctx.stroke();
                  }
                }
              } else {
                // Bass staff lines: Line 1 (step -10) to Line 5 (step -2)
                if (diatonicStep >= 0) {
                  // e.g. Step 0 (Middle C4): 1 ledger line above Line 5
                  const numLines = Math.floor((diatonicStep - (-2)) / 2);
                  for (let l = 1; l <= numLines; l++) {
                    const ly = bassLine5Y - l * lineSpacing;
                    ctx.beginPath();
                    ctx.moveTo(note.x - ledgerHalfWidth, ly);
                    ctx.lineTo(note.x + ledgerHalfWidth, ly);
                    ctx.stroke();
                  }
                } else if (diatonicStep <= -12) {
                  // Below Line 1 (step -10)
                  const numLines = Math.floor((-10 - diatonicStep) / 2);
                  for (let l = 1; l <= numLines; l++) {
                    const ly = bassLine5Y + (4 + l) * lineSpacing;
                    ctx.beginPath();
                    ctx.moveTo(note.x - ledgerHalfWidth, ly);
                    ctx.lineTo(note.x + ledgerHalfWidth, ly);
                    ctx.stroke();
                  }
                }
              }
              ctx.restore();

              // ---------------------------------------------------------
              // 2. Note Attributes: Authentic Five-Line Notehead & Stem
              // ---------------------------------------------------------
              const isQuarter = note.durationBeats <= 1 || note.maxHp <= 1;
              const isHalf = note.durationBeats === 2 || note.maxHp === 2;
              const isWhole = note.durationBeats >= 4 || note.maxHp >= 4;

              const noteColor = NOTE_PITCH_COLORS[note.solfege] || '#38BDF8';
              const rx = isWhole ? lineSpacing * 0.88 : lineSpacing * 0.78;
              const ry = isWhole ? lineSpacing * 0.54 : lineSpacing * 0.50;
              const noteAngle = -20 * (Math.PI / 180);

              ctx.save();
              if (note.flashTimer > 0) {
                ctx.shadowColor = '#FFFFFF';
                ctx.shadowBlur = 24;
              } else {
                ctx.shadowColor = noteColor;
                ctx.shadowBlur = 12;
              }

              // Draw Standard Tilted Musical Notehead (符頭)
              ctx.save();
              ctx.translate(note.x, note.y);
              ctx.rotate(noteAngle);

              if (isQuarter) {
                // 四分音符：實心符頭 (Solid filled notehead with pitch-coded contour)
                ctx.beginPath();
                ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
                ctx.fillStyle = note.flashTimer > 0 ? '#FFFFFF' : '#F8FAFC';
                ctx.fill();

                ctx.strokeStyle = note.flashTimer > 0 ? '#FFFFFF' : noteColor;
                ctx.lineWidth = lineSpacing >= 36 ? 2.4 : 2.0;
                ctx.stroke();
              } else if (isHalf) {
                // 二分音符：空心符頭 (Hollow open notehead with calligraphic outline)
                ctx.beginPath();
                ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
                ctx.fillStyle = note.flashTimer > 0 ? 'rgba(255, 255, 255, 0.45)' : 'rgba(15, 23, 42, 0.85)';
                ctx.fill();

                ctx.strokeStyle = note.flashTimer > 0 ? '#FFFFFF' : '#F8FAFC';
                ctx.lineWidth = lineSpacing >= 36 ? 3.6 : 3.2;
                ctx.stroke();

                // Pitch accent ring
                ctx.strokeStyle = noteColor;
                ctx.lineWidth = 1.6;
                ctx.stroke();
              } else {
                // 全音符：寬體橫向空心符頭 (Wide horizontal hollow oval, no stem)
                ctx.beginPath();
                ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
                ctx.fillStyle = note.flashTimer > 0 ? 'rgba(255, 255, 255, 0.5)' : 'rgba(15, 23, 42, 0.9)';
                ctx.fill();

                ctx.strokeStyle = note.flashTimer > 0 ? '#FFFFFF' : '#FDE047';
                ctx.lineWidth = lineSpacing >= 36 ? 4.0 : 3.6;
                ctx.stroke();

                // Inner aperture
                ctx.beginPath();
                ctx.ellipse(0, 0, rx * 0.50, ry * 0.38, 20 * (Math.PI / 180), 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
                ctx.fill();
              }
              ctx.restore();

              // Draw Stem (符幹) for Quarter and Half Notes
              if (!isWhole) {
                const middleStep = isTreble ? 6 : -6;
                const stemPointsDown = diatonicStep >= middleStep;
                const stemLength = lineSpacing * 3.4;
                const stemX = stemPointsDown ? note.x - rx * 0.82 : note.x + rx * 0.82;
                const stemStartY = note.y;
                const stemEndY = stemPointsDown ? note.y + stemLength : note.y - stemLength;

                ctx.beginPath();
                ctx.moveTo(stemX, stemStartY);
                ctx.lineTo(stemX, stemEndY);
                ctx.strokeStyle = note.flashTimer > 0 ? '#FFFFFF' : '#F8FAFC';
                ctx.lineWidth = lineSpacing >= 36 ? 2.6 : 2.2;
                ctx.lineCap = 'round';
                ctx.stroke();
              }
              ctx.restore();

              // ---------------------------------------------------------
              // 3. Left-Side Annotation (跟在音符的左側，絕不覆蓋五線與間)
              // ---------------------------------------------------------
              const badgeGap = 10;
              const badgeRightX = note.x - rx - badgeGap;

              // Format labels: lyrics (if any), Solfege, Pitch name, and Multi-Hit badge
              const primaryLabel = `${note.lyrics ? note.lyrics + ' · ' : ''}${note.solfege}`;
              const pitchLabel = note.noteName;
              const hitsLabel = note.maxHp > 1 ? `⚡${note.currentHp}次` : '';

              ctx.save();
              ctx.font = 'bold 12px system-ui, sans-serif';
              const text1W = ctx.measureText(primaryLabel).width;
              ctx.font = '11px monospace';
              const text2W = ctx.measureText(pitchLabel).width;
              const hitsW = hitsLabel ? ctx.measureText(` ${hitsLabel}`).width : 0;

              const pillInnerW = text1W + text2W + hitsW + 30;
              const pillW = Math.max(60, pillInnerW);
              const pillH = Math.max(24, Math.round(lineSpacing * 0.8));
              const pillX = badgeRightX - pillW;
              const pillY = note.y - pillH / 2;

              // Connecting guide line from left pill to notehead
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
              ctx.lineWidth = 1;
              ctx.setLineDash([2, 2]);
              ctx.beginPath();
              ctx.moveTo(badgeRightX, note.y);
              ctx.lineTo(note.x - rx - 1, note.y);
              ctx.stroke();
              ctx.setLineDash([]);

              // Pill Capsule Body
              ctx.fillStyle = note.flashTimer > 0 ? 'rgba(30, 41, 59, 0.95)' : 'rgba(15, 23, 42, 0.9)';
              ctx.strokeStyle = note.flashTimer > 0 ? '#FFFFFF' : noteColor;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.roundRect(pillX, pillY, pillW, pillH, 11);
              ctx.fill();
              ctx.stroke();

              // Pitch Dot on the left
              ctx.fillStyle = noteColor;
              ctx.beginPath();
              ctx.arc(pillX + 9, note.y, 4, 0, Math.PI * 2);
              ctx.fill();

              // Solfege & Lyric Text
              ctx.fillStyle = '#FFFFFF';
              ctx.font = 'bold 11px system-ui, sans-serif';
              ctx.textAlign = 'left';
              ctx.textBaseline = 'middle';
              ctx.fillText(primaryLabel, pillX + 17, note.y);

              // Pitch Name (e.g. C4, E4)
              ctx.fillStyle = '#94A3B8';
              ctx.font = '10px monospace';
              ctx.fillText(pitchLabel, pillX + 17 + text1W + 4, note.y);

              // Multi-Hit Remaining Indicator (e.g. ⚡2次, ⚡1次, ⚡4次)
              if (hitsLabel) {
                ctx.fillStyle = note.currentHp === note.maxHp ? '#FCD34D' : '#38BDF8';
                ctx.font = 'bold 10px monospace';
                ctx.fillText(hitsLabel, pillX + 17 + text1W + 4 + text2W + 3, note.y);
              }

              ctx.restore();
            }

            // Check if stage is finished (only if shield has not fallen!)
            if (shieldHpRef.current > 0) {
              const allResolved = notes.every((n) => n.isDestroyed || n.isMissed);
              const lastNoteSpawn = notes[notes.length - 1]?.spawnTimeMs || 0;
              if (allResolved && elapsedMs > lastNoteSpawn + travelDurationMs * 0.4) {
                setGameState('FINISHED');
                pianoSynth.playFanfare();
                confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
                speechGuide.speak('太厲害了！為你鼓掌！這段指法銜接得流暢自然，你成功了，繼續加油！', {
                  emotion: 'celebrating',
                });
              }
            }
          }

          // -------------------------------------------------------------
          // 6. Draw Photon Lasers & Missiles
          // -------------------------------------------------------------
          const lasers = lasersRef.current;
          for (let lIdx = lasers.length - 1; lIdx >= 0; lIdx--) {
            const laser = lasers[lIdx];
            laser.progress += 0.16;

            if (laser.progress >= 1.0) {
              lasers.splice(lIdx, 1);
            } else {
              const curX = laser.startX + (laser.targetX - laser.startX) * laser.progress;
              const curY = laser.startY;

              ctx.save();
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 4;
              ctx.shadowColor = laser.color;
              ctx.shadowBlur = 16;
              ctx.beginPath();
              ctx.moveTo(curX + 24, curY);
              ctx.lineTo(curX - 8, curY);
              ctx.stroke();

              // Laser Head Star
              ctx.fillStyle = laser.color;
              ctx.beginPath();
              ctx.arc(curX - 6, curY, 5, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }

          // -------------------------------------------------------------
          // 7. Draw Explosion Particles
          // -------------------------------------------------------------
          const particles = particlesRef.current;
          for (let pIdx = particles.length - 1; pIdx >= 0; pIdx--) {
            const p = particles[pIdx];
            p.x += p.vx;
            p.y += p.vy;
            p.alpha -= p.decay;

            if (p.alpha <= 0) {
              particles.splice(pIdx, 1);
            } else {
              ctx.save();
              ctx.globalAlpha = p.alpha;
              ctx.fillStyle = p.color;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }

          // -------------------------------------------------------------
          // 8. Draw Floating Score Numbers
          // -------------------------------------------------------------
          const floatings = floatingScoresRef.current;
          for (let fIdx = floatings.length - 1; fIdx >= 0; fIdx--) {
            const f = floatings[fIdx];
            f.y -= 0.8;
            f.alpha -= 0.02;

            if (f.alpha <= 0) {
              floatings.splice(fIdx, 1);
            } else {
              ctx.save();
              ctx.globalAlpha = f.alpha;
              ctx.fillStyle = f.color;
              ctx.font = 'bold 13px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(f.text, f.x, f.y);
              ctx.restore();
            }
          }

          ctx.restore();
        }
      }

      animFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animFrameRef.current = requestAnimationFrame(gameLoop);
    return () => {
      isRunning = false;
      cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState, currentStage, travelDurationMs, getStaffNoteY, staffZoom]);

  // Save High Scores & Record Musician Rewards (Only on successful finish with shield remaining)
  useEffect(() => {
    if (gameState === 'FINISHED' && shieldHp > 0) {
      const prevBest = highScores[currentStage.id] || 0;
      if (score > prevBest) {
        const next = { ...highScores, [currentStage.id]: score };
        setHighScores(next);
        try {
          localStorage.setItem('staff_shooter_high_scores', JSON.stringify(next));
        } catch {
          // ignore
        }
      }

      if (!hasRecordedCompletionRef.current) {
        hasRecordedCompletionRef.current = true;
        const clampedStars: 1 | 2 | 3 = starsEarned >= 3 ? 3 : starsEarned === 2 ? 2 : 1;
        const result = recordGameCompletion({
          mode: 'shooter',
          pieceId: currentStage.pieceId,
          category: currentStage.sourceCategory,
          stars: clampedStars,
          score,
          hits: destroyedCount,
          maxCombo,
        });
        setLastRewardResult(result);
      }
    }
  }, [gameState, score, shieldHp, currentStage, highScores, starsEarned, destroyedCount, maxCombo]);

  // Keys to show on interactive bottom keyboard
  const interactiveKeys = [
    { midi: 48, note: 'C3', sol: 'Do', hand: 'left', key: 'Z' },
    { midi: 50, note: 'D3', sol: 'Re', hand: 'left', key: 'X' },
    { midi: 52, note: 'E3', sol: 'Mi', hand: 'left', key: 'C' },
    { midi: 53, note: 'F3', sol: 'Fa', hand: 'left', key: 'V' },
    { midi: 55, note: 'G3', sol: 'Sol', hand: 'left', key: 'B' },
    { midi: 57, note: 'A3', sol: 'La', hand: 'left', key: 'N' },
    { midi: 59, note: 'B3', sol: 'Ti', hand: 'left', key: 'M' },
    { midi: 60, note: 'C4', sol: 'Do', hand: 'right', key: 'A/1' },
    { midi: 62, note: 'D4', sol: 'Re', hand: 'right', key: 'S/2' },
    { midi: 64, note: 'E4', sol: 'Mi', hand: 'right', key: 'D/3' },
    { midi: 65, note: 'F4', sol: 'Fa', hand: 'right', key: 'F/4' },
    { midi: 67, note: 'G4', sol: 'Sol', hand: 'right', key: 'G/5' },
    { midi: 69, note: 'A4', sol: 'La', hand: 'right', key: 'H/6' },
    { midi: 71, note: 'B4', sol: 'Ti', hand: 'right', key: 'J/7' },
    { midi: 72, note: 'C5', sol: 'Do', hand: 'right', key: 'K' },
  ];

  return (
    <div className={`w-full h-[calc(100vh-44px)] md:h-screen flex flex-col bg-[#0e132b] text-[#fffbf2] select-none overflow-hidden pb-16 md:pb-0 ${className}`}>
      {/* Option B: Royal Concert Hall Top Header HUD */}
      <header className="relative h-14 md:h-15 px-3 sm:px-4 md:px-5 bg-[#0e132b]/95 border-b border-[#e6c27a]/40 flex items-center justify-between gap-2 sm:gap-4 shrink-0 z-50 backdrop-blur-md">
        {/* Left: Back & Compact Song/Stage Dropdown Selector (10 Songs) */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0" ref={songDropdownRef}>
          <button
            onClick={onBackToMap}
            className="px-2.5 py-1.5 rounded-xl bg-[#171e42] hover:bg-[#1f2854] text-[#e6c27a] text-xs md:text-sm font-black border border-[#e6c27a]/40 transition active:scale-95 whitespace-nowrap flex items-center gap-1 shrink-0"
            title="返回主選單"
          >
            <span>←</span>
            <span className="hidden sm:inline">返回</span>
          </button>

          {/* Space-Saving Quick Dropdown Selector for 80 Songs & Chords */}
          <div className="relative">
            <button
              onClick={() => setIsSongDropdownOpen((prev) => !prev)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#171e42] hover:bg-[#1f2854] border border-[#e6c27a]/50 text-[#fffbf2] transition active:scale-95 group shadow-sm shrink-0"
              title="點選切換 80 首全曲庫與關卡"
              aria-expanded={isSongDropdownOpen}
            >
              <span className="text-sm sm:text-base">{currentStage.badgeIcon}</span>
              <div className="flex flex-col text-left min-w-0">
                <span className="text-xs sm:text-sm font-black text-[#fcd34d] group-hover:text-amber-200 truncate max-w-[125px] sm:max-w-[185px] md:max-w-[235px]">
                  {currentStage.songName}
                </span>
                <span className="text-[10px] text-[#e6c27a]/80 truncate flex items-center gap-1">
                  <span>[{currentStage.targetAge}歲]</span>
                  <span>{currentStage.sourceCategory === 'song' ? '名曲' : '和弦/哈農'}</span>
                  <span className="text-amber-300 font-mono">
                    {'★'.repeat(getPieceStars('shooter', currentStage.pieceId))}
                  </span>
                  <span className={`text-[9px] transition-transform duration-200 ${isSongDropdownOpen ? 'rotate-180' : ''}`}>
                    ▼
                  </span>
                </span>
              </div>
            </button>

            {/* Space-Saving Dropdown Popover for 80-stage Library */}
            {isSongDropdownOpen && (
              <div className="absolute top-full left-0 mt-2 w-80 sm:w-96 bg-[#0e132b]/98 backdrop-blur-xl rounded-2xl shadow-2xl border border-[#e6c27a]/50 p-3 z-[60] flex flex-col gap-2.5 animate-in fade-in zoom-in-95 duration-150">
                {/* Popover Header */}
                <div className="flex items-center justify-between border-b border-[#e6c27a]/25 pb-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#fcd34d]">
                    <span>🎯</span>
                    <span>80 首全曲庫選關 ({filteredStages.length})</span>
                  </div>
                  <button
                    onClick={() => {
                      setIsSongDropdownOpen(false);
                      setIsSongMenuOpen(true);
                    }}
                    className="text-[11px] text-amber-300 hover:text-amber-200 font-bold flex items-center gap-1 hover:underline"
                  >
                    <span>📖 全覽抽屜</span>
                  </button>
                </div>

                {/* Category Filter Pills */}
                <div className="grid grid-cols-3 gap-1 bg-slate-950/70 p-1 rounded-xl border border-slate-800 text-[11px] font-black">
                  {([
                    { id: 'all', label: '全部 (80)' },
                    { id: 'song', label: '🎵 名曲 (50)' },
                    { id: 'hanon', label: '🎹 哈農 (30)' },
                  ] as const).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`py-1 rounded-lg transition ${
                        categoryFilter === cat.id
                          ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Age Filter Pills */}
                <div className="grid grid-cols-5 gap-1 text-[10px] font-black">
                  {(['all', 4, 5, 6, 7] as const).map((ag) => (
                    <button
                      key={ag}
                      type="button"
                      onClick={() => setAgeFilter(ag)}
                      className={`py-1 rounded-lg border transition ${
                        ageFilter === ag
                          ? 'bg-blue-600 border-blue-400 text-white'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {ag === 'all' ? '全部' : `${ag}歲`}
                    </button>
                  ))}
                </div>

                {/* Scrollable 80-stage Quick List */}
                <div className="max-h-64 overflow-y-auto flex flex-col gap-1.5 pr-0.5 scrollbar-thin">
                  {filteredStages.map((stg) => {
                    const isSelected = stg.id === currentStage.id;
                    const stars = getPieceStars('shooter', stg.pieceId);
                    return (
                      <button
                        key={stg.id}
                        type="button"
                        onClick={() => {
                          setCurrentStage(stg);
                          if (gameState === 'PLAYING') setGameState('IDLE');
                          setIsSongDropdownOpen(false);
                        }}
                        className={`p-2 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-gradient-to-r from-blue-700/80 to-indigo-700/80 border-[#fcd34d] text-white shadow-sm'
                            : 'bg-slate-800/70 hover:bg-slate-800 border-slate-700/60 text-slate-300 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-base shrink-0">{stg.badgeIcon}</span>
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs font-bold truncate">{stg.songName}</span>
                            <span className="text-[10px] text-slate-400 truncate">
                              [{stg.targetAge}歲] {stg.bpm} BPM · {stg.clefsUsed.length === 2 ? '雙手' : '單手'}
                            </span>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-amber-400 shrink-0">
                          {'★'.repeat(stars)}
                          <span className="text-slate-600">{'★'.repeat(3 - stars)}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Staff Magnification Zoom Toggle Button (hidden on <640px mobile to prevent header overlap) */}
          <button
            onClick={() => {
              setStaffZoom((prev) => (prev === 'standard' ? 'large' : prev === 'large' ? 'huge' : 'standard'));
            }}
            className="hidden sm:flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-[#171e42] hover:bg-[#1f2854] border border-[#e6c27a]/35 text-xs font-bold text-[#fffbf2] transition active:scale-95 shadow-xs shrink-0"
            title="調整五線譜放大倍率（標準 / 放大 / 特大）"
          >
            <span className="text-sm">🔍</span>
            <span className="hidden md:inline text-slate-400">五線譜:</span>
            <span className="text-amber-300 font-mono">
              {staffZoom === 'standard' ? '標準' : staffZoom === 'large' ? '放大' : '特大'}
            </span>
          </button>
        </div>

        {/* Center: Live Performance Score, Combo & Shield */}
        <div className="flex items-center gap-3 sm:gap-6 shrink-0">
          <div className="flex flex-col items-center">
            <span className="text-[10px] text-slate-400 tracking-wider uppercase">Score</span>
            <span className="text-base sm:text-xl md:text-2xl font-black font-mono tabular-nums text-white tracking-tight">
              {score.toLocaleString()}
            </span>
          </div>

          <div className="flex flex-col items-center">
            <span className="text-[10px] text-slate-400 tracking-wider uppercase">Combo</span>
            <span className={`text-base sm:text-xl md:text-2xl font-black font-mono tabular-nums ${combo >= 5 ? 'text-amber-400' : 'text-sky-400'}`}>
              {combo}
            </span>
          </div>

          {/* Station Shield Bar */}
          <div className="hidden sm:flex flex-col items-start gap-1">
            <div className="flex items-center justify-between w-28 text-[10px] font-bold text-slate-400">
              <span>防線護盾</span>
              <span className="font-mono text-emerald-400">{shieldHp}%</span>
            </div>
            <div className="w-28 h-2.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
              <div
                className={`h-full transition-all duration-200 ${
                  shieldHp > 50 ? 'bg-emerald-500' : shieldHp > 20 ? 'bg-amber-500' : 'bg-rose-500'
                }`}
                style={{ width: `${shieldHp}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Input Mode & Pause */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden lg:flex items-center gap-1 bg-[#171e42] p-1 rounded-xl border border-[#e6c27a]/35 text-xs">
            <button
              onClick={() => handleSelectInputMode('keyboard')}
              className={`px-2.5 py-1 rounded-lg font-bold transition ${
                activeInputMode === 'keyboard'
                  ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] shadow-xs'
                  : 'text-[#fffbf2]/80 hover:text-white'
              }`}
            >
              ⌨️ 鍵盤
            </button>
            <button
              onClick={() => handleSelectInputMode('microphone')}
              className={`px-2.5 py-1 rounded-lg font-bold transition ${
                activeInputMode === 'microphone'
                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                  : 'text-[#fffbf2]/80 hover:text-white'
              }`}
            >
              🎙️ 聽琴
            </button>
            <button
              onClick={() => handleSelectInputMode('midi')}
              className={`px-2.5 py-1 rounded-lg font-bold transition ${
                activeInputMode === 'midi'
                  ? 'bg-purple-500 text-white shadow-xs'
                  : 'text-[#fffbf2]/80 hover:text-white'
              }`}
            >
              🎹 MIDI
            </button>
          </div>

          {gameState === 'PLAYING' && (
            <button
              onClick={handlePauseToggle}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition active:scale-95"
              title="暫停"
            >
              ⏸
            </button>
          )}
        </div>
      </header>

      {/* Main Game Screen - Full Width for Grand Staff */}
      <div className="flex-1 flex flex-col relative min-h-0 overflow-hidden">
        {/* Collapsible Slide-over Drawer for 80 Songs & Stages */}
        {isSongMenuOpen && (
          <div className="fixed inset-0 z-[70] flex">
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm transition-opacity"
              onClick={() => setIsSongMenuOpen(false)}
            />

            {/* Slide-out Drawer Panel */}
            <div className="relative w-full max-w-md bg-gradient-to-b from-[#171e42] to-[#0e132b] border-r-2 border-[#e6c27a]/50 h-full p-4 flex flex-col gap-4 overflow-y-auto shadow-2xl z-10 animate-in slide-in-from-left duration-200">
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-[#e6c27a]/25 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🎯</span>
                  <div>
                    <h3 className="text-sm font-black text-[#fcd34d]">80 首全曲庫射擊關卡</h3>
                    <p className="text-[10px] text-[#fffbf2]/70">50 首名曲 ＋ 30 首和弦與哈農</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsSongMenuOpen(false)}
                  className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-[#fffbf2] flex items-center justify-center text-sm font-bold transition"
                  title="關閉選單"
                >
                  ✕
                </button>
              </div>

              {/* Input Mode Switcher (accessible on mobile & tablet) */}
              <div className="grid grid-cols-3 gap-1.5 bg-[#0e132b]/80 p-1 rounded-xl border border-[#e6c27a]/30 text-xs">
                <button
                  type="button"
                  onClick={() => handleSelectInputMode('keyboard')}
                  className={`py-1.5 rounded-lg font-black transition ${
                    activeInputMode === 'keyboard'
                      ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b]'
                      : 'text-[#fffbf2]/75'
                  }`}
                >
                  ⌨️ 鍵盤
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectInputMode('microphone')}
                  className={`py-1.5 rounded-lg font-black transition ${
                    activeInputMode === 'microphone'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-[#fffbf2]/75'
                  }`}
                >
                  🎙️ 聽琴
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectInputMode('midi')}
                  className={`py-1.5 rounded-lg font-black transition ${
                    activeInputMode === 'midi'
                      ? 'bg-purple-500 text-white'
                      : 'text-[#fffbf2]/75'
                  }`}
                >
                  🎹 MIDI
                </button>
              </div>

              {/* Category & Age Filter Pills in Drawer */}
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-3 gap-1 bg-[#0e132b]/80 p-1 rounded-xl border border-[#e6c27a]/30 text-[11px] font-black">
                  {([
                    { id: 'all', label: '全部 (80)' },
                    { id: 'song', label: '🎵 名曲 (50)' },
                    { id: 'hanon', label: '🎹 哈農 (30)' },
                  ] as const).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`py-1.5 rounded-lg transition ${
                        categoryFilter === cat.id
                          ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b]'
                          : 'text-[#fffbf2]/75 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-5 gap-1 text-[11px] font-black">
                  {(['all', 4, 5, 6, 7] as const).map((ag) => (
                    <button
                      key={ag}
                      type="button"
                      onClick={() => setAgeFilter(ag)}
                      className={`py-1 rounded-lg border transition ${
                        ageFilter === ag
                          ? 'bg-blue-600 border-blue-400 text-white'
                          : 'bg-[#0e132b]/70 border-[#e6c27a]/25 text-slate-300 hover:text-white'
                      }`}
                    >
                      {ag === 'all' ? '全部' : `${ag}歲`}
                    </button>
                  ))}
                </div>
              </div>

              {/* 80 Stages List */}
              <div className="flex-1 min-h-[240px] overflow-y-auto flex flex-col gap-2 pr-0.5 scrollbar-thin">
                {filteredStages.map((stg) => {
                  const isSelected = stg.id === currentStage.id;
                  const stars = getPieceStars('shooter', stg.pieceId);
                  return (
                    <button
                      key={stg.id}
                      onClick={() => {
                        setCurrentStage(stg);
                        if (gameState === 'PLAYING') setGameState('IDLE');
                        setIsSongMenuOpen(false);
                      }}
                      className={`p-3 rounded-2xl border text-left transition-all flex items-center justify-between gap-2.5 shrink-0 ${
                        isSelected
                          ? 'bg-gradient-to-r from-indigo-900/70 to-blue-900/70 border-[#fcd34d] shadow-md ring-1 ring-amber-400/40'
                          : 'bg-slate-800/40 hover:bg-slate-800/80 border-slate-700/60 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xl shrink-0">{stg.badgeIcon}</span>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs sm:text-sm font-bold text-white truncate">
                            {stg.songName}
                          </span>
                          <span className="text-[10px] text-slate-400 truncate">
                            [{stg.targetAge}歲] {stg.sourceCategory === 'song' ? '名曲金曲' : '和弦與哈農'} · {stg.bpm} BPM
                          </span>
                        </div>
                      </div>
                      <span className="text-xs font-mono text-amber-400 shrink-0">
                        {'★'.repeat(stars)}
                        <span className="text-slate-600">{'★'.repeat(3 - stars)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Note Shooting Rules */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 flex flex-col gap-2 text-xs mt-auto">
                <span className="font-bold text-amber-300 flex items-center gap-1.5">
                  <span>📖</span>
                  <span>音符射擊消除規則</span>
                </span>
                <div className="grid grid-cols-3 gap-1.5 text-center font-mono">
                  <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
                    <span className="text-base block">♩</span>
                    <span className="text-[11px] text-sky-300 block font-bold">四分音符</span>
                    <span className="text-[10px] text-slate-400">射擊 1 次</span>
                  </div>
                  <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
                    <span className="text-base block">𝅗</span>
                    <span className="text-[11px] text-amber-300 block font-bold">二分音符</span>
                    <span className="text-[10px] text-slate-400">連擊 2 次</span>
                  </div>
                  <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
                    <span className="text-base block">𝅝</span>
                    <span className="text-[11px] text-rose-300 block font-bold">全音符</span>
                    <span className="text-[10px] text-slate-400">連擊 4 次</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Center: Grand Staff Shooter Canvas & Interactive Piano */}
        <div
          ref={containerRef}
          className="flex-1 relative flex flex-col justify-between overflow-hidden bg-slate-950"
        >
          {/* Native 60fps Grand Staff Canvas */}
          <div className="flex-1 w-full relative overflow-hidden">
            <canvas ref={canvasRef} className="w-full h-full block" />
          </div>

          {/* Bottom Interactive Piano Keyboard for Touch & Click */}
          <div className="w-full px-2 py-2 bg-[#0e132b]/95 border-t border-[#e6c27a]/30 z-10 backdrop-blur-md">
            <div className="max-w-4xl mx-auto flex items-center justify-center gap-1 overflow-x-auto scrollbar-none py-1">
              {interactiveKeys.map((k) => {
                const color = NOTE_PITCH_COLORS[k.sol] || '#38BDF8';
                return (
                  <button
                    key={k.midi}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleFireNote(k.midi, 'touch');
                    }}
                    className="flex-1 min-w-[42px] max-w-[58px] py-2.5 rounded-xl border-2 transition-all flex flex-col items-center justify-center gap-0.5 active:scale-95 shadow-md hover:brightness-110 cursor-pointer touch-manipulation"
                    style={{
                      borderColor: color,
                      backgroundColor: k.hand === 'right' ? 'rgba(30, 58, 138, 0.45)' : 'rgba(6, 78, 59, 0.45)',
                    }}
                  >
                    <span className="text-xs sm:text-sm font-black text-white">{k.sol}</span>
                    <span className="text-[10px] text-slate-300 font-mono">{k.note}</span>
                    <span className="text-[9px] px-1 py-0.2 rounded bg-slate-950/80 text-amber-300 font-mono">
                      {k.key}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Idle / Title Overlay Screen */}
          {gameState === 'IDLE' && (
            <div className="absolute inset-0 bg-[#0e132b]/88 backdrop-blur-md z-30 flex flex-col items-center justify-center p-4 sm:p-6 text-center overflow-y-auto">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-gradient-to-br from-[#fcd34d] via-[#d97706] to-[#9f1239] p-1 flex items-center justify-center shadow-2xl mb-3 animate-pulse shrink-0 border border-[#fde68a]/70">
                <span className="text-3xl sm:text-4xl">{currentStage.badgeIcon}</span>
              </div>

              <h2 className="text-xl sm:text-3xl font-black text-[#fffbf2] tracking-tight mb-1.5">
                🎯 {currentStage.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#fffbf2]/80 max-w-md leading-relaxed mb-4">
                {currentStage.description}
                <br />
                <strong className="text-[#fcd34d]">彈對五線譜上的音階，發射星光飛彈消滅音符！</strong>
              </p>

              <div className="grid grid-cols-2 gap-2.5 max-w-md w-full mb-4 text-left">
                <div className="bg-[#171e42]/90 border border-[#e6c27a]/35 rounded-xl p-2.5">
                  <span className="text-xs font-bold text-sky-300 block mb-0.5">🎼 上方藍色色塊</span>
                  <span className="text-[11px] text-[#fffbf2]/75 block">
                    右手高音譜表（中央 C 到高音 Do）
                  </span>
                </div>
                <div className="bg-[#171e42]/90 border border-[#e6c27a]/35 rounded-xl p-2.5">
                  <span className="text-xs font-bold text-emerald-300 block mb-0.5">🎵 下方綠色色塊</span>
                  <span className="text-[11px] text-[#fffbf2]/75 block">
                    左手低音譜表（低音 Do 到中央 C）
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full max-w-sm justify-center">
                <button
                  onClick={handleStartGame}
                  className="w-full sm:w-auto px-8 py-3 rounded-2xl bg-gradient-to-b from-[#fcd34d] to-[#d97706] hover:brightness-105 text-[#0e132b] border border-[#fde68a] text-base md:text-lg font-black shadow-xl shadow-amber-500/25 transition-all active:scale-95"
                >
                  ▶ 開始迎擊！
                </button>
                <button
                  type="button"
                  onClick={() => setIsSongMenuOpen(true)}
                  className="lg:hidden w-full sm:w-auto px-4 py-2.5 rounded-2xl bg-[#171e42] text-[#e6c27a] border border-[#e6c27a]/40 text-xs font-black active:scale-95"
                >
                  🗂️ 切換 80 首全曲庫與關卡
                </button>
              </div>
            </div>
          )}

          {/* Countdown Overlay (3-2-1-GO!) */}
          {gameState === 'COUNTDOWN' && (
            <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs z-30 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-7xl sm:text-9xl font-black font-mono text-amber-400 animate-ping">
                {countdownNumber}
              </span>
              <span className="text-base text-slate-200 font-bold mt-4">
                注意五線譜音符，準備射擊！
              </span>
            </div>
          )}

          {/* Pause Overlay */}
          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md z-30 flex flex-col items-center justify-center gap-4 p-6">
              <h3 className="text-2xl font-black text-white">遊戲已暫停</h3>
              <div className="flex items-center gap-3">
                <button
                  onClick={handlePauseToggle}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold transition active:scale-95"
                >
                  ▶ 繼續遊戲
                </button>
                <button
                  onClick={handleStartGame}
                  className="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-bold border border-slate-700 transition active:scale-95"
                >
                  🔄 重新開始
                </button>
              </div>
            </div>
          )}

          {/* Victory & Completion Summary Modal */}
          {gameState === 'FINISHED' && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-lg z-30 flex flex-col items-center justify-center p-4 overflow-y-auto">
              <div className="w-full max-w-md bg-slate-900 border-2 border-amber-400/80 rounded-3xl p-6 shadow-2xl flex flex-col items-center text-center animate-fade-in">
                {/* Star Rating */}
                <div className="flex items-center gap-2 mb-3">
                  {[1, 2, 3].map((star) => (
                    <span
                      key={star}
                      className={`text-4xl transition-transform ${
                        star <= starsEarned ? 'text-amber-400 scale-110 drop-shadow-[0_0_12px_rgba(251,191,36,0.8)]' : 'text-slate-600 opacity-40'
                      }`}
                    >
                      ★
                    </span>
                  ))}
                </div>

                <h3 className="text-2xl font-black text-white">通關大成功！</h3>
                <p className="text-xs text-amber-300 font-bold mb-4">
                  榮獲「{currentStage.badgeName}」榮譽勳章！
                </p>

                {/* Score & Stats */}
                <div className="w-full bg-slate-950/80 border border-slate-800 rounded-2xl p-4 flex flex-col gap-2.5 mb-5">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs text-slate-400">總得分</span>
                    <span className="text-xl font-mono font-black text-amber-300">
                      {score.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs text-slate-400">最大連擊 (Combo)</span>
                    <span className="text-sm font-mono font-black text-sky-400">
                      {maxCombo} 連中
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs text-slate-400">擊破音符數</span>
                    <span className="text-sm font-mono font-black text-emerald-400">
                      {destroyedCount} 個音符
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">防線剩餘護盾</span>
                    <span className="text-sm font-mono font-black text-amber-400">
                      {shieldHp}%
                    </span>
                  </div>
                </div>

                {/* Little Musician XP & Newly Unlocked Trophies Reward Card */}
                {lastRewardResult && (
                  <div className="w-full bg-gradient-to-br from-amber-950/60 via-slate-900 to-indigo-950/60 border border-[#e6c27a]/60 rounded-2xl p-3.5 mb-4 flex flex-col gap-2 text-left">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-[#fcd34d] flex items-center gap-1.5">
                        <span>{rewardsSnapshot.currentRank.icon}</span>
                        <span>Lv.{rewardsSnapshot.currentRank.level} {rewardsSnapshot.currentRank.title}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-mono font-black text-[11px]">
                        +{lastRewardResult.xpGained} XP ✨
                      </span>
                    </div>
                    {lastRewardResult.leveledUp && (
                      <div className="text-xs font-black text-emerald-300 animate-pulse">
                        🎉 恭喜晉升全新頭銜：{lastRewardResult.newRank.icon} {lastRewardResult.newRank.title}！
                      </div>
                    )}
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden border border-[#e6c27a]/30">
                      <div
                        className="h-full bg-gradient-to-r from-[#fcd34d] to-[#f59e0b] transition-all duration-500"
                        style={{ width: `${rewardsSnapshot.rankProgressPercent}%` }}
                      />
                    </div>
                    {lastRewardResult.newlyUnlockedTrophies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {lastRewardResult.newlyUnlockedTrophies.map((t) => (
                          <span
                            key={t.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-400 text-amber-200 text-[11px] font-black"
                          >
                            <span>🏆 新解鎖：{t.icon} {t.title}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-3 w-full">
                  <button
                    onClick={handleStartGame}
                    className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl font-black text-sm transition active:scale-95"
                  >
                    🔄 再次挑戰
                  </button>
                  <button
                    onClick={() => {
                      const list = filteredStages.length > 0 ? filteredStages : ALL_80_SHOOTER_STAGES;
                      const curIdx = list.findIndex((s) => s.id === currentStage.id);
                      const nextStage = list[(curIdx + 1) % list.length];
                      if (nextStage) setCurrentStage(nextStage);
                      setGameState('IDLE');
                    }}
                    className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-black text-sm shadow-md transition active:scale-95"
                  >
                    下一關挑戰 ➔
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Defeat & Re-challenge Modal Screen (防線失守 · 重新挑戰) */}
          {gameState === 'GAMEOVER' && (
            <div className="absolute inset-0 bg-slate-950/92 backdrop-blur-lg z-30 flex flex-col items-center justify-center p-4 overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
              <div className="w-full max-w-md bg-slate-900 border-2 border-rose-500/80 rounded-3xl p-6 shadow-2xl shadow-rose-950/70 flex flex-col items-center text-center">
                {/* Shield Broken Alert Icon */}
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-rose-600 to-red-700 p-1 flex items-center justify-center shadow-xl mb-4 animate-bounce">
                  <span className="text-4xl">🛡️💔</span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-black text-rose-400 tracking-tight mb-1">
                  防線失守！
                </h3>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-950/80 border border-rose-500/40 text-rose-300 font-mono text-xs font-bold mb-3">
                  <span>護盾已耗盡</span>
                  <span>·</span>
                  <span>剩餘 0%</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed mb-5 max-w-sm">
                  漏擊音符突破了終端防線！別灰心，注意看清五線譜上音符位於<strong>哪條線或哪個間</strong>，對齊下方琴鍵，調整呼吸再來挑戰一次吧！
                </p>

                {/* Performance Stats */}
                <div className="w-full bg-slate-950/80 border border-slate-800 rounded-2xl p-4 flex flex-col gap-2.5 mb-5 text-sm">
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                    <span className="text-xs text-slate-400">挑戰關卡</span>
                    <span className="font-bold text-amber-300 truncate max-w-[200px]">
                      {currentStage.title}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                    <span className="text-xs text-slate-400">已擊破音符</span>
                    <span className="font-mono font-bold text-white">
                      {destroyedCount} / {currentStage.notes.length} 個音符
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                    <span className="text-xs text-slate-400">漏擊次數</span>
                    <span className="font-mono font-bold text-rose-400">{missCount} 次</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                    <span className="text-xs text-slate-400">當前累積得分</span>
                    <span className="font-mono font-bold text-amber-400">
                      {score.toLocaleString()} 分
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">最高連擊 (Max Combo)</span>
                    <span className="font-mono font-bold text-sky-400">{maxCombo} 連中</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col sm:flex-row gap-3 w-full">
                  <button
                    onClick={handleStartGame}
                    className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-rose-600 via-red-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-black text-sm sm:text-base shadow-lg shadow-rose-600/30 transition active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>🔄</span>
                    <span>立即重新挑戰</span>
                  </button>
                  <button
                    onClick={() => {
                      setGameState('IDLE');
                      setIsSongDropdownOpen(true);
                    }}
                    className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm border border-slate-700 transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>🗂️</span>
                    <span>更換關卡</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
