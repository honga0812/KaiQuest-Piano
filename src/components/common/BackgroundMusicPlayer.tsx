import React, { useState, useEffect } from 'react';
import { bgmManager } from '../../audio/bgmManager';

interface BackgroundMusicPlayerProps {
  currentTab: string;
  className?: string;
}

export const BackgroundMusicPlayer: React.FC<BackgroundMusicPlayerProps> = ({
  currentTab,
  className = '',
}) => {
  const [state, setState] = useState(bgmManager.getState());
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    const unsub = bgmManager.subscribe(() => {
      setState(bgmManager.getState());
    });
    return unsub;
  }, []);

  // Auto-pause during lesson view so pitch detection and playing are pristine
  useEffect(() => {
    if (currentTab === 'lesson') {
      bgmManager.pauseForLesson();
    } else {
      bgmManager.resumeFromLesson();
    }
  }, [currentTab]);

  const isLesson = currentTab === 'lesson';
  const hideOnPlayScreen = isLesson || currentTab === 'freeplay' || currentTab === 'rhythm';

  if (hideOnPlayScreen) {
    return null;
  }

  return (
    <div
      className={`fixed bottom-[68px] right-3 md:bottom-3 md:left-[86px] md:right-auto z-40 select-none transition-all duration-300 ${className}`}
    >
      {!isExpanded ? (
        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#e6c27a]/55 bg-[#0e132b]/90 text-[#e6c27a] shadow-xl backdrop-blur-md hover:bg-[#171e42] transition active:scale-95"
          title={`背景音樂：${state.currentTrack.name}（點擊展開控制）`}
        >
          <span className={`text-sm ${state.isPlaying ? 'animate-bounce' : ''}`}>
            {state.isPlaying ? '🎶' : '🎵'}
          </span>
        </button>
      ) : (
        <div className="flex items-center gap-1.5 bg-[#0e132b]/95 text-white backdrop-blur-md px-2.5 py-1.5 rounded-full border border-[#e6c27a]/55 shadow-xl text-xs">
          <button
            onClick={() => bgmManager.toggle()}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
              state.isPlaying
                ? 'bg-[#e6c27a] text-[#0e132b] shadow-md'
                : 'bg-[#171e42] text-slate-300 hover:text-white'
            }`}
            title={state.isPlaying ? '暫停背景音樂' : '播放背景音樂'}
          >
            <span className="text-xs">{state.isPlaying ? '⏸️' : '▶️'}</span>
          </button>

          <div className="flex flex-col text-left pr-1">
            <span className="font-black text-[11px] text-[#e6c27a] truncate max-w-[110px]">
              {state.currentTrack.name}
            </span>
            <span className="text-[9px] text-slate-400">
              {state.currentTrack.composer}
            </span>
          </div>

          <div className="flex items-center gap-1 pl-1 border-l border-slate-700">
            <button
              onClick={() => bgmManager.nextTrack()}
              className="p-1 hover:text-[#e6c27a] text-slate-300 transition"
              title="下一首背景音樂"
            >
              ⏭️
            </button>
            <button
              onClick={() => bgmManager.setVolume(state.volume > 0 ? 0 : 0.12)}
              className="p-1 hover:text-[#e6c27a] text-slate-300 transition text-[11px]"
              title={state.volume === 0 ? '取消靜音' : '靜音背景音樂'}
            >
              {state.volume === 0 ? '🔇' : '🔉'}
            </button>
            <button
              onClick={() => setIsExpanded(false)}
              className="p-1 hover:text-white text-slate-400 transition text-[11px]"
              title="收合音樂列"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
