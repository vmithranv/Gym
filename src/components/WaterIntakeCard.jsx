import React, { useState, useEffect } from 'react';
import { Droplets, Plus, Minus, Flame, Settings2 } from 'lucide-react';
import { loadFromStorage, saveToStorage } from '../utils/storage';
import { notifyLocalDataMutation, CLOUD_SYNCED_EVENT } from '../utils/cloudSyncService';

const getTodayKey = () => new Date().toISOString().split('T')[0];

export default function WaterIntakeCard({ compact = false }) {
  const [waterLogs, setWaterLogs] = useState(() => loadFromStorage('water_intake_logs', {}));
  const [goalMl, setGoalMl] = useState(() => Number(loadFromStorage('water_goal_ml', 2000)) || 2000);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(() => String(Number(loadFromStorage('water_goal_ml', 2000)) || 2000));

  useEffect(() => {
    const handleSync = () => {
      setWaterLogs(loadFromStorage('water_intake_logs', {}));
      const syncedGoal = Number(loadFromStorage('water_goal_ml', 2000)) || 2000;
      setGoalMl(syncedGoal);
      setGoalInput(String(syncedGoal));
    };
    window.addEventListener(CLOUD_SYNCED_EVENT, handleSync);
    return () => window.removeEventListener(CLOUD_SYNCED_EVENT, handleSync);
  }, []);

  const todayKey = getTodayKey();
  const todayMl = Number(waterLogs[todayKey] || 0);
  const glasses = Math.round(todayMl / 250);
  const targetGlasses = Math.max(1, Math.round(goalMl / 250));
  const pct = Math.min(100, Math.round((todayMl / goalMl) * 100));

  // Calculate hydration streak (consecutive days meeting goal, counting today if met or yesterday backwards)
  const streak = (() => {
    let count = 0;
    const d = new Date();
    if (todayMl >= goalMl) {
      count++;
    }
    d.setDate(d.getDate() - 1);
    for (let i = 0; i < 60; i++) {
      const k = d.toISOString().split('T')[0];
      if (Number(waterLogs[k] || 0) >= goalMl) {
        count++;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return count;
  })();

  const updateTodayWater = (deltaMl) => {
    const nextMl = Math.max(0, Math.min(6000, todayMl + deltaMl));
    const updated = { ...waterLogs, [todayKey]: nextMl };
    setWaterLogs(updated);
    saveToStorage('water_intake_logs', updated);
    notifyLocalDataMutation();
  };

  const handleSaveGoal = (e) => {
    e.preventDefault();
    const parsed = Math.max(500, Math.min(5000, Number(goalInput) || 2000));
    setGoalMl(parsed);
    setGoalInput(String(parsed));
    saveToStorage('water_goal_ml', parsed);
    notifyLocalDataMutation();
    setEditingGoal(false);
  };

  return (
    <div className={`bg-white dark:bg-[#181B20] rounded-2xl border border-slate-200/80 dark:border-[#2D333B] shadow-xs ${compact ? 'p-4' : 'p-5'}`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 flex items-center justify-center text-sky-600 dark:text-sky-400">
            <Droplets className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white leading-tight">
              Daily Water Intake
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {glasses} / {targetGlasses} glasses ({todayMl.toLocaleString()} / {goalMl.toLocaleString()} ml)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {streak > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[10px] font-black">
              <Flame className="w-3 h-3" /> {streak}d
            </span>
          )}
          <button
            type="button"
            onClick={() => setEditingGoal(!editingGoal)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#22262E] transition-colors cursor-pointer"
            title="Adjust daily water goal"
            aria-label="Adjust daily water goal"
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {editingGoal && (
        <form onSubmit={handleSaveGoal} className="mb-3 p-2.5 rounded-xl bg-slate-50 dark:bg-[#22262E] flex items-center gap-2">
          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
            Goal (ml):
          </label>
          <input
            type="number"
            min={500}
            max={5000}
            step={250}
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            className="w-24 px-2.5 py-1 rounded-lg bg-white dark:bg-[#181B20] border border-slate-200 dark:border-[#2D333B] text-xs font-bold text-slate-900 dark:text-white outline-none"
          />
          <button
            type="submit"
            className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
          >
            Save
          </button>
        </form>
      )}

      {/* Water Fill Progress Bar */}
      <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-[#22262E] overflow-hidden mb-3">
        <div
          className="h-full rounded-full bg-gradient-to-r from-sky-400 via-teal-500 to-emerald-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => updateTodayWater(-250)}
          disabled={todayMl <= 0}
          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#22262E] dark:hover:bg-[#2D333B] disabled:opacity-40 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" /> 250 ml
        </button>

        <span className="text-xs font-black text-sky-600 dark:text-sky-400">
          {pct}%
        </span>

        <button
          type="button"
          onClick={() => updateTodayWater(250)}
          className="flex-1 max-w-[160px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-blue-600 hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> 250 ml Glass
        </button>
      </div>
    </div>
  );
}
