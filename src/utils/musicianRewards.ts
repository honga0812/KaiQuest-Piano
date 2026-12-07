/**
 * Little Musician Progression & Trophy Rewards Engine
 * Persisted cleanly under 'kai_piano_musician_rewards_v1' without touching existing storage keys.
 */

export interface MusicianRank {
  level: number;
  title: string;
  icon: string;
  minXp: number;
}

export const MUSICIAN_RANKS: MusicianRank[] = [
  { level: 1, title: '萌芽小琴童', icon: '🌱', minXp: 0 },
  { level: 2, title: '節奏小精靈', icon: '🎵', minXp: 80 },
  { level: 3, title: '旋律小探險家', icon: '⭐', minXp: 200 },
  { level: 4, title: '和弦小魔法師', icon: '🎼', minXp: 380 },
  { level: 5, title: '小小演奏家', icon: '🏆', minXp: 620 },
  { level: 6, title: '皇家小小音樂家', icon: '👑', minXp: 950 },
];

export type TrophyId =
  | 'first_spark'
  | 'happy_birthday'
  | 'rhythm_star'
  | 'shooter_ace'
  | 'hanon_flash'
  | 'combo_master'
  | 'streak_3'
  | 'streak_7'
  | 'songs_15'
  | 'songs_40'
  | 'all_hanon_30'
  | 'grand_maestro_80';

export interface TrophyDefinition {
  id: TrophyId;
  title: string;
  icon: string;
  description: string;
  target: number;
}

export const TROPHY_DEFINITIONS: TrophyDefinition[] = [
  {
    id: 'first_spark',
    title: '初試啼聲新星盃',
    icon: '🌟',
    description: '完成 1 次遊戲挑戰',
    target: 1,
  },
  {
    id: 'happy_birthday',
    title: '生日快樂慶生盃',
    icon: '🎂',
    description: '完成《生日快樂歌》',
    target: 1,
  },
  {
    id: 'rhythm_star',
    title: '節奏小精靈金盃',
    icon: '⚡',
    description: '節奏捕捉累計獲得 10 顆星',
    target: 10,
  },
  {
    id: 'shooter_ace',
    title: '音符神射手金盃',
    icon: '🎯',
    description: '音符射擊累計獲得 10 顆星',
    target: 10,
  },
  {
    id: 'hanon_flash',
    title: '哈農閃電手指盃',
    icon: '🎹',
    description: '完成 5 首和弦與哈農',
    target: 5,
  },
  {
    id: 'combo_master',
    title: '連擊不間斷金盃',
    icon: '🔥',
    description: '單局達 15 Combo 以上',
    target: 15,
  },
  {
    id: 'streak_3',
    title: '三日練琴火炬盃',
    icon: '🏮',
    description: '連續練琴 3 天',
    target: 3,
  },
  {
    id: 'streak_7',
    title: '七日黃金皇冠盃',
    icon: '👑',
    description: '連續練琴 7 天',
    target: 7,
  },
  {
    id: 'songs_15',
    title: '音樂小收藏家盃',
    icon: '🎵',
    description: '累計挑戰完成 15 首不同曲目',
    target: 15,
  },
  {
    id: 'songs_40',
    title: '演奏廳達人金盃',
    icon: '🎻',
    description: '累計挑戰完成 40 首不同曲目',
    target: 40,
  },
  {
    id: 'all_hanon_30',
    title: '三十和弦哈農大師盃',
    icon: '🎼',
    description: '完成全部 30 首和弦與哈農',
    target: 30,
  },
  {
    id: 'grand_maestro_80',
    title: '皇家小小音樂家終極金盃',
    icon: '🏆',
    description: '達到 Lv.6 皇家小小音樂家或獲得 150 顆星',
    target: 150,
  },
];

export interface DailyQuestItem {
  id: 'daily_rhythm' | 'daily_shooter' | 'daily_notes';
  title: string;
  icon: string;
  xpReward: number;
  current: number;
  target: number;
  completed: boolean;
}

export interface TrophyStatus extends TrophyDefinition {
  unlocked: boolean;
  unlockedAt?: number;
  current: number;
}

export interface RewardsSnapshot {
  totalXp: number;
  currentRank: MusicianRank;
  nextRank: MusicianRank | null;
  xpToNextRank: number;
  rankProgressPercent: number;
  streakDays: number;
  totalStars: number;
  rhythmStarsTotal: number;
  shooterStarsTotal: number;
  rhythmClearedCount: number;
  shooterClearedCount: number;
  uniquePiecesClearedCount: number;
  hanonClearedCount: number;
  todayDate: string;
  dailyQuests: DailyQuestItem[];
  dailyCompletedCount: number;
  allDailyCompleted: boolean;
  dailyChestClaimed: boolean;
  canClaimDailyChest: boolean;
  trophies: TrophyStatus[];
  unlockedTrophyCount: number;
  totalTrophyCount: number;
  pieceStars: {
    rhythm: Record<string, number>;
    shooter: Record<string, number>;
  };
}

export interface RecordGameCompletionInput {
  mode: 'rhythm' | 'shooter' | 'song' | 'lesson';
  pieceId: string;
  category: 'song' | 'hanon';
  stars: 1 | 2 | 3;
  score?: number;
  hits?: number;
  maxCombo?: number;
}

export interface RecordGameCompletionResult {
  xpGained: number;
  newlyUnlockedTrophies: TrophyDefinition[];
  leveledUp: boolean;
  newRank: MusicianRank;
}

export interface ClaimDailyChestResult {
  claimed: boolean;
  xpGained: number;
  streakDays: number;
  leveledUp: boolean;
  newRank: MusicianRank;
  newlyUnlockedTrophies: TrophyDefinition[];
}

interface DailyProgressRecord {
  date: string;
  rhythmRuns: number;
  shooterRuns: number;
  notesHit: number;
  rewardedQuestIds: string[];
  chestClaimed: boolean;
}

interface StoredRewardsData {
  totalXp: number;
  streakDays: number;
  lastStreakDate: string | null;
  totalChallengesCompleted: number;
  bestMaxCombo: number;
  rhythmStars: Record<string, number>;
  shooterStars: Record<string, number>;
  clearedPieceIds: string[];
  clearedHanonIds: string[];
  unlockedTrophies: Record<string, number>; // trophyId -> timestamp
  daily: DailyProgressRecord;
}

const STORAGE_KEY = 'kai_piano_musician_rewards_v1';

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createEmptyDaily(date: string): DailyProgressRecord {
  return {
    date,
    rhythmRuns: 0,
    shooterRuns: 0,
    notesHit: 0,
    rewardedQuestIds: [],
    chestClaimed: false,
  };
}

function createDefaultState(): StoredRewardsData {
  return {
    totalXp: 0,
    streakDays: 0,
    lastStreakDate: null,
    totalChallengesCompleted: 0,
    bestMaxCombo: 0,
    rhythmStars: {},
    shooterStars: {},
    clearedPieceIds: [],
    clearedHanonIds: [],
    unlockedTrophies: {},
    daily: createEmptyDaily(getTodayDateString()),
  };
}

function loadState(): StoredRewardsData {
  const today = getTodayDateString();
  if (typeof window === 'undefined') {
    return createDefaultState();
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<StoredRewardsData>;
    const base = createDefaultState();
    const merged: StoredRewardsData = {
      ...base,
      ...parsed,
      rhythmStars: parsed.rhythmStars || {},
      shooterStars: parsed.shooterStars || {},
      clearedPieceIds: Array.isArray(parsed.clearedPieceIds) ? parsed.clearedPieceIds : [],
      clearedHanonIds: Array.isArray(parsed.clearedHanonIds) ? parsed.clearedHanonIds : [],
      unlockedTrophies: parsed.unlockedTrophies || {},
      daily:
        parsed.daily && parsed.daily.date === today
          ? {
              ...createEmptyDaily(today),
              ...parsed.daily,
              rewardedQuestIds: Array.isArray(parsed.daily.rewardedQuestIds)
                ? parsed.daily.rewardedQuestIds
                : [],
            }
          : createEmptyDaily(today),
    };
    return merged;
  } catch {
    return createDefaultState();
  }
}

function saveState(state: StoredRewardsData): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

function getRankForXp(xp: number): MusicianRank {
  let rank = MUSICIAN_RANKS[0];
  for (const r of MUSICIAN_RANKS) {
    if (xp >= r.minXp) {
      rank = r;
    }
  }
  return rank;
}

function sumValues(rec: Record<string, number>): number {
  let total = 0;
  for (const v of Object.values(rec)) {
    total += Number(v) || 0;
  }
  return total;
}

function computeTrophyCurrent(state: StoredRewardsData, id: TrophyId): number {
  const rhythmStarsTotal = sumValues(state.rhythmStars);
  const shooterStarsTotal = sumValues(state.shooterStars);
  const totalStars = rhythmStarsTotal + shooterStarsTotal;
  const rank = getRankForXp(state.totalXp);

  switch (id) {
    case 'first_spark':
      return Math.min(1, state.totalChallengesCompleted);
    case 'happy_birthday': {
      const hasBirthday = state.clearedPieceIds.some(
        (pid) => /birthday/i.test(pid) || pid.includes('生日快樂')
      );
      return hasBirthday ? 1 : 0;
    }
    case 'rhythm_star':
      return rhythmStarsTotal;
    case 'shooter_ace':
      return shooterStarsTotal;
    case 'hanon_flash':
      return state.clearedHanonIds.length;
    case 'combo_master':
      return state.bestMaxCombo;
    case 'streak_3':
      return state.streakDays;
    case 'streak_7':
      return state.streakDays;
    case 'songs_15':
      return state.clearedPieceIds.length;
    case 'songs_40':
      return state.clearedPieceIds.length;
    case 'all_hanon_30':
      return state.clearedHanonIds.length;
    case 'grand_maestro_80':
      return rank.level >= 6 ? 150 : totalStars;
    default:
      return 0;
  }
}

function evaluateAndUnlockTrophies(state: StoredRewardsData): TrophyDefinition[] {
  const newlyUnlocked: TrophyDefinition[] = [];
  const now = Date.now();

  for (const def of TROPHY_DEFINITIONS) {
    if (state.unlockedTrophies[def.id]) continue;
    const current = computeTrophyCurrent(state, def.id);
    if (current >= def.target) {
      state.unlockedTrophies[def.id] = now;
      newlyUnlocked.push(def);
    }
  }

  return newlyUnlocked;
}

function buildDailyQuests(daily: DailyProgressRecord): DailyQuestItem[] {
  return [
    {
      id: 'daily_rhythm',
      title: '完成 1 場「節奏捕捉」挑戰',
      icon: '⚡',
      xpReward: 25,
      current: Math.min(1, daily.rhythmRuns),
      target: 1,
      completed: daily.rhythmRuns >= 1,
    },
    {
      id: 'daily_shooter',
      title: '完成 1 關「音符射擊」挑戰',
      icon: '🎯',
      xpReward: 25,
      current: Math.min(1, daily.shooterRuns),
      target: 1,
      completed: daily.shooterRuns >= 1,
    },
    {
      id: 'daily_notes',
      title: '累計彈中 30 個精準音符',
      icon: '🎹',
      xpReward: 30,
      current: Math.min(30, daily.notesHit),
      target: 30,
      completed: daily.notesHit >= 30,
    },
  ];
}

let currentState: StoredRewardsData = loadState();
const listeners: Set<(snapshot: RewardsSnapshot) => void> = new Set();

function ensureToday(state: StoredRewardsData): void {
  const today = getTodayDateString();
  if (state.daily.date !== today) {
    state.daily = createEmptyDaily(today);
  }
}

function buildSnapshot(state: StoredRewardsData): RewardsSnapshot {
  ensureToday(state);

  const currentRank = getRankForXp(state.totalXp);
  const nextRank =
    MUSICIAN_RANKS.find((r) => r.level === currentRank.level + 1) || null;
  const xpToNextRank = nextRank ? Math.max(0, nextRank.minXp - state.totalXp) : 0;
  const rankProgressPercent = nextRank
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((state.totalXp - currentRank.minXp) /
              (nextRank.minXp - currentRank.minXp)) *
              100
          )
        )
      )
    : 100;

  const rhythmStarsTotal = sumValues(state.rhythmStars);
  const shooterStarsTotal = sumValues(state.shooterStars);
  const totalStars = rhythmStarsTotal + shooterStarsTotal;

  const dailyQuests = buildDailyQuests(state.daily);
  const dailyCompletedCount = dailyQuests.filter((q) => q.completed).length;
  const allDailyCompleted = dailyCompletedCount === dailyQuests.length;
  const canClaimDailyChest = allDailyCompleted && !state.daily.chestClaimed;

  const trophies: TrophyStatus[] = TROPHY_DEFINITIONS.map((def) => {
    const unlockedAt = state.unlockedTrophies[def.id];
    const current = computeTrophyCurrent(state, def.id);
    return {
      ...def,
      unlocked: Boolean(unlockedAt),
      unlockedAt,
      current: Math.min(def.target, current),
    };
  });

  return {
    totalXp: state.totalXp,
    currentRank,
    nextRank,
    xpToNextRank,
    rankProgressPercent,
    streakDays: state.streakDays,
    totalStars,
    rhythmStarsTotal,
    shooterStarsTotal,
    rhythmClearedCount: Object.keys(state.rhythmStars).length,
    shooterClearedCount: Object.keys(state.shooterStars).length,
    uniquePiecesClearedCount: state.clearedPieceIds.length,
    hanonClearedCount: state.clearedHanonIds.length,
    todayDate: state.daily.date,
    dailyQuests,
    dailyCompletedCount,
    allDailyCompleted,
    dailyChestClaimed: state.daily.chestClaimed,
    canClaimDailyChest,
    trophies,
    unlockedTrophyCount: trophies.filter((t) => t.unlocked).length,
    totalTrophyCount: trophies.length,
    pieceStars: {
      rhythm: { ...state.rhythmStars },
      shooter: { ...state.shooterStars },
    },
  };
}

function notifyListeners(): void {
  const snap = buildSnapshot(currentState);
  listeners.forEach((fn) => fn(snap));
}

export function getRewardsSnapshot(): RewardsSnapshot {
  return buildSnapshot(currentState);
}

export function getPieceStars(mode: 'rhythm' | 'shooter', pieceId: string): number {
  const map = mode === 'rhythm' ? currentState.rhythmStars : currentState.shooterStars;
  return map[pieceId] || 0;
}

export function recordGameCompletion(
  input: RecordGameCompletionInput
): RecordGameCompletionResult {
  ensureToday(currentState);

  const prevRank = getRankForXp(currentState.totalXp);
  const stars = Math.max(1, Math.min(3, input.stars)) as 1 | 2 | 3;

  // Base XP: 15 / 25 / 35 by stars + first-clear bonus
  let xpGained = stars === 3 ? 35 : stars === 2 ? 25 : 15;

  currentState.totalChallengesCompleted += 1;

  if (input.maxCombo && input.maxCombo > currentState.bestMaxCombo) {
    currentState.bestMaxCombo = input.maxCombo;
  }

  // Track unique cleared pieces & hanon
  if (input.pieceId && !currentState.clearedPieceIds.includes(input.pieceId)) {
    currentState.clearedPieceIds.push(input.pieceId);
    xpGained += 10; // First-time piece discovery bonus
  }
  if (
    input.category === 'hanon' &&
    input.pieceId &&
    !currentState.clearedHanonIds.includes(input.pieceId)
  ) {
    currentState.clearedHanonIds.push(input.pieceId);
  }

  // Track best stars per mode
  if (input.mode === 'rhythm') {
    const prev = currentState.rhythmStars[input.pieceId] || 0;
    if (stars > prev) {
      currentState.rhythmStars[input.pieceId] = stars;
    }
    currentState.daily.rhythmRuns += 1;
  } else if (input.mode === 'shooter') {
    const prev = currentState.shooterStars[input.pieceId] || 0;
    if (stars > prev) {
      currentState.shooterStars[input.pieceId] = stars;
    }
    currentState.daily.shooterRuns += 1;
  }

  // Accumulate daily notes hit
  const hitsAdded = Math.max(0, Math.round(input.hits ?? stars * 8));
  currentState.daily.notesHit += hitsAdded;

  // Award daily quest XP automatically when each quest crosses completion
  const quests = buildDailyQuests(currentState.daily);
  for (const q of quests) {
    if (q.completed && !currentState.daily.rewardedQuestIds.includes(q.id)) {
      currentState.daily.rewardedQuestIds.push(q.id);
      xpGained += q.xpReward;
    }
  }

  currentState.totalXp += xpGained;

  const newlyUnlockedTrophies = evaluateAndUnlockTrophies(currentState);
  // Bonus +15 XP per newly unlocked trophy
  if (newlyUnlockedTrophies.length > 0) {
    currentState.totalXp += newlyUnlockedTrophies.length * 15;
  }

  const newRank = getRankForXp(currentState.totalXp);
  const leveledUp = newRank.level > prevRank.level;

  // Re-check grand_maestro_80 in case rank just hit Lv.6
  if (leveledUp) {
    const extraTrophies = evaluateAndUnlockTrophies(currentState);
    newlyUnlockedTrophies.push(...extraTrophies);
  }

  saveState(currentState);
  notifyListeners();

  return {
    xpGained,
    newlyUnlockedTrophies,
    leveledUp,
    newRank,
  };
}

export function claimDailyChest(): ClaimDailyChestResult {
  ensureToday(currentState);

  const quests = buildDailyQuests(currentState.daily);
  const allDone = quests.every((q) => q.completed);

  if (!allDone || currentState.daily.chestClaimed) {
    const rank = getRankForXp(currentState.totalXp);
    return {
      claimed: false,
      xpGained: 0,
      streakDays: currentState.streakDays,
      leveledUp: false,
      newRank: rank,
      newlyUnlockedTrophies: [],
    };
  }

  const prevRank = getRankForXp(currentState.totalXp);
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();

  if (currentState.lastStreakDate === yesterday) {
    currentState.streakDays += 1;
  } else if (currentState.lastStreakDate !== today) {
    currentState.streakDays = Math.max(1, currentState.streakDays + 1);
  }
  currentState.lastStreakDate = today;
  currentState.daily.chestClaimed = true;

  const chestXp = 60;
  currentState.totalXp += chestXp;

  const newlyUnlockedTrophies = evaluateAndUnlockTrophies(currentState);
  const newRank = getRankForXp(currentState.totalXp);
  const leveledUp = newRank.level > prevRank.level;

  saveState(currentState);
  notifyListeners();

  return {
    claimed: true,
    xpGained: chestXp,
    streakDays: currentState.streakDays,
    leveledUp,
    newRank,
    newlyUnlockedTrophies,
  };
}

export function subscribeRewards(
  listener: (snapshot: RewardsSnapshot) => void
): () => void {
  listeners.add(listener);
  listener(buildSnapshot(currentState));
  return () => {
    listeners.delete(listener);
  };
}
