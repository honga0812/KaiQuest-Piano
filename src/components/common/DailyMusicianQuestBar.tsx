import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  claimDailyChest,
  getRewardsSnapshot,
  RewardsSnapshot,
  subscribeRewards,
} from '../../utils/musicianRewards';
import { pianoSynth } from '../../audio/pianoSynthesizer';

interface DailyMusicianQuestBarProps {
  onOpenRhythm?: () => void;
  onOpenShooter?: () => void;
  className?: string;
}

export const DailyMusicianQuestBar: React.FC<DailyMusicianQuestBarProps> = ({
  onOpenRhythm,
  onOpenShooter,
  className = '',
}) => {
  const [rewards, setRewards] = useState<RewardsSnapshot>(() => getRewardsSnapshot());
  const [isOpen, setIsOpen] = useState(false);
  const [chestToast, setChestToast] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = subscribeRewards((snap) => setRewards(snap));
    return unsub;
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('touchstart', handleOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [isOpen]);

  const handleClaimChest = () => {
    const res = claimDailyChest();
    if (res.claimed) {
      pianoSynth.playFanfare();
      confetti({
        particleCount: 65,
        spread: 75,
        origin: { y: 0.35 },
        colors: ['#FDE047', '#F59E0B', '#10B981', '#38BDF8', '#F472B6'],
      });
      setChestToast(`🎁 每日音樂寶箱開啟！獲得 +${res.xpGained} XP · 連勝 ${res.streakDays} 天！`);
      window.setTimeout(() => setChestToast(null), 4000);
    }
  };

  return (
    <div ref={barRef} className={`relative w-full z-40 shrink-0 ${className}`}>
      {/* Compact Motivation Pill Strip */}
      <button
        type="button"
        onClick={() => setIsOpen((p) => !p)}
        className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-[#171e42]/95 via-[#1d2552]/95 to-[#171e42]/95 hover:brightness-110 border border-[#e6c27a]/45 shadow-sm text-[#fffbf2] text-[11px] sm:text-xs font-black transition active:scale-[0.995]"
        aria-expanded={isOpen}
      >
        {/* Left: Rank + Mini XP Progress */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#fde68a] to-[#f59e0b] text-[#0e132b] font-black shrink-0">
            <span>{rewards.currentRank.icon}</span>
            <span>
              Lv.{rewards.currentRank.level} {rewards.currentRank.title}
            </span>
          </span>
          <div className="hidden md:flex items-center gap-1.5 min-w-[90px]">
            <div className="w-20 h-2 rounded-full bg-[#0e132b] border border-[#e6c27a]/30 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-300 to-emerald-400 transition-all duration-500"
                style={{ width: `${Math.max(6, rewards.rankProgressPercent)}%` }}
              />
            </div>
            <span className="font-mono text-[10px] text-[#fde68a]/90">{rewards.totalXp} XP</span>
          </div>
        </div>

        {/* Right: Daily Quests Count + Trophies Count + Expand Chevron */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <span className="flex items-center gap-1 text-[#fffbf2]/90">
            <span>📋</span>
            <span className="hidden sm:inline">今日任務</span>
            <span className="font-mono text-[#fde68a]">
              {rewards.dailyCompletedCount}/3
            </span>
          </span>
          <span className="opacity-35">·</span>
          <span className="flex items-center gap-1 text-[#fffbf2]/90">
            <span>🏆</span>
            <span className="hidden sm:inline">獎盃</span>
            <span className="font-mono text-[#fde68a]">
              {rewards.unlockedTrophyCount}/{rewards.totalTrophyCount}
            </span>
          </span>
          {rewards.canClaimDailyChest && (
            <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-[#0e132b] text-[10px] font-black animate-pulse">
              🎁 領寶箱
            </span>
          )}
          <span className="text-[10px] text-[#e6c27a]">{isOpen ? '▴' : '▾'}</span>
        </div>
      </button>

      {/* Expandable Daily Quests Drawer */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 bg-[#0e132b]/98 backdrop-blur-xl border-2 border-[#e6c27a] rounded-2xl p-3.5 shadow-2xl z-50 text-left text-[#fffbf2] space-y-2.5 animate-fade-in">
          <div className="flex items-center justify-between border-b border-[#e6c27a]/25 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-base">{rewards.currentRank.icon}</span>
              <div>
                <div className="text-xs sm:text-sm font-black text-[#fde68a]">
                  今日小小音樂家任務（完成 3 項開啟寶箱 +60 XP！）
                </div>
                <div className="text-[10px] font-bold text-[#fffbf2]/70">
                  {rewards.nextRank
                    ? `距離 Lv.${rewards.nextRank.level} ${rewards.nextRank.title} 還差 ${rewards.xpToNextRank} XP · 🔥 連續 ${rewards.streakDays} 天`
                    : `👑 已達最高榮譽 Lv.6 皇家小小音樂家 · 🔥 連續 ${rewards.streakDays} 天`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-xs font-black flex items-center justify-center shrink-0"
            >
              ✕
            </button>
          </div>

          {chestToast && (
            <div className="rounded-xl bg-emerald-500/20 border border-emerald-400 px-3 py-2 text-xs font-black text-emerald-200">
              {chestToast}
            </div>
          )}

          {/* 3 Daily Quest Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {rewards.dailyQuests.map((q) => {
              const pct = Math.min(100, Math.round((q.current / Math.max(1, q.target)) * 100));
              const canJumpRhythm = q.id === 'daily_rhythm' && onOpenRhythm;
              const canJumpShooter = q.id === 'daily_shooter' && onOpenShooter;
              return (
                <div
                  key={q.id}
                  className={`rounded-xl p-2.5 border flex flex-col justify-between gap-1.5 ${
                    q.completed
                      ? 'bg-emerald-950/55 border-emerald-400/60'
                      : 'bg-[#171e42] border-[#e6c27a]/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black flex items-center gap-1.5">
                      <span>{q.icon}</span>
                      <span>{q.title}</span>
                    </span>
                    <span
                      className={`text-[10px] font-mono font-black px-1.5 py-0.5 rounded-full ${
                        q.completed
                          ? 'bg-emerald-500 text-white'
                          : 'bg-amber-400/20 text-[#fde68a]'
                      }`}
                    >
                      {q.completed ? '✓ 完成' : `+${q.xpReward}XP`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full bg-[#0e132b] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          q.completed
                            ? 'bg-emerald-400'
                            : 'bg-gradient-to-r from-amber-300 to-orange-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] font-black text-[#fffbf2]/80">
                      {Math.min(q.current, q.target)}/{q.target}
                    </span>
                  </div>

                  {!q.completed && (canJumpRhythm || canJumpShooter) && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        if (canJumpRhythm) onOpenRhythm?.();
                        if (canJumpShooter) onOpenShooter?.();
                      }}
                      className="mt-0.5 self-end px-2.5 py-1 rounded-lg bg-[#e6c27a]/20 hover:bg-[#e6c27a]/35 border border-[#e6c27a]/45 text-[10px] font-black text-[#fde68a] transition active:scale-95"
                    >
                      立即挑戰 ➔
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Daily Chest Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-bold text-[#fffbf2]/75">
              🎵 雙遊戲總集星：節奏捕捉 ⭐ {rewards.rhythmStarsTotal} · 音符射擊 ⭐ {rewards.shooterStarsTotal}
            </span>
            {rewards.canClaimDailyChest ? (
              <button
                type="button"
                onClick={handleClaimChest}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] text-xs font-black shadow-md animate-bounce active:scale-95"
              >
                🎁 開啟每日音樂寶箱 (+60 XP)
              </button>
            ) : rewards.dailyChestClaimed ? (
              <span className="px-3 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-black">
                ✅ 今日音樂寶箱已領取
              </span>
            ) : (
              <span className="text-[11px] font-black text-[#fde68a]/85">
                🎁 再完成 {3 - rewards.dailyCompletedCount} 項即可開啟今日寶箱
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
