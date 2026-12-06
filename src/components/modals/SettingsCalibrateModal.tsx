import React, { useState, useEffect } from 'react';
import { UserProgress, InputMode, CalibrationResult } from '../../types/piano';
import { micAdapter } from '../../audio/microphoneAdapter';
import { midiAdapter, MidiDeviceInfo } from '../../audio/midiAdapter';
import { bleMidiAdapter, BleMidiState } from '../../audio/bleMidiAdapter';
import { pianoSynth, TimbreStatus } from '../../audio/pianoSynthesizer';
import { exportProgressToJson, clearAllLocalData } from '../../utils/storage';

interface SettingsCalibrateModalProps {
  isOpen: boolean;
  progress: UserProgress;
  onClose: () => void;
  onUpdateInputMode: (mode: InputMode) => void;
  onUpdateCalibration: (calibration: CalibrationResult) => void;
  onResetData: () => void;
}

export const SettingsCalibrateModal: React.FC<SettingsCalibrateModalProps> = ({
  isOpen,
  progress,
  onClose,
  onUpdateInputMode,
  onUpdateCalibration,
  onResetData,
}) => {
  const [activeTab, setActiveTab] = useState<'input' | 'calib' | 'notes' | 'privacy'>('input');
  const [tolerance, setTolerance] = useState(progress.calibration.pitchToleranceCents || 50);
  const [sensitivity, setSensitivity] = useState(progress.calibration.micSensitivity || 1.0);
  const [noteText, setNoteText] = useState('');
  const [teacherNotesList, setTeacherNotesList] = useState<string[]>(progress.teacherNotes || []);

  // Live mic test in modal
  const [isTestingMic, setIsTestingMic] = useState(false);
  const [testNote, setTestNote] = useState('');
  const [testFreq, setTestFreq] = useState(0);
  const [testCents, setTestCents] = useState(0);
  const [testRms, setTestRms] = useState(0);

  // MIDI, BLE MIDI & Piano Timbre state
  const [midiDevices, setMidiDevices] = useState<MidiDeviceInfo[]>(midiAdapter.getConnectedDevices());
  const [selectedMidiId, setSelectedMidiId] = useState<string>(midiAdapter.getSelectedDevice() || '');
  const [localSynthEnabled, setLocalSynthEnabled] = useState<boolean>(midiAdapter.getLocalSynthEnabled());
  const [bleState, setBleState] = useState<BleMidiState>(bleMidiAdapter.getState());
  const [lastMidiTest, setLastMidiTest] = useState<{ note: string; velocity: number } | null>(null);
  const [timbreStatus, setTimbreStatus] = useState<TimbreStatus>(pianoSynth.getTimbreStatus());

  useEffect(() => {
    if (!isOpen) return;

    const unsubDevices = midiAdapter.subscribeDevices(setMidiDevices);
    const unsubBle = bleMidiAdapter.subscribeState(setBleState);
    const unsubTimbre = pianoSynth.subscribeTimbreStatus(setTimbreStatus);
    const unsubMidiNote = midiAdapter.subscribe((ev) => {
      setLastMidiTest({ note: ev.noteName, velocity: ev.velocity ?? 100 });
    });

    if (progress.selectedInputMode === 'midi' && midiAdapter.isSupported()) {
      midiAdapter.ensureStarted().catch(() => {});
    }

    return () => {
      unsubDevices();
      unsubBle();
      unsubTimbre();
      unsubMidiNote();
    };
  }, [isOpen, progress.selectedInputMode]);

  useEffect(() => {
    if (!isTestingMic || !isOpen) return;
    const unsub = micAdapter.subscribePitchMonitor?.((data) => {
      setTestRms(data.rms);
      if (data.frequency > 0) {
        setTestNote(data.noteName);
        setTestFreq(Math.round(data.frequency * 10) / 10);
        setTestCents(data.cents);
      }
    });
    return () => {
      unsub?.();
    };
  }, [isTestingMic, isOpen]);

  if (!isOpen) return null;

  const isMidiSupported = midiAdapter.isSupported();
  const isBleSupported = bleMidiAdapter.isSupported();
  const isAppleTouchDevice =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  const handleSelectMidiMode = async () => {
    if (!isMidiSupported && !isBleSupported) return;
    onUpdateInputMode('midi');
    if (isMidiSupported) {
      await midiAdapter.ensureStarted();
    }
  };

  const handleToggleLocalSynth = () => {
    const next = !localSynthEnabled;
    setLocalSynthEnabled(next);
    midiAdapter.setLocalSynthEnabled(next);
  };

  const handleChangeSelectedDevice = (id: string) => {
    setSelectedMidiId(id);
    midiAdapter.setSelectedDevice(id || null);
  };

  const handleBleConnectToggle = async () => {
    if (bleState.isConnected) {
      bleMidiAdapter.disconnect();
    } else {
      const ok = await bleMidiAdapter.connect();
      if (ok) {
        onUpdateInputMode('midi');
      }
    }
  };

  const handleToggleTestMic = async () => {
    if (isTestingMic) {
      setIsTestingMic(false);
    } else {
      try {
        await micAdapter.start();
        setIsTestingMic(true);
      } catch (err) {
        alert((err as Error).message || '啟動麥克風失敗');
      }
    }
  };

  const handleSaveCalibration = async () => {
    const updated = await micAdapter.calibrate({
      pitchToleranceCents: tolerance,
      micSensitivity: sensitivity,
    });
    onUpdateCalibration(updated);
    alert('校準參數已儲存！');
  };

  const handleAddTeacherNote = () => {
    if (!noteText.trim()) return;
    const nextList = [noteText.trim(), ...teacherNotesList];
    setTeacherNotesList(nextList);
    setNoteText('');
  };

  const handleClearData = () => {
    if (confirm('確定要清除所有本機進度與徽章記錄嗎？此動作無法復原。')) {
      clearAllLocalData();
      onResetData();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 select-none animate-fade-in">
      <div className="relative w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-slate-100 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">⚙️</span>
            <h2 className="text-lg font-bold text-white tracking-tight">
              設定與環境校準
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold text-sm"
          >
            ✕
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center bg-slate-950 rounded-xl p-1 border border-slate-800 text-xs">
          <button
            onClick={() => setActiveTab('input')}
            className={`flex-1 py-1.5 rounded-lg font-semibold transition ${
              activeTab === 'input' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            輸入方式
          </button>
          <button
            onClick={() => setActiveTab('calib')}
            className={`flex-1 py-1.5 rounded-lg font-semibold transition ${
              activeTab === 'calib' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            麥克風校準
          </button>
          <button
            onClick={() => setActiveTab('notes')}
            className={`flex-1 py-1.5 rounded-lg font-semibold transition ${
              activeTab === 'notes' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            老師評語
          </button>
          <button
            onClick={() => setActiveTab('privacy')}
            className={`flex-1 py-1.5 rounded-lg font-semibold transition ${
              activeTab === 'privacy' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            隱私與備份
          </button>
        </div>

        {/* Tab 1: Input Mode */}
        {activeTab === 'input' && (
          <div className="flex flex-col gap-3 py-2 text-left">
            {/* Piano Timbre Preload Status Banner */}
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-950/80 border border-amber-500/30">
              <div className="flex items-center gap-2 text-xs">
                <span>🎹</span>
                <span className="font-bold text-amber-200">
                  {timbreStatus.mode === 'sampled'
                    ? `Yamaha C5 平台鋼琴音色已就緒 (${timbreStatus.loadedCount}/${timbreStatus.totalCount})`
                    : timbreStatus.mode === 'loading'
                    ? `平台鋼琴音色預載中 (${timbreStatus.loadedCount}/${timbreStatus.totalCount})...`
                    : '平台鋼琴音色待機中（點擊預載）'}
                </span>
              </div>
              {timbreStatus.mode !== 'sampled' && (
                <button
                  type="button"
                  onClick={() => pianoSynth.preloadSamples()}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[11px] font-bold border border-amber-400/40 transition"
                >
                  立即預載
                </button>
              )}
            </div>

            <span className="text-xs font-semibold text-slate-300">選擇當前琴音來源：</span>

            <div
              onClick={() => onUpdateInputMode('microphone')}
              className={`p-4 rounded-2xl border cursor-pointer transition ${
                progress.selectedInputMode === 'microphone'
                  ? 'bg-blue-600/20 border-blue-500 ring-2 ring-blue-500/50'
                  : 'bg-slate-800/80 border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">🎙️ 麥克風辨音 (iPad / 筆電)</span>
                {progress.selectedInputMode === 'microphone' && (
                  <span className="text-xs text-blue-400 font-bold">使用中 ✓</span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                直接放置於直立鋼琴、平台鋼琴或電鋼琴譜架上，免接線即可辨識旋律。
              </p>
            </div>

            <div
              onClick={handleSelectMidiMode}
              className={`p-4 rounded-2xl border transition ${
                !isMidiSupported && !isBleSupported
                  ? 'opacity-60 cursor-not-allowed bg-slate-950 border-slate-800'
                  : progress.selectedInputMode === 'midi'
                  ? 'bg-blue-600/20 border-blue-500 ring-2 ring-blue-500/50 cursor-pointer'
                  : 'bg-slate-800/80 border-slate-700 cursor-pointer'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">🎹 USB / 藍牙 MIDI 鍵盤</span>
                {!isMidiSupported && !isBleSupported ? (
                  <span className="text-[10px] text-amber-400 font-mono">Safari 原生不支援</span>
                ) : progress.selectedInputMode === 'midi' ? (
                  <span className="text-xs text-blue-400 font-bold">使用中 ✓</span>
                ) : null}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                支援 USB MIDI（熱插拔）與藍牙 BLE MIDI，完整讀取力度、放鍵與延音踏板（CC64）。
              </p>

              {/* MIDI Control Panel (USB selector, BLE connect, Local Synth toggle, Live test) */}
              {(isMidiSupported || isBleSupported) && (
                <div
                  className="mt-3 pt-3 border-t border-slate-700/80 flex flex-col gap-2.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Device Dropdown */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-300 font-semibold">
                      <span>已連接 MIDI 裝置 ({midiDevices.length})</span>
                      {isMidiSupported && (
                        <button
                          type="button"
                          onClick={() => midiAdapter.ensureStarted()}
                          className="text-blue-400 hover:text-blue-300 underline"
                        >
                          重新掃描 USB
                        </button>
                      )}
                    </div>
                    <select
                      value={selectedMidiId}
                      onChange={(e) => handleChangeSelectedDevice(e.target.value)}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                    >
                      <option value="">
                        {midiDevices.length > 0
                          ? `監聽全部已連接裝置 (${midiDevices.length} 台)`
                          : '尚未偵測到 MIDI 鍵盤（插上 USB 或連接藍牙後自動顯示）'}
                      </option>
                      {midiDevices.map((dev) => (
                        <option key={dev.id} value={dev.id}>
                          {dev.transport === 'ble' ? '📡 ' : '🔌 '}
                          {dev.name}
                          {dev.manufacturer ? ` (${dev.manufacturer})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* BLE MIDI Button */}
                  <div className="flex flex-wrap items-center gap-2">
                    {isBleSupported && (
                      <button
                        type="button"
                        disabled={bleState.isConnecting}
                        onClick={handleBleConnectToggle}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                          bleState.isConnected
                            ? 'bg-emerald-600/20 border border-emerald-500/60 text-emerald-300 hover:bg-emerald-600/30'
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        }`}
                      >
                        {bleState.isConnecting
                          ? '📡 搜尋藍牙鋼琴中...'
                          : bleState.isConnected
                          ? `📡 已連線：${bleState.deviceName}（點擊斷開）`
                          : '📡 連接藍牙鋼琴 (BLE MIDI)'}
                      </button>
                    )}

                    {/* Live MIDI Test Indicator */}
                    <div className="ml-auto flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px]">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          lastMidiTest ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                        }`}
                      />
                      <span className="text-slate-300 font-mono">
                        {lastMidiTest
                          ? `試彈：${lastMidiTest.note} (力度 ${lastMidiTest.velocity})`
                          : '彈奏任意鍵測試訊號'}
                      </span>
                    </div>
                  </div>

                  {bleState.error && (
                    <p className="text-[11px] text-rose-400">{bleState.error}</p>
                  )}

                  {/* Local Piano Synth Monitor Toggle */}
                  <label className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 cursor-pointer">
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-slate-100">
                        🔊 本機平台鋼琴音色發聲（Local Synth）
                      </span>
                      <span className="text-[11px] text-slate-400">
                        外接無喇叭 MIDI 鍵盤請開啟；若電鋼琴本身已開喇叭，可關閉避免雙重琴聲。
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={localSynthEnabled}
                      onChange={handleToggleLocalSynth}
                      className="w-4 h-4 accent-blue-500 cursor-pointer shrink-0"
                    />
                  </label>
                </div>
              )}

              {/* Honest iPadOS Safari Guidance */}
              {(!isMidiSupported || isAppleTouchDevice) && (
                <div
                  className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 leading-relaxed"
                  onClick={(e) => e.stopPropagation()}
                >
                  <strong className="text-amber-100">🍎 iPadOS Safari 連線說明：</strong>
                  Apple Safari 原生尚未開放 Web MIDI 與 Web Bluetooth API。
                  <br />
                  • <strong>最簡單免設定</strong>：直接選用上方「🎙️ 麥克風辨音」放上譜架即可彈奏！
                  <br />
                  • <strong>想在 iPad 接 USB / 藍牙 MIDI</strong>：可從 App Store 下載支援 Web MIDI 的瀏覽器（如 <strong>WebMIDI Browser</strong> 或支援藍牙 MIDI 的 <strong>Bluefy</strong>）開啟本頁即可連線。
                </div>
              )}
            </div>

            <div
              onClick={() => onUpdateInputMode('touch')}
              className={`p-4 rounded-2xl border cursor-pointer transition ${
                progress.selectedInputMode === 'touch'
                  ? 'bg-blue-600/20 border-blue-500 ring-2 ring-blue-500/50'
                  : 'bg-slate-800/80 border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">📱 螢幕觸控鍵盤 (靜音練習)</span>
                {progress.selectedInputMode === 'touch' && (
                  <span className="text-xs text-blue-400 font-bold">使用中 ✓</span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                即使身邊暫時沒有鋼琴，也能用手指直接點擊螢幕練習視譜與指法！
              </p>
            </div>
          </div>
        )}

        {/* Tab 2: Calibration */}
        {activeTab === 'calib' && (
          <div className="flex flex-col gap-4 py-2 text-left">
            <div className="flex flex-col gap-1">
              <div className="flex justify-between text-xs font-semibold text-slate-300">
                <span>音高容差 (Pitch Tolerance):</span>
                <span className="font-mono text-amber-400">±{tolerance} cents</span>
              </div>
              <input
                type="range"
                min="20"
                max="65"
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="w-full accent-blue-500 cursor-pointer"
              />
              <span className="text-[10px] text-slate-400">
                4-5 歲幼兒建議設定 ±50~60 cents 容差較寬；6-7 歲熟練後可調小至 ±35 cents。
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex justify-between text-xs font-semibold text-slate-300">
                <span>麥克風增益靈敏度 (Sensitivity):</span>
                <span className="font-mono text-amber-400">{sensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.5"
                step="0.1"
                value={sensitivity}
                onChange={(e) => setSensitivity(Number(e.target.value))}
                className="w-full accent-blue-500 cursor-pointer"
              />
              <span className="text-[10px] text-slate-400">
                若鋼琴聲音較小可調高靈敏度；若環境有回音或雜音可適度降低。
              </span>
            </div>

            {/* Live Mic Diagnostic Box */}
            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 flex flex-col gap-2.5 my-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>🎙️</span>
                  <span>即時麥克風聽琴測試</span>
                </span>
                <button
                  onClick={handleToggleTestMic}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    isTestingMic
                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white animate-pulse'
                  }`}
                >
                  {isTestingMic ? '停止測試' : '開始測試聽琴'}
                </button>
              </div>

              {isTestingMic && (
                <div className="flex items-center justify-between bg-slate-900 p-2.5 rounded-xl border border-slate-700/60">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs text-slate-300">
                      {testNote ? `聽到的音符：${testNote} (${testFreq} Hz)` : '請彈奏鋼琴中央 C 或任意音符...'}
                    </span>
                  </div>
                  {testNote && (
                    <span className="text-xs font-mono font-bold text-emerald-400">
                      {testCents > 0 ? `+${testCents}¢` : `${testCents}¢`}
                    </span>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={handleSaveCalibration}
              className="py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow transition mt-1"
            >
              儲存校準設定
            </button>
          </div>
        )}

        {/* Tab 3: Teacher Notes */}
        {activeTab === 'notes' && (
          <div className="flex flex-col gap-3 py-2 text-left">
            <span className="text-xs font-semibold text-slate-300">新增老師 / 家長暖心評語：</span>
            <div className="flex gap-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="例如：今天 3 指很放鬆，很有音樂感！"
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
              />
              <button
                onClick={handleAddTeacherNote}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow"
              >
                新增
              </button>
            </div>

            <div className="flex flex-col gap-2 max-h-48 overflow-y-auto mt-2">
              {teacherNotesList.map((note, idx) => (
                <div key={idx} className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3 text-xs text-slate-200">
                  {note}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Privacy & Backup */}
        {activeTab === 'privacy' && (
          <div className="flex flex-col gap-4 py-2 text-left text-xs">
            <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 flex flex-col gap-2 text-slate-300">
              <div className="font-bold text-white">🔒 隱私與本機資料保障</div>
              <p>• 本 App 運作於純前端，音訊於音訊執行緒即時計算後立刻捨棄，完全不上傳雲端伺服器。</p>
              <p>• 您可隨時將通關紀錄與徽章資料匯出備份，或在需要時一鍵完全抹除。</p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={exportProgressToJson}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold rounded-xl transition"
              >
                📥 匯出進度備份檔 (JSON)
              </button>
              <button
                onClick={handleClearData}
                className="flex-1 py-2.5 bg-red-900/60 hover:bg-red-800 text-red-200 border border-red-700 font-bold rounded-xl transition"
              >
                🗑️ 清除所有本機資料
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
