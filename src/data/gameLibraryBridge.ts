import {
  FULL_SONGS_COLLECTION,
  HANON_TECHNIQUES_COLLECTION,
  FullPiece,
} from './fullSongsAndHanon';
import {
  RhythmCatchTrack,
  RhythmCatchLane,
  RhythmCatchNote,
} from './rhythmCatchSongs';
import {
  ShooterStage,
  ShooterNoteDefinition,
} from './staffShooterSongs';

export interface ExtendedRhythmTrack extends RhythmCatchTrack {
  sourceCategory: 'song' | 'hanon';
  targetAge: 4 | 5 | 6 | 7;
  pieceId: string;
}

export interface ExtendedShooterStage extends ShooterStage {
  sourceCategory: 'song' | 'hanon';
  targetAge: 4 | 5 | 6 | 7;
  pieceId: string;
}

/**
 * 8 Standard Orff Rainbow Lanes (C4 Do -> C5 High Do')
 * Covers a complete octave so every melody & chord note across all 80 pieces
 * maps cleanly to a playable lane via natural octave folding.
 */
export const STANDARD_8_LANES: RhythmCatchLane[] = [
  {
    noteName: 'C4',
    midiNote: 60,
    solfege: 'Do',
    keyLabel: 'A',
    keyNum: '1',
    colorHex: '#EF4444',
    tailwindBg: 'bg-rose-500',
    tailwindBorder: 'border-rose-400',
    tailwindText: 'text-rose-400',
    glowColor: 'rgba(239, 68, 68, 0.6)',
  },
  {
    noteName: 'D4',
    midiNote: 62,
    solfege: 'Re',
    keyLabel: 'S',
    keyNum: '2',
    colorHex: '#F97316',
    tailwindBg: 'bg-amber-500',
    tailwindBorder: 'border-amber-400',
    tailwindText: 'text-amber-400',
    glowColor: 'rgba(249, 115, 22, 0.6)',
  },
  {
    noteName: 'E4',
    midiNote: 64,
    solfege: 'Mi',
    keyLabel: 'D',
    keyNum: '3',
    colorHex: '#EAB308',
    tailwindBg: 'bg-yellow-400',
    tailwindBorder: 'border-yellow-300',
    tailwindText: 'text-yellow-400',
    glowColor: 'rgba(234, 179, 8, 0.6)',
  },
  {
    noteName: 'F4',
    midiNote: 65,
    solfege: 'Fa',
    keyLabel: 'F',
    keyNum: '4',
    colorHex: '#10B981',
    tailwindBg: 'bg-emerald-500',
    tailwindBorder: 'border-emerald-400',
    tailwindText: 'text-emerald-400',
    glowColor: 'rgba(16, 185, 129, 0.6)',
  },
  {
    noteName: 'G4',
    midiNote: 67,
    solfege: 'Sol',
    keyLabel: 'J',
    keyNum: '5',
    colorHex: '#0EA5E9',
    tailwindBg: 'bg-sky-500',
    tailwindBorder: 'border-sky-400',
    tailwindText: 'text-sky-400',
    glowColor: 'rgba(14, 165, 233, 0.6)',
  },
  {
    noteName: 'A4',
    midiNote: 69,
    solfege: 'La',
    keyLabel: 'K',
    keyNum: '6',
    colorHex: '#6366F1',
    tailwindBg: 'bg-indigo-500',
    tailwindBorder: 'border-indigo-400',
    tailwindText: 'text-indigo-400',
    glowColor: 'rgba(99, 102, 241, 0.6)',
  },
  {
    noteName: 'B4',
    midiNote: 71,
    solfege: 'Ti',
    keyLabel: 'L',
    keyNum: '7',
    colorHex: '#A855F7',
    tailwindBg: 'bg-purple-500',
    tailwindBorder: 'border-purple-400',
    tailwindText: 'text-purple-400',
    glowColor: 'rgba(168, 85, 247, 0.6)',
  },
  {
    noteName: 'C5',
    midiNote: 72,
    solfege: "Do'",
    keyLabel: ';',
    keyNum: '8',
    colorHex: '#EC4899',
    tailwindBg: 'bg-pink-500',
    tailwindBorder: 'border-pink-400',
    tailwindText: 'text-pink-400',
    glowColor: 'rgba(236, 72, 153, 0.6)',
  },
];

const MENTOR_META: Record<
  FullPiece['character'],
  { name: string; avatar: string }
> = {
  kai: { name: '探險家 Kai', avatar: '🦊' },
  eli_lion: { name: '暖暖獅子 Eli', avatar: '🦁' },
  sanjuro: { name: '三十郎貓頭鷹大師', avatar: '🦉' },
  gaga_duck: { name: '嘎嘎鴨', avatar: '🦆' },
  guanguan_bunny: { name: '罐罐兔', avatar: '🐰' },
};

const SONG_BADGE_ICONS = ['🌟', '🎵', '🎶', '🎂', '🌈', '🦋', '🐬', '👑', '🎻', '✨'];
const HANON_BADGE_ICONS = ['⚡', '🔥', '🎹', '💫', '🏅', '🎯'];

/**
 * Maps any MIDI note into laneIndex 0..7 (C4..C5).
 * Notes >= C5 with pitch class C map to lane 7 (High Do');
 * all other notes fold naturally by diatonic pitch class into 0..6.
 */
function mapMidiToLaneIndex(midiNote: number): number {
  const pc = ((midiNote % 12) + 12) % 12;
  if (pc === 0 && midiNote >= 72) {
    return 7; // High C5+ -> Do' lane
  }
  switch (pc) {
    case 0:
      return 0; // C -> Do
    case 1:
    case 2:
      return 1; // C#/D -> Re
    case 3:
    case 4:
      return 2; // D#/E -> Mi
    case 5:
      return 3; // F -> Fa
    case 6:
    case 7:
      return 4; // F#/G -> Sol
    case 8:
    case 9:
      return 5; // G#/A -> La
    case 10:
    case 11:
    default:
      return 6; // A#/B -> Ti
  }
}

function mapDifficulty(diff: 1 | 2 | 3 | 4 | 5): 'easy' | 'normal' | 'hard' | 'master' {
  if (diff <= 1) return 'easy';
  if (diff === 2) return 'normal';
  if (diff <= 4) return 'hard';
  return 'master';
}

function mapRhythmCategory(piece: FullPiece): 'beginner' | 'classic' | 'arcade' | 'speed' {
  if (piece.category === 'hanon') {
    return piece.difficulty >= 4 ? 'speed' : 'arcade';
  }
  if (piece.targetAge === 4 || piece.difficulty === 1) return 'beginner';
  if (piece.subCategory === 'kids_channel') return 'arcade';
  return 'classic';
}

function convertPieceToRhythmTrack(
  piece: FullPiece,
  index: number
): ExtendedRhythmTrack {
  const mentorInfo = MENTOR_META[piece.character] || MENTOR_META.kai;
  let currentBeat = 4; // 4-beat count-in lead time

  const notes: RhythmCatchNote[] = piece.notes.map((n, noteIdx) => {
    const duration = Math.max(0.5, n.durationBeats || 1);
    const laneIndex = mapMidiToLaneIndex(n.midiNote);
    const item: RhythmCatchNote = {
      id: `${piece.id}-r-${noteIdx + 1}`,
      midiNote: n.midiNote,
      noteName: n.noteName,
      solfege: n.solfege,
      laneIndex,
      timeBeat: Math.round(currentBeat * 100) / 100,
      durationBeats: duration,
      lyrics: n.lyrics,
    };
    currentBeat += duration;
    return item;
  });

  const iconPool = piece.category === 'hanon' ? HANON_BADGE_ICONS : SONG_BADGE_ICONS;
  const badgeIcon = iconPool[index % iconPool.length];

  return {
    id: `rhythm-${piece.id}`,
    pieceId: piece.id,
    sourceCategory: piece.category,
    targetAge: piece.targetAge,
    title: piece.title,
    titleEn: piece.titleEn,
    composer: piece.composerOrOrigin,
    category: mapRhythmCategory(piece),
    difficulty: mapDifficulty(piece.difficulty),
    bpm: Math.max(56, Math.min(132, piece.bpm || 80)),
    timeSignature: piece.timeSignature || [4, 4],
    mentor: piece.character,
    mentorName: mentorInfo.name,
    mentorAvatar: mentorInfo.avatar,
    themeDescription: piece.description || piece.subtitle,
    lanes: STANDARD_8_LANES,
    notes,
    totalBeats: Math.ceil(currentBeat + 4),
    badgeName: `${piece.title}節奏星`,
    badgeIcon,
  };
}

function convertPieceToShooterStage(
  piece: FullPiece,
  index: number
): ExtendedShooterStage {
  let hasTreble = false;
  let hasBass = false;
  let currentBeat = 0;

  const notes: ShooterNoteDefinition[] = piece.notes.map((n, noteIdx) => {
    const duration = Math.max(0.5, n.durationBeats || 1);
    const hand: 'right' | 'left' = n.hand === 'left' || n.midiNote < 60 ? 'left' : 'right';
    if (hand === 'left' || n.midiNote < 60) {
      hasBass = true;
    } else {
      hasTreble = true;
    }

    const maxHp = duration >= 4 ? 3 : duration >= 2 ? 2 : 1;
    const item: ShooterNoteDefinition = {
      id: `${piece.id}-s-${noteIdx + 1}`,
      midiNote: n.midiNote,
      noteName: n.noteName,
      solfege: n.solfege,
      hand,
      durationBeats: duration,
      maxHp,
      timeBeat: Math.round(currentBeat * 100) / 100,
      lyrics: n.lyrics,
    };

    // Give comfortable spacing for kids to read and shoot notes on the staff
    currentBeat += Math.max(1.0, duration * 1.15);
    return item;
  });

  const clefsUsed: ('treble' | 'bass')[] = [];
  if (hasTreble) clefsUsed.push('treble');
  if (hasBass) clefsUsed.push('bass');
  if (clefsUsed.length === 0) clefsUsed.push('treble');

  const iconPool = piece.category === 'hanon' ? HANON_BADGE_ICONS : SONG_BADGE_ICONS;
  const badgeIcon = iconPool[index % iconPool.length];
  const levelNum = index + 1;

  return {
    id: `shooter-${piece.id}`,
    pieceId: piece.id,
    sourceCategory: piece.category,
    targetAge: piece.targetAge,
    levelNumber: levelNum,
    stageNumber: 1,
    title: `第 ${levelNum} 關：${piece.title}`,
    titleEn: piece.titleEn,
    songName: piece.title,
    composer: piece.composerOrOrigin,
    bpm: Math.max(52, Math.min(110, Math.round((piece.bpm || 76) * 0.88))),
    timeSignature: piece.timeSignature || [4, 4],
    clefsUsed,
    description: piece.description || piece.subtitle,
    characterPrompt: piece.characterPrompt || '看準五線譜上的音符，彈對琴鍵發射星光飛彈！',
    badgeName: `${piece.title}神射手`,
    badgeIcon,
    notes,
    totalBeats: Math.ceil(currentBeat + 4),
  };
}

const ALL_80_PIECES: FullPiece[] = [
  ...FULL_SONGS_COLLECTION,
  ...HANON_TECHNIQUES_COLLECTION,
];

/**
 * Exact 80 Rhythm Catch tracks: 50 Golden Classics + 30 Hanon & Chord Exercises
 */
export const ALL_80_RHYTHM_TRACKS: ExtendedRhythmTrack[] = ALL_80_PIECES.map(
  (piece, idx) => convertPieceToRhythmTrack(piece, idx)
);

/**
 * Exact 80 Staff Shooter stages: 50 Golden Classics + 30 Hanon & Chord Exercises
 */
export const ALL_80_SHOOTER_STAGES: ExtendedShooterStage[] = ALL_80_PIECES.map(
  (piece, idx) => convertPieceToShooterStage(piece, idx)
);
