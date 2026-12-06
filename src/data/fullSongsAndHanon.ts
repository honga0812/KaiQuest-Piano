import { TargetNote, AgeBand } from '../types/piano';
import { GOLDEN_SONGS_AGE_4_AND_5 } from './goldenSongsAge4And5';
import { GOLDEN_SONGS_AGE_6_AND_7 } from './goldenSongsAge6And7';
import { ALL_HANON_TECHNIQUES } from './hanonTechniquesData';

export interface FullPiece {
  id: string;
  category: 'song' | 'hanon';
  subCategory?: 'nursery' | 'classic' | 'kids_channel' | 'chord' | 'hanon';
  isVip?: boolean;
  title: string;
  titleEn: string;
  subtitle: string;
  composerOrOrigin: string;
  character: 'kai' | 'eli_lion' | 'sanjuro' | 'gaga_duck' | 'guanguan_bunny';
  characterPrompt: string;
  characterPromptEn: string;
  bpm: number;
  timeSignature: [number, number];
  keySignature: string;
  focusSkill: string;
  description: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  targetAge: AgeBand;
  notes: TargetNote[];
}

// -------------------------------------------------------------
// 1. ALL GOLDEN CLASSICS (50 FAMILIAR SONGS & KIDS HITS, AGES 4-7)
//    First 15 songs are Free; remaining 35 marked isVip: true
// -------------------------------------------------------------
export const FULL_SONGS_COLLECTION: FullPiece[] = [
  ...GOLDEN_SONGS_AGE_4_AND_5,
  ...GOLDEN_SONGS_AGE_6_AND_7,
].map((piece, idx) => ({
  ...piece,
  isVip: piece.isVip ?? idx >= 15,
}));

// -------------------------------------------------------------
// 2. ALL HANON & CHORD ACCOMPANIMENT EXERCISES (30 PIECES, AGES 4-7)
//    First 10 pieces are Free; remaining 20 marked isVip: true
// -------------------------------------------------------------
export const HANON_TECHNIQUES_COLLECTION: FullPiece[] = [
  ...ALL_HANON_TECHNIQUES,
].map((piece, idx) => ({
  ...piece,
  isVip: piece.isVip ?? idx >= 10,
}));

export function getPiecesByCategoryAndAge(category: 'song' | 'hanon', age: 'all' | AgeBand): FullPiece[] {
  const collection = category === 'song' ? FULL_SONGS_COLLECTION : HANON_TECHNIQUES_COLLECTION;
  if (age === 'all') return collection;
  return collection.filter((p) => p.targetAge === age);
}
