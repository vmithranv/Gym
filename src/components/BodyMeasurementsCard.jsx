import React, { useState, useEffect } from 'react';
import { Ruler, Plus, Info } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { loadFromStorage, saveToStorage } from '../utils/storage';
import { notifyLocalDataMutation, CLOUD_SYNCED_EVENT } from '../utils/cloudSyncService';

export default function BodyMeasurementsCard({ weightKg = 65, heightCm = 160 }) {
  const [measurements, setMeasurements] = useState(() => loadFromStorage('body_measurements', []));
  const [chest, setChest] = useState('');
  const [waist, setWaist] = useState('');
  const [arms, setArms] = useState('');
  const [thighs, setThighs] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    const handleSync = () => {
      setMeasurements(loadFromStorage('body_measurements', []));
    };
    window.addEventListener(CLOUD_SYNCED_EVENT, handleSync);
    return () => window.removeEventListener(CLOUD_SYNCED_EVENT, handleSync);
  }, []);

  const w = Number(weightKg) || 65;
  const hMeters = (Number(heightCm) || 160) / 100;
  const bmi = hMeters > 0 ? (w / (hMeters * hMeters)).toFixed(1) : '25.4';

  const handleSave = (e) => {
    e.preventDefault();
    if (!chest && !waist && !arms && !thighs) return;
    const entry = {
      id: `bm-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      chest: chest ? Number(chest) : null,
      waist: waist ? Number(waist) : null,
      arms: arms ? Number(arms) : null,
      thighs: thighs ? Number(thighs) : null
    };
    const updated = [entry, ...measurements].slice(0, 60);
    setMeasurements(updated);
    saveToStorage('body_measurements', updated);
    notifyLocalDataMutation();
    setChest('');
    setWaist('');
    setArms('');
    setThighs('');
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const chartData = [...measurements].reverse().slice(-12);

  return (
    <div className="bg-white dark:bg-[#181B20] rounded-2xl p-5 border border-slate-200 dark:border-[#2D333B] shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-500/15 flex items-center justify-center text-teal-600 dark:text-[#A3E635]">
            <Ruler className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Body Measurements & Composition
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {w} kg • {heightCm || 160} cm
            </p>
          </div>
        </div>

        <div className="text-right">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
            BMI
          </span>
          <span className="text-lg font-black text-teal-700 dark:text-[#A3E635] font-mono">
            {bmi}
          </span>
        </div>
      </div>

      <div className="p-2.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/20 border border-teal-200/70 dark:border-teal-800/40 flex items-start gap-2 text-[11px] text-teal-800 dark:text-teal-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-teal-600 dark:text-teal-400" />
        <span>
          Muscle is denser than fat—gaining lean muscle can raise your BMI even while your waist gets leaner. Track cm measurements alongside weight!
        </span>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <input
          type="number"
          step="0.1"
          placeholder="Chest (cm)"
          value={chest}
          onChange={(e) => setChest(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#22262E] border border-slate-200 dark:border-[#2D333B] text-xs font-bold outline-none"
        />
        <input
          type="number"
          step="0.1"
          placeholder="Waist (cm)"
          value={waist}
          onChange={(e) => setWaist(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#22262E] border border-slate-200 dark:border-[#2D333B] text-xs font-bold outline-none"
        />
        <input
          type="number"
          step="0.1"
          placeholder="Arms (cm)"
          value={arms}
          onChange={(e) => setArms(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#22262E] border border-slate-200 dark:border-[#2D333B] text-xs font-bold outline-none"
        />
        <input
          type="number"
          step="0.1"
          placeholder="Thighs (cm)"
          value={thighs}
          onChange={(e) => setThighs(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#22262E] border border-slate-200 dark:border-[#2D333B] text-xs font-bold outline-none"
        />
        <button
          type="submit"
          className="col-span-2 sm:col-span-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
        >
          <Plus className="w-3.5 h-3.5" /> {savedNotice ? 'Saved Measurements!' : 'Log Monthly Check-In'}
        </button>
      </form>

      {chartData.length > 0 && (
        <div className="h-44 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} width={32} domain={['auto', 'auto']} />
              <Tooltip />
              <Line type="monotone" dataKey="chest" name="Chest (cm)" stroke="#0d9488" strokeWidth={2} dot={{ r: 3 }} connectNulls />
              <Line type="monotone" dataKey="waist" name="Waist (cm)" stroke="#f97316" strokeWidth={2} dot={{ r: 3 }} connectNulls />
              <Line type="monotone" dataKey="arms" name="Arms (cm)" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} connectNulls />
              <Line type="monotone" dataKey="thighs" name="Thighs (cm)" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
