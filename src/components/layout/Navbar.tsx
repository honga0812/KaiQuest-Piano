import React, { useState, useEffect, useRef } from 'react';
import { AgeBand, InputMode } from '../../types/piano';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { micAdapter } from '../../audio/microphoneAdapter';
import { IPadInstallGuideModal } from '../modals/IPadInstallGuideModal';
import { TabletDockDrawer } from './TabletDockDrawer';
import { DeployDownloadModal } from '../modals/DeployDownloadModal';
import { APP_VERSION } from '../../constants/version';

type NavTabId = 'map' | 'concert' | 'gym' | 'rhythm' | 'shooter' | 'freeplay' | 'badges' | 'theory';

interface NavbarProps {
  currentTab: 'map' | 'lesson' | 'concert' | 'gym' | 'rhythm' | 'shooter' | 'freeplay' | 'badges' | 'theory';
  onSelectTab: (tab: NavTabId) => void;
  userAge: AgeBand;
  onSelectAge: (age: AgeBand) => void;
  inputMode: InputMode;
  onOpenCalibration: () => void;
  onOpenScaleModal?: () => void;
  onOpenCheckInModal?: () => void;
  streakCount?: number;
  isTodayQualified?: boolean;
  todayPracticeSeconds?: number;
  className?: string;
  isImmersiveMode?: boolean;
  onToggleFullscreen?: () => void;
  isVipUnlocked?: boolean;
  onOpenVipModal?: () => void;
  onReplaySplash?: () => void;
}

const RAIL_ITEMS: Array<{ id: NavTabId; icon: string; label: string; title: string }> = [
  { id: 'map', icon: '🗺️', label: '冒險', title: '課程冒險地圖' },
  { id: 'theory', icon: '🎼', label: '樂理', title: '魔法樂理解說' },
  { id: 'concert', icon: '🎹', label: '名曲', title: '全曲與哈農' },
  { id: 'gym', icon: '🎪', label: '道場', title: '動物導師技巧道場' },
  { id: 'rhythm', icon: '⚡', label: '節奏', title: '節奏音符捕捉' },
  { id: 'shooter', icon: '🎯', label: '射擊', title: '五線譜音符射擊' },
  { id: 'freeplay', icon: '🌈', label: '彈奏', title: '自由彈奏與調音' },
  { id: 'badges', icon: '🏆', label: '徽章', title: '榮譽徽章殿堂' },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  userAge,
  onSelectAge,
  inputMode,
  onOpenCalibration,
  onOpenScaleModal,
  onOpenCheckInModal,
  streakCount = 0,
  isTodayQualified = false,
  todayPracticeSeconds = 0,
  className = '',
  isImmersiveMode = false,
  onToggleFullscreen,
  isVipUnlocked = false,
  onOpenVipModal,
  onReplaySplash,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [showIPadModal, setShowIPadModal] = useState(false);
  const [showTabletDock, setShowTabletDock] = useState(false);
  const [showDeployModal, setShowDeployModal] = useState(false);
  const [showToolsDropdown, setShowToolsDropdown] = useState(false);
  const [showMobileMoreSheet, setShowMobileMoreSheet] = useState(false);
  const railToolsRef = useRef<HTMLDivElement>(null);
  const mobileToolsRef = useRef<HTMLDivElement>(null);
  const [isMicListening, setIsMicListening] = useState(micAdapter.getIsRunning());
  const [isFullscreen, setIsFullscreen] = useState(
    typeof document !== 'undefined' && Boolean(document.fullscreenElement)
  );

  useEffect(() => {
    setIsMicListening(micAdapter.getIsRunning());
    const unsub = micAdapter.subscribeStatus((st) => {
      setIsMicListening(st.isListening);
    });
    const handleFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleFs);
    return () => {
      unsub();
      document.removeEventListener('fullscreenchange', handleFs);
    };
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      const inRail = railToolsRef.current?.contains(target);
      const inMobile = mobileToolsRef.current?.contains(target);
      if (!inRail && !inMobile) {
        setShowToolsDropdown(false);
      }
    };
    if (showToolsDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [showToolsDropdown]);

  const toggleFullscreen = async () => {
    if (onToggleFullscreen) {
      onToggleFullscreen();
      return;
    }

    try {
      const docEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void>;
      };
      const doc = document as Document & {
        webkitExitFullscreen?: () => Promise<void>;
        webkitFullscreenElement?: Element;
      };

      if (!document.fullscreenElement && !doc.webkitFullscreenElement) {
        if (docEl.requestFullscreen) {
          await docEl.requestFullscreen();
        } else if (docEl.webkitRequestFullscreen) {
          await docEl.webkitRequestFullscreen();
        }
      } else {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      }
    } catch (err) {
      console.warn('Fullscreen toggle failed:', err);
    }
  };

  const renderToolsMenuItems = () => (
    <>
      <div className="px-3 py-1.5 border-b border-amber-100 mb-1.5">
        <span className="text-xs font-black text-amber-950 block">系統工具與音訊設定</span>
        <span className="text-[11px] text-slate-500 font-bold block">
          目前模式：{inputMode === 'midi' ? '🎹 USB/藍牙 MIDI' : inputMode === 'microphone' ? '🎙️ 麥克風聽琴' : '👆 觸控琴鍵'}
        </span>
      </div>

      {/* 1. 麥克風與 MIDI 設定 */}
      <button
        onClick={() => {
          setShowToolsDropdown(false);
          onOpenCalibration();
        }}
        className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-purple-50 transition text-left group"
      >
        <span className="w-9 h-9 rounded-xl bg-purple-100 flex items-center justify-center text-lg shrink-0 group-hover:scale-105 transition-transform">
          🎙️
        </span>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-black text-purple-950 block leading-tight">
            麥克風 / MIDI 鋼琴設定
          </span>
          <span className="text-[11px] text-purple-700 font-bold block truncate">
            連接 USB・藍牙 MIDI 與收音校準
          </span>
        </div>
        <span className="text-xs text-purple-600 font-black">➔</span>
      </button>

      {/* 2. 全螢幕切換 */}
      <button
        onClick={() => {
          setShowToolsDropdown(false);
          toggleFullscreen();
        }}
        className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-amber-50 transition text-left group"
      >
        <span className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center text-lg shrink-0 group-hover:scale-105 transition-transform">
          {isFullscreen || isImmersiveMode ? '🗗' : '🖥️'}
        </span>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-black text-slate-900 block leading-tight">
            {isFullscreen || isImmersiveMode ? '退出全螢幕' : '全螢幕模式'}
          </span>
          <span className="text-[11px] text-slate-500 font-bold block truncate">
            隱藏瀏覽器工具列，沉浸練琴
          </span>
        </div>
        <span className="text-xs text-amber-600 font-black">➔</span>
      </button>

      {/* 3. iPad 全螢幕與設定說明 */}
      <button
        onClick={() => {
          setShowToolsDropdown(false);
          setShowIPadModal(true);
        }}
        className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-blue-50 transition text-left group"
      >
        <span className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center text-lg shrink-0 group-hover:scale-105 transition-transform">
          📲
        </span>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-black text-blue-950 block leading-tight">
            iPad 全螢幕與獨立網址
          </span>
          <span className="text-[11px] text-blue-700 font-bold block truncate">
            Safari 加入主畫面捷徑指引
          </span>
        </div>
        <span className="text-xs text-blue-600 font-black">➔</span>
      </button>

      {/* 4. 下載部署包 */}
      <button
        onClick={() => {
          setShowToolsDropdown(false);
          setShowDeployModal(true);
        }}
        className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-emerald-50 transition text-left group"
      >
        <span className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center text-lg shrink-0 group-hover:scale-105 transition-transform">
          📦
        </span>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-black text-emerald-950 block leading-tight">
            下載部署包 (.ZIP)
          </span>
          <span className="text-[11px] text-emerald-700 font-bold block truncate">
            完整原始碼與離線靜態包
          </span>
        </div>
        <span className="text-xs text-emerald-600 font-black">➔</span>
      </button>

      {/* 5. 重播進場動畫 */}
      {onReplaySplash && (
        <button
          onClick={() => {
            setShowToolsDropdown(false);
            onReplaySplash();
          }}
          className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-amber-50 transition text-left group"
        >
          <span className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center text-lg shrink-0 group-hover:scale-105 transition-transform">
            ✨
          </span>
          <div className="flex-1 min-w-0">
            <span className="text-sm font-black text-amber-950 block leading-tight">
              重播進場歡迎動畫
            </span>
            <span className="text-[11px] text-amber-700 font-bold block truncate">
              再次欣賞 Kai 彩虹琴鍵登場
            </span>
          </div>
          <span className="text-xs text-amber-600 font-black">➔</span>
        </button>
      )}

      {/* 6. PWA 安裝 (若支援) */}
      {isInstallable && (
        <button
          onClick={() => {
            setShowToolsDropdown(false);
            install();
          }}
          className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 transition text-left font-black mt-1 shadow-xs"
        >
          <span className="text-lg">📥</span>
          <span className="text-xs font-black">安裝為桌面 App</span>
        </button>
      )}
    </>
  );

  const isMoreTabActive =
    currentTab === 'concert' ||
    currentTab === 'rhythm' ||
    currentTab === 'shooter' ||
    currentTab === 'badges';

  return (
    <>
      {/* ========================================================================= */}
      {/* 1. Option B Tablet/Desktop Left 72px Royal Velvet Side-Rail (md+)         */}
      {/* Frees 100% of vertical viewport height for Map, Staff, and Piano Keyboard */}
      {/* ========================================================================= */}
      {!isImmersiveMode && (
        <aside
          aria-label="皇家音樂廳側邊導覽軌"
          className={`hidden md:flex md:w-[72px] md:flex-col md:items-center md:justify-between shrink-0 sticky top-0 h-screen py-2.5 px-1.5 bg-gradient-to-b from-[#13193b] via-[#0e132b] to-[#0a0e22] border-r border-[#e6c27a]/45 shadow-[6px_0_24px_rgba(4,6,18,0.55)] text-[#fffbf2] select-none z-40 ${className || ''}`}
        >
          {/* Top: Frameless Transparent Kai Piano Logo + Version Tag */}
          <button
            type="button"
            onClick={() => {
              if (currentTab === 'map' && onReplaySplash) {
                onReplaySplash();
              } else {
                onSelectTab('map');
              }
            }}
            title={`Kai Piano 鋼琴大冒險 ${APP_VERSION} · 回到冒險地圖（在首頁點擊可重播進場動畫）`}
            className="group relative flex flex-col items-center justify-center focus:outline-none shrink-0 transition-transform hover:scale-105 active:scale-95"
          >
            <img
              src={`${import.meta.env.BASE_URL}images/logo/kai_piano_logo.png`}
              alt="Kai Piano 鋼琴大冒險"
              className="w-[56px] h-[56px] object-contain drop-shadow-[0_3px_10px_rgba(253,230,138,0.35)]"
              draggable={false}
            />
            <span className="mt-0.5 text-[9px] font-mono font-bold tracking-wider text-amber-200/80 leading-none">
              {APP_VERSION}
            </span>
          </button>

          {/* Center: 8 Compact Icon+2-char Navigation Buttons (Fits cleanly in 768px height!) */}
          <nav className="flex flex-col items-center gap-1 my-auto w-full py-0.5" aria-label="主功能分頁">
            {RAIL_ITEMS.map((item) => {
              const isActive =
                item.id === 'map'
                  ? currentTab === 'map' || currentTab === 'lesson'
                  : currentTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  title={item.title}
                  className={`w-[58px] py-1 rounded-2xl flex flex-col items-center justify-center transition-all active:scale-95 ${
                    isActive
                      ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] border border-[#fde68a] shadow-md shadow-amber-500/35 font-black'
                      : 'text-[#fffbf2]/80 hover:text-white hover:bg-white/10 font-bold'
                  }`}
                >
                  <span className="text-base leading-none">{item.icon}</span>
                  <span className="mt-0.5 text-[10px] leading-none tracking-wide">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Bottom: VIP Crown Entry + Compact Check-in Badge + Quick Tools Popover */}
          <div className="flex flex-col items-center gap-1 shrink-0 w-full">
            {onOpenVipModal && (
              <button
                type="button"
                onClick={onOpenVipModal}
                title={isVipUnlocked ? '已解鎖 Kai Piano VIP 完整會員' : '升級 Kai Piano VIP 完整成長計畫'}
                className={`w-[58px] py-1 rounded-2xl border flex flex-col items-center justify-center transition active:scale-95 ${
                  isVipUnlocked
                    ? 'bg-gradient-to-b from-amber-300 via-yellow-400 to-amber-500 text-[#0e132b] border-white shadow-md shadow-amber-400/40 font-black'
                    : 'bg-gradient-to-b from-[#fcd34d]/20 to-[#d97706]/25 hover:from-[#fcd34d]/35 hover:to-[#d97706]/35 text-[#fde68a] border-[#e6c27a] font-black'
                }`}
              >
                <span className="text-sm leading-none">👑</span>
                <span className="mt-0.5 text-[9.5px] font-black leading-none">
                  {isVipUnlocked ? 'VIP✓' : 'VIP'}
                </span>
              </button>
            )}
            {onOpenCheckInModal && (
              <button
                type="button"
                onClick={onOpenCheckInModal}
                title={`每日簽到 · 連續 ${streakCount} 天 (${isTodayQualified ? '今日已達標' : `${Math.floor(todayPracticeSeconds / 60)}/5分`})`}
                className={`w-[58px] py-1.5 rounded-2xl border flex flex-col items-center justify-center transition active:scale-95 ${
                  isTodayQualified
                    ? 'bg-gradient-to-b from-emerald-500 to-teal-600 text-white border-emerald-300 shadow-sm'
                    : 'bg-[#171e42] hover:bg-[#1d2452] text-[#fde68a] border-[#e6c27a]/55'
                }`}
              >
                <span className="text-sm leading-none">📅</span>
                <span className="mt-0.5 text-[10px] font-mono font-black leading-none">{streakCount}天</span>
              </button>
            )}

            <div className="relative" ref={railToolsRef}>
              <button
                type="button"
                onClick={() => setShowToolsDropdown((prev) => !prev)}
                title="音訊・MIDI・全螢幕與系統工具"
                aria-expanded={showToolsDropdown}
                className="w-[58px] py-1.5 rounded-2xl bg-[#171e42] hover:bg-[#1d2452] text-[#e6c27a] border border-[#e6c27a]/50 flex flex-col items-center justify-center transition active:scale-95"
              >
                <span className="text-base leading-none">⚙️</span>
                <span className="mt-0.5 text-[10px] font-black leading-none">設定</span>
              </button>

              {showToolsDropdown && (
                <div className="hidden md:block absolute left-full bottom-0 ml-2.5 w-72 bg-white rounded-3xl shadow-2xl border-2 border-[#e6c27a] p-2.5 z-50 text-[#1e1b3a] animate-fade-in text-left">
                  {renderToolsMenuItems()}
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* ========================================================================= */}
      {/* 2. Mobile Slim 44px Top Header (< md only)                                */}
      {/* ========================================================================= */}
      {!isImmersiveMode && (
        <header className="md:hidden sticky top-0 z-40 h-11 px-3 flex items-center justify-between bg-[#0e132b]/95 backdrop-blur-xl border-b border-[#e6c27a]/40 shadow-[0_4px_16px_rgba(4,6,18,0.45)] text-[#fffbf2] select-none shrink-0">
          <button
            type="button"
            onClick={() => {
              if (currentTab === 'map' && onReplaySplash) {
                onReplaySplash();
              } else {
                onSelectTab('map');
              }
            }}
            title={`回到首頁（${APP_VERSION} · 在首頁點擊可重播進場動畫）`}
            className="flex flex-col items-center justify-center focus:outline-none active:scale-95 transition-transform"
          >
            <img
              src={`${import.meta.env.BASE_URL}images/logo/kai_piano_logo.png`}
              alt="Kai Piano 鋼琴大冒險"
              className="h-7 w-auto object-contain drop-shadow-[0_2px_6px_rgba(253,230,138,0.3)]"
              draggable={false}
            />
            <span className="text-[8px] font-mono font-bold tracking-wider text-amber-200/80 leading-none">
              {APP_VERSION}
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            {onOpenVipModal && (
              <button
                type="button"
                onClick={onOpenVipModal}
                className={`flex items-center gap-1 px-2 py-1 rounded-xl border text-[11px] font-black transition active:scale-95 ${
                  isVipUnlocked
                    ? 'bg-gradient-to-b from-[#fde68a] to-[#f59e0b] text-[#0e132b] border-white'
                    : 'bg-[#171e42] text-[#fde68a] border-[#e6c27a]'
                }`}
              >
                <span>👑</span>
                <span>{isVipUnlocked ? 'VIP✓' : 'VIP'}</span>
              </button>
            )}
            {onOpenCheckInModal && (
              <button
                type="button"
                onClick={onOpenCheckInModal}
                className={`flex items-center gap-1 px-2 py-1 rounded-xl border text-[11px] font-black transition active:scale-95 ${
                  isTodayQualified
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] border-[#fde68a]'
                }`}
              >
                <span>📅</span>
                <span className="font-mono">{streakCount}天</span>
              </button>
            )}

            <div className="relative" ref={mobileToolsRef}>
              <button
                type="button"
                onClick={() => setShowToolsDropdown((prev) => !prev)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#171e42] text-[#e6c27a] border border-[#e6c27a]/50 text-xs font-black active:scale-95"
                aria-expanded={showToolsDropdown}
              >
                <span>⚙️</span>
                <span>工具</span>
              </button>

              {showToolsDropdown && (
                <div className="md:hidden absolute right-0 top-full mt-2 w-72 bg-white rounded-3xl shadow-2xl border-2 border-[#e6c27a] p-2.5 z-50 text-[#1e1b3a] animate-fade-in text-left">
                  {renderToolsMenuItems()}
                </div>
              )}
            </div>
          </div>
        </header>
      )}

      {/* ========================================================================= */}
      {/* 3. Mobile Clean 5-Button Bottom Tab Bar (< md only, auto-hidden in lesson)*/}
      {/* ========================================================================= */}
      {!isImmersiveMode && currentTab !== 'lesson' && (
        <nav
          aria-label="手機底部主選單"
          className="md:hidden fixed bottom-0 inset-x-0 z-50 border-t border-[#e6c27a]/45 bg-[#0e132b]/96 backdrop-blur-xl px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(4,6,18,0.65)]"
        >
          <div className="grid grid-cols-5 gap-1">
            {[
              { id: 'map' as const, icon: '🗺️', label: '冒險', active: currentTab === 'map' },
              { id: 'gym' as const, icon: '🎪', label: '道場', active: currentTab === 'gym' },
              { id: 'freeplay' as const, icon: '🎹', label: '彈奏', active: currentTab === 'freeplay' },
              { id: 'theory' as const, icon: '🎼', label: '樂理', active: currentTab === 'theory' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setShowMobileMoreSheet(false);
                  onSelectTab(item.id);
                }}
                className={`flex flex-col items-center justify-center rounded-xl py-1.5 transition active:scale-95 ${
                  item.active
                    ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] font-black shadow'
                    : 'text-[#fffbf2]/82 hover:bg-white/10 font-bold'
                }`}
              >
                <span className="text-lg leading-none">{item.icon}</span>
                <span className="mt-1 text-[11px] leading-none">{item.label}</span>
              </button>
            ))}

            {/* 5th Button: More Sheet */}
            <button
              type="button"
              onClick={() => setShowMobileMoreSheet((prev) => !prev)}
              className={`flex flex-col items-center justify-center rounded-xl py-1.5 transition active:scale-95 ${
                isMoreTabActive || showMobileMoreSheet
                  ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] font-black shadow'
                  : 'text-[#fffbf2]/82 hover:bg-white/10 font-bold'
              }`}
            >
              <span className="text-lg leading-none">☰</span>
              <span className="mt-1 text-[11px] leading-none">更多</span>
            </button>
          </div>
        </nav>
      )}

      {/* Mobile "更多" Bottom Sheet */}
      {showMobileMoreSheet && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end animate-fade-in"
          onClick={() => setShowMobileMoreSheet(false)}
        >
          <div
            className="w-full bg-[#0e132b] border-t-2 border-[#e6c27a] rounded-t-3xl p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[#fffbf2] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#e6c27a]/25">
              <span className="font-display text-base font-extrabold text-[#e6c27a]">
                ✨ 更多音樂廳功能
              </span>
              <button
                type="button"
                onClick={() => setShowMobileMoreSheet(false)}
                className="w-8 h-8 rounded-full bg-white/10 text-[#fffbf2] flex items-center justify-center font-black text-sm"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowMobileMoreSheet(false);
                  onSelectTab('concert');
                }}
                className={`p-3 rounded-2xl border text-left flex items-center gap-3 active:scale-95 transition ${
                  currentTab === 'concert'
                    ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] border-[#fde68a] font-black'
                    : 'bg-[#171e42] border-[#e6c27a]/35 text-[#fffbf2] font-bold'
                }`}
              >
                <span className="text-2xl">🎹</span>
                <div>
                  <div className="text-sm font-black">名曲與和弦</div>
                  <div className="text-[11px] opacity-80">50首名曲・30首和弦</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileMoreSheet(false);
                  onSelectTab('rhythm');
                }}
                className={`p-3 rounded-2xl border text-left flex items-center gap-3 active:scale-95 transition ${
                  currentTab === 'rhythm'
                    ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] border-[#fde68a] font-black'
                    : 'bg-[#171e42] border-[#e6c27a]/35 text-[#fffbf2] font-bold'
                }`}
              >
                <span className="text-2xl">⚡</span>
                <div>
                  <div className="text-sm font-black">節奏捕捉</div>
                  <div className="text-[11px] opacity-80">音符落下大挑戰</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileMoreSheet(false);
                  onSelectTab('shooter');
                }}
                className={`p-3 rounded-2xl border text-left flex items-center gap-3 active:scale-95 transition ${
                  currentTab === 'shooter'
                    ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] border-[#fde68a] font-black'
                    : 'bg-[#171e42] border-[#e6c27a]/35 text-[#fffbf2] font-bold'
                }`}
              >
                <span className="text-2xl">🎯</span>
                <div>
                  <div className="text-sm font-black">音符射擊</div>
                  <div className="text-[11px] opacity-80">五線譜極速辨音</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileMoreSheet(false);
                  onSelectTab('badges');
                }}
                className={`p-3 rounded-2xl border text-left flex items-center gap-3 active:scale-95 transition ${
                  currentTab === 'badges'
                    ? 'bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] border-[#fde68a] font-black'
                    : 'bg-[#171e42] border-[#e6c27a]/35 text-[#fffbf2] font-bold'
                }`}
              >
                <span className="text-2xl">🏆</span>
                <div>
                  <div className="text-sm font-black">榮譽徽章</div>
                  <div className="text-[11px] opacity-80">獎盃與證書殿堂</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileMoreSheet(false);
                  onOpenCalibration();
                }}
                className="p-3 rounded-2xl border bg-[#171e42] border-[#e6c27a]/35 text-[#fffbf2] text-left flex items-center gap-3 active:scale-95 transition"
              >
                <span className="text-2xl">🎙️</span>
                <div>
                  <div className="text-sm font-black">麥克風 / MIDI</div>
                  <div className="text-[11px] opacity-80">連接電鋼琴與校準</div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Docked Tablet Control Drawer (only needed when Side-Rail/TopBar are hidden in immersive fullscreen mode) */}
      {isImmersiveMode && (
        <TabletDockDrawer
          currentTab={currentTab === 'shooter' ? 'rhythm' : currentTab}
          onSelectTab={onSelectTab}
          userAge={userAge}
          onSelectAge={onSelectAge}
          inputMode={inputMode}
          onOpenCalibration={() => {
            setShowTabletDock(false);
            onOpenCalibration();
          }}
          onOpenScaleModal={() => {
            setShowTabletDock(false);
            if (onOpenScaleModal) onOpenScaleModal();
          }}
          onOpenIPadModal={() => {
            setShowTabletDock(false);
            setShowIPadModal(true);
          }}
          onOpenDeployModal={() => {
            setShowTabletDock(false);
            setShowDeployModal(true);
          }}
          onOpenCheckInModal={() => {
            setShowTabletDock(false);
            if (onOpenCheckInModal) onOpenCheckInModal();
          }}
          streakCount={streakCount}
          isTodayQualified={isTodayQualified}
          isMicListening={isMicListening}
          isInstallable={isInstallable}
          isInstalled={isInstalled}
          onInstall={install}
          isOpen={showTabletDock}
          onToggle={() => setShowTabletDock(!showTabletDock)}
          isImmersiveMode={isImmersiveMode}
          onToggleFullscreen={onToggleFullscreen}
        />
      )}

      {/* iPad Safari Install & Fullscreen Guide Modal */}
      <IPadInstallGuideModal
        isOpen={showIPadModal}
        onClose={() => setShowIPadModal(false)}
        onToggleFullscreen={onToggleFullscreen}
        isImmersiveMode={isImmersiveMode}
      />

      {/* Deploy Download ZIP Modal */}
      <DeployDownloadModal
        isOpen={showDeployModal}
        onClose={() => setShowDeployModal(false)}
      />
    </>
  );
};
