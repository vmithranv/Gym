import React, { useState, useMemo } from 'react';
import {
  History,
  Calendar,
  Dumbbell,
  Clock,
  ChevronDown,
  ChevronUp,
  Search,
  Award,
  CheckCircle2
} from 'lucide-react';
import { computeWorkoutVolumeKg, extractWorkoutDateStr } from '../utils/storage';

export default function WorkoutHistoryTab({ workoutHistory = [] }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState(() => (workoutHistory[0]?.id || null));

  const sortedWorkouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...workoutHistory]
      .sort((a, b) => {
        const da = new Date(a.endedAt || a.startedAt || a.date || 0).getTime();
        const db = new Date(b.endedAt || b.startedAt || b.date || 0).getTime();
        return db - da;
      })
      .filter((w) => {
        if (!q) return true;
        const nameMatch = (w.name || '').toLowerCase().includes(q);
        const dateMatch = extractWorkoutDateStr(w).includes(q);
        const exMatch = (w.exercises || []).some((ex) =>
          (ex.name || '').toLowerCase().includes(q)
        );
        return nameMatch || dateMatch || exMatch;
      });
  }, [workoutHistory, searchQuery]);

  return (
    <div className="space-y-4 pb-32 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl hero-gradient text-white p-5 shadow-xl border border-teal-500/20">
        <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider hero-pill-badge text-white mb-2">
              <History className="w-3.5 h-3.5 text-emerald-300" /> Daily Workout Log
            </span>
            <h2 className="text-2xl font-black tracking-tight">Saved Workouts</h2>
            <p className="text-blue-100 text-xs font-medium mt-0.5">
              Every completed session saved for future reference.
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className="text-2xl font-black font-mono leading-none block">
              {workoutHistory.length}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-teal-100">
              Sessions
            </span>
          </div>
        </div>
      </div>

      {/* Search / Filter */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by workout, exercise, or date (YYYY-MM-DD)..."
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white dark:bg-[#181B20] border border-slate-200 dark:border-[#2D333B] text-xs font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>

      {/* Empty State */}
      {sortedWorkouts.length === 0 ? (
        <div className="bg-white dark:bg-[#181B20] rounded-2xl p-8 border border-slate-200 dark:border-[#2D333B] text-center space-y-2">
          <Dumbbell className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-sm font-black text-slate-800 dark:text-slate-200">
            {workoutHistory.length === 0 ? 'No Saved Workouts Yet' : 'No Matching Workouts'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {workoutHistory.length === 0
              ? 'Complete a session and tap "Finish & Save Workout" to track it here daily.'
              : 'Try a different exercise name or date.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedWorkouts.map((workout, idx) => {
            const wId = workout.id || `${extractWorkoutDateStr(workout)}-${idx}`;
            const isExpanded = expandedId === wId;
            const dateStr = extractWorkoutDateStr(workout);
            const volumeKg = computeWorkoutVolumeKg(workout);
            const exercises = workout.exercises || [];
            const totalSets = exercises.reduce(
              (acc, ex) => acc + (ex.sets ? ex.sets.filter((s) => s.completed).length : 0),
              0
            );

            return (
              <div
                key={wId}
                className="bg-white dark:bg-[#181B20] rounded-2xl border border-slate-200 dark:border-[#2D333B] shadow-xs overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : wId)}
                  className="w-full p-4 text-left flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-[#22262E]/40 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-[#A3E635]">
                        <Calendar className="w-3 h-3" /> {dateStr || 'Saved'}
                      </span>
                      {workout.durationMinutes > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                          <Clock className="w-3 h-3" /> {workout.durationMinutes}m
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
                      {workout.name || 'Workout Session'}
                    </h3>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {exercises.length} exercises • {totalSets} sets • {volumeKg.toLocaleString()} kg
                    </p>
                  </div>

                  <div className="shrink-0 text-slate-400">
                    {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-[#2D333B] space-y-2.5 bg-slate-50/50 dark:bg-[#14171C]">
                    {exercises.map((ex, eIdx) => {
                      const completedSets = (ex.sets || []).filter((s) => s.completed);
                      return (
                        <div
                          key={ex.id || `${ex.name}-${eIdx}`}
                          className="p-3 rounded-xl bg-white dark:bg-[#181B20] border border-slate-200/70 dark:border-[#2D333B] space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                              {ex.name}
                            </span>
                            {ex.muscleGroup && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#22262E] text-slate-600 dark:text-slate-300">
                                {ex.muscleGroup}
                              </span>
                            )}
                          </div>

                          {completedSets.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {completedSets.map((s, sIdx) => (
                                <span
                                  key={sIdx}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-mono font-bold"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  {s.weight} kg × {s.reps}
                                  {s.isPr && <Award className="w-3 h-3 text-amber-500" />}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[11px] text-slate-400 italic">No completed sets logged</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
