import React, { useState, useMemo } from 'react';
import { pianoSynth } from '../../audio/pianoSynthesizer';

export const VIP_STORAGE_KEY = 'kai_piano_vip_unlocked';

export type VipPlanId = 'monthly' | 'yearly' | 'lifetime';

interface VipUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  isVipUnlocked: boolean;
  onToggleVipUnlocked: (unlocked: boolean) => void;
}

const COMPARISON_ROWS = [
  { feature: '50首世界名曲與熱門兒歌庫', free: '15首精選', vip: '全部50首解鎖' },
  { feature: '30首和弦伴奏與哈農指法', free: '10首基礎', vip: '全部30首進階' },
  { feature: '4–7歲四階段闖關地圖', free: '每階段前3關', vip: '48關全數解鎖' },
  { feature: '真實平台鋼琴原聲與 MIDI 外接', free: '支援', vip: '完整音色與節奏挑戰' },
  { feature: '10大技巧道場與音符射擊40關', free: '基礎體驗', vip: '全部關卡與成就徽章' },
  { feature: '家長週報與多裝置進度同步', free: '—', vip: 'VIP專屬' },
];

const PLANS: Array<{
  id: VipPlanId;
  title: string;
  subtitle: string;
  price: string;
  unit: string;
  subPrice?: string;
  recommended?: boolean;
  badge?: string;
}> = [
  {
    id: 'monthly',
    title: '月繳體驗方案',
    subtitle: '彈性訂閱，隨時可取消',
    price: 'NT$290',
    unit: '/ 月',
  },
  {
    id: 'yearly',
    title: '年繳超值方案',
    subtitle: '含 7 天免費體驗',
    price: 'NT$1,790',
    unit: '/ 年',
    subPrice: '平均僅 NT$149 / 月',
    recommended: true,
    badge: '☆ 最受家長推薦 · 省 48%',
  },
  {
    id: 'lifetime',
    title: '終身買斷典藏版',
    subtitle: '永久暢玩全曲庫與未來更新',
    price: 'NT$3,990',
    unit: '一次付清',
  },
];

export const VipUpgradeModal: React.FC<VipUpgradeModalProps> = ({
  isOpen,
  onClose,
  isVipUnlocked,
  onToggleVipUnlocked,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<VipPlanId>('yearly');
  const [showParentGate, setShowParentGate] = useState(false);
  const [answerInput, setAnswerInput] = useState('');
  const [gateError, setGateError] = useState('');
  const [justUnlocked, setJustUnlocked] = useState(false);

  // Simple parent math verification question
  const mathChallenge = useMemo(() => {
    const a = 7;
    const b = 5;
    return { a, b, sum: a + b };
  }, [showParentGate]);

  if (!isOpen) return null;

  const handleStartTrial = () => {
    pianoSynth.playCorrectHitSound();
    setGateError('');
    setAnswerInput('');
    setShowParentGate(true);
  };

  const handleVerifyParentGate = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(answerInput.trim()) === mathChallenge.sum) {
      pianoSynth.playFanfare();
      onToggleVipUnlocked(true);
      setShowParentGate(false);
      setJustUnlocked(true);
      setGateError('');
    } else {
      pianoSynth.playGentlePrompt();
      setGateError(`答案不太對喔！提示：${mathChallenge.a} + ${mathChallenge.b} = ${mathChallenge.sum}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#090c1c]/80 backdrop-blur-md p-3 sm:p-5 overflow-y-auto animate-fade-in select-none"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl rounded-[28px] bg-[#fffdf7] border-[3px] border-[#e6c27a] shadow-[0_24px_70px_rgba(0,0,0,0.65)] p-5 sm:p-7 text-[#1e1b3a] my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉 VIP 視窗"
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center font-black text-base transition active:scale-95"
        >
          ✕
        </button>

        {/* Header */}
        <div className="flex flex-col items-center text-center mb-5">
          <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-[#fef3c7] border border-[#e6c27a] text-[#92400e] text-xs font-black mb-2">
            <span>👑</span>
            <span>Kai Piano 鋼琴大冒險</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-black text-[#0e132b] tracking-tight">
            解鎖 Kai Piano VIP 全方位音樂成長計畫
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm font-bold text-slate-600 flex flex-wrap items-center justify-center gap-2">
            <span className="text-emerald-700 font-black">🛡️ 100% 零廣告</span>
            <span>·</span>
            <span>隨時可取消</span>
            <span>·</span>
            <span className="text-rose-700 font-black">開啟 7 天免費體驗</span>
          </p>
        </div>

        {/* Unlocked Celebration Banner */}
        {(isVipUnlocked || justUnlocked) && (
          <div className="mb-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-amber-50 border-2 border-emerald-400 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-left">
              <span className="text-2xl">🎉</span>
              <div>
                <div className="text-sm font-black text-emerald-950">
                  已解鎖 Kai Piano VIP 完整成長會員！
                </div>
                <div className="text-xs font-bold text-emerald-800">
                  全部 50 首世界名曲、30 首和弦與哈農、48 關冒險島與 40 關音符射擊皆已開放暢玩！
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition active:scale-95"
            >
              立即去彈琴 ➔
            </button>
          </div>
        )}

        {/* Main 2-Column Layout (Faithful to Stitch Paywall Design) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Column: 6-Row Comparison Table */}
          <div className="lg:col-span-7 rounded-2xl border border-amber-200 overflow-hidden bg-white shadow-xs flex flex-col">
            <div className="grid grid-cols-12 bg-[#0e132b] text-[#fffbf2] px-3.5 py-2.5 text-xs font-black items-center">
              <div className="col-span-6 text-left">家長最關心的學習功能</div>
              <div className="col-span-2 text-center text-[#fffbf2]/80">
                免費啟蒙版
                <span className="block text-[10px] font-normal opacity-75">(Free)</span>
              </div>
              <div className="col-span-4 text-center text-[#fde68a]">
                👑 VIP 會員
                <span className="block text-[10px] font-normal text-[#fde68a]/85">(完整成長)</span>
              </div>
            </div>

            <div className="divide-y divide-amber-100 flex-1 flex flex-col justify-between">
              {COMPARISON_ROWS.map((row) => (
                <div
                  key={row.feature}
                  className="grid grid-cols-12 items-center px-3.5 py-2.5 text-xs hover:bg-amber-50/40 transition"
                >
                  <div className="col-span-6 text-left font-black text-slate-800 pr-2">
                    {row.feature}
                  </div>
                  <div className="col-span-2 text-center font-bold text-slate-500">
                    {row.free}
                  </div>
                  <div className="col-span-4 flex justify-center">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#fef3c7] border border-[#f59e0b]/40 text-[#92400e] font-black text-[11px] text-center leading-tight">
                      <span className="text-amber-600">✓</span>
                      <span>{row.vip}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: 3 Selectable Plan Cards */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-3">
            {PLANS.map((plan) => {
              const isSelected = selectedPlan === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => {
                    pianoSynth.playCorrectHitSound();
                    setSelectedPlan(plan.id);
                  }}
                  className={`relative w-full text-left rounded-2xl p-4 border-2 transition-all active:scale-[0.99] flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#fffbeb] border-[#f59e0b] shadow-md ring-2 ring-amber-300/60'
                      : 'bg-white border-slate-200 hover:border-amber-300'
                  }`}
                >
                  {plan.badge && (
                    <span className="absolute -top-3 left-4 px-3 py-0.5 rounded-full bg-gradient-to-r from-rose-700 to-red-600 text-white text-[11px] font-black shadow-sm">
                      {plan.badge}
                    </span>
                  )}

                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        isSelected ? 'border-amber-500 bg-amber-50' : 'border-slate-300'
                      }`}
                    >
                      {isSelected && <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-base font-black text-slate-900 leading-tight">
                        {plan.title}
                      </div>
                      <div
                        className={`text-xs font-bold mt-0.5 ${
                          plan.recommended ? 'text-rose-600' : 'text-slate-500'
                        }`}
                      >
                        {plan.subtitle}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-lg sm:text-xl font-black text-[#0e132b] leading-none">
                      {plan.price}
                      <span className="text-xs font-bold text-slate-500 ml-0.5">
                        {plan.unit === '一次付清' ? '' : plan.unit}
                      </span>
                    </div>
                    {plan.unit === '一次付清' && (
                      <div className="text-[11px] font-bold text-slate-500 mt-1">一次付清</div>
                    )}
                    {plan.subPrice && (
                      <div className="mt-1 inline-block px-2 py-0.5 rounded-full bg-amber-100 text-[#92400e] text-[10px] font-black">
                        {plan.subPrice}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline Parent Anti-Accidental-Purchase Math Gate */}
        {showParentGate && (
          <form
            onSubmit={handleVerifyParentGate}
            className="mt-4 rounded-2xl bg-amber-50 border-2 border-amber-400 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 animate-fade-in"
          >
            <div className="text-left">
              <div className="text-sm font-black text-amber-950 flex items-center gap-1.5">
                <span>🔐</span>
                <span>家長防誤購驗證</span>
              </div>
              <div className="text-xs font-bold text-amber-900 mt-0.5">
                請輸入正確答案以開啟 7 天免費 VIP 體驗：
                <strong className="font-mono text-sm ml-1">
                  {mathChallenge.a} + {mathChallenge.b} = ?
                </strong>
              </div>
              {gateError && (
                <div className="text-xs font-black text-rose-600 mt-1">{gateError}</div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input
                type="number"
                inputMode="numeric"
                value={answerInput}
                onChange={(e) => setAnswerInput(e.target.value)}
                placeholder="輸入答案"
                className="w-24 px-3 py-2 rounded-xl border-2 border-amber-300 bg-white text-center font-mono font-black text-slate-900 focus:outline-none focus:border-amber-500"
                autoFocus
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#fcd34d] to-[#d97706] text-[#0e132b] font-black text-sm shadow active:scale-95"
              >
                確認解鎖
              </button>
            </div>
          </form>
        )}

        {/* Primary Gold CTA + Trust Footer + Demo Switcher */}
        <div className="mt-5 pt-4 border-t border-amber-200/80 flex flex-col items-center gap-3">
          {!isVipUnlocked && (
            <button
              type="button"
              onClick={handleStartTrial}
              className="w-full max-w-md py-3.5 px-6 rounded-full bg-gradient-to-b from-[#fcd34d] via-[#f59e0b] to-[#d97706] hover:brightness-105 text-[#0e132b] font-black text-base sm:text-lg shadow-[0_8px_24px_rgba(245,158,11,0.45)] border-2 border-[#fef3c7] transition active:scale-95 flex items-center justify-center gap-2"
            >
              <span>✨ 免費開始 7 天 VIP 體驗</span>
            </button>
          )}

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs font-bold text-slate-600">
            <span>🚫 無廣告干擾</span>
            <span>🔒 家長防誤購鎖</span>
            <span>🎹 支援 USB / 藍牙 MIDI 電鋼琴</span>
          </div>

          {/* Demo Testing Toggle: 1-Click Switch Free / VIP */}
          <div className="mt-1 flex items-center gap-2 bg-slate-100 border border-slate-200 rounded-full px-3 py-1.5 text-[11px] font-bold text-slate-600">
            <span>🧪 展示測試切換：</span>
            <button
              type="button"
              onClick={() => {
                onToggleVipUnlocked(false);
                setJustUnlocked(false);
              }}
              className={`px-2.5 py-0.5 rounded-full font-black transition ${
                !isVipUnlocked
                  ? 'bg-[#0e132b] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              免費啟蒙版
            </button>
            <button
              type="button"
              onClick={() => {
                pianoSynth.playFanfare();
                onToggleVipUnlocked(true);
                setJustUnlocked(true);
              }}
              className={`px-2.5 py-0.5 rounded-full font-black transition ${
                isVipUnlocked
                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-[#0e132b] shadow-xs'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              👑 VIP 完整版
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
