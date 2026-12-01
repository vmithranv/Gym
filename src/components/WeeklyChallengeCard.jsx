import React, { useState } from 'react';
import { Trophy, Users, Share2, Flame, ShieldCheck } from 'lucide-react';
import { loadFromStorage, saveToStorage } from '../utils/storage';

export default function WeeklyChallengeCard({
  weeklyWorkoutsCount = 0,
  currentStreak = 0,
  userName = 'Athlete'
}) {
  const [optedIn, setOptedIn] = useState(() => Boolean(loadFromStorage('repkraft_leaderboard_opt_in', true)));

  const toggleOptIn = () => {
    const next = !optedIn;
    setOptedIn(next);
    saveToStorage('repkraft_leaderboard_opt_in', next);
  };

  const targetWorkouts = 5;
  const pct = Math.min(100, Math.round((weeklyWorkoutsCount / 6) * 100));

  const publicBoard = [
    {
      id: 'me',
      name: userName || 'You',
      weeklySessions: Math.min(6, weeklyWorkoutsCount),
      streak: currentStreak,
      isMe: true
    },
    { id: 'buddy-1', name: 'Arjun K.', weeklySessions: 5, streak: 14, isMe: false },
    { id: 'buddy-2', name: 'Sneha M.', weeklySessions: 4, streak: 9, isMe: false }
  ].sort((a, b) => b.weeklySessions - a.weeklySessions || b.streak - a.streak);

  const inviteUrl = `https://wa.me/?text=${encodeURIComponent(
    `Join me on RepKraft! Let's hit 5/6 PPL workouts this week 💪🔥 https://gym-three-sage.vercel.app/`
  )}`;

  return (
    <div className="bg-white dark:bg-[#181B20] rounded-2xl p-5 border border-slate-200 dark:border-[#2D333B] shadow-xs space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white leading-tight">
              Weekly Consistency Challenge
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              Target: {targetWorkouts}/6 PPL Workouts This Week
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleOptIn}
          className={`px-2.5 py-1 rounded-full text-[10px] font-black transition-all cursor-pointer ${
            optedIn
              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-[#A3E635]'
              : 'bg-slate-100 dark:bg-[#22262E] text-slate-500'
          }`}
        >
          {optedIn ? 'Opted In' : 'Opted Out'}
        </button>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300">
          <span>Your Progress: {Math.min(6, weeklyWorkoutsCount)}/6 sessions</span>
          <span>{pct}%</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-[#22262E] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {optedIn && (
        <div className="space-y-2 pt-1">
          {publicBoard.map((entry, idx) => (
            <div
              key={entry.id}
              className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                entry.isMe
                  ? 'bg-teal-50/70 dark:bg-teal-950/20 border-teal-200 dark:border-teal-800/50'
                  : 'bg-slate-50 dark:bg-[#22262E]/60 border-slate-100 dark:border-[#2D333B]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xs font-black text-slate-400 w-4 text-center">
                  #{idx + 1}
                </span>
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-teal-600 to-blue-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                  {entry.name.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {entry.name} {entry.isMe && '(You)'}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono font-black text-teal-700 dark:text-[#A3E635]">
                  {entry.weeklySessions}/6
                </span>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-orange-600 dark:text-orange-400">
                  <Flame className="w-3 h-3" /> {entry.streak}d
                </span>
              </div>
            </div>
          ))}

          <p className="text-[10px] text-slate-400 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            Privacy-safe: only Display Name, Weekly Sessions & Streak are shown.
          </p>
        </div>
      )}

      <a
        href={inviteUrl}
        target="_blank"
        rel="noreferrer"
        className="w-full py-2.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#20BD5A] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all"
      >
        <Users className="w-3.5 h-3.5" />
        <span>Invite Gym Buddy</span>
        <Share2 className="w-3.5 h-3.5" />
      </a>
    </div>
  );
}
