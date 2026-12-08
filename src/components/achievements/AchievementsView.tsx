import React, { useMemo } from 'react';
import { CheckCircle2, Flame, Lock } from 'lucide-react';
import { useAcademic } from '@/src/context/AcademicContext';
import { isTopicMastered } from '@/src/lib/academicEngine';

export const AchievementsView: React.FC = () => {
  const {
    profile,
    topics,
    studySessions,
    revisions,
    achievements,
    currentStreak,
    longestStreak,
  } = useAcademic();

  const totalMinutes = useMemo(
    () => studySessions.reduce((acc, s) => acc + s.duration, 0),
    [studySessions],
  );

  const weeklyChallengeMinutes = useMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return studySessions
      .filter((s) => new Date(s.startTime).getTime() >= weekAgo)
      .reduce((acc, s) => acc + s.duration, 0);
  }, [studySessions]);

  const weeklyTarget = profile?.weeklyGoalMinutes || 840;
  const level = Math.floor((profile?.xp || 0) / 250) + 1;
  const levelProgress = Math.round((((profile?.xp || 0) % 250) / 250) * 100);

  const earnedCount = achievements.filter((a) => Boolean(a.earnedAt)).length;

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-6 lg:px-10 py-8 space-y-10">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Achievements &amp; Consistency
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Milestones earned through genuine focus blocks, verified recall, and syllabus progression.
          </p>
        </div>

        {/* Unboxed Personal Records Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-white/[0.06] divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06]">
          <div className="py-4 lg:pr-6">
            <div className="text-xs text-zinc-500">Scholar Level &amp; XP</div>
            <div className="text-2xl font-mono font-medium text-white mt-1 tabular-nums">
              Lv.{level} · {profile?.xp || 0} XP
            </div>
            <div className="mt-2.5 h-1 rounded-full bg-white/[0.06] overflow-hidden">
              <div className="h-full bg-zinc-200" style={{ width: `${levelProgress}%` }} />
            </div>
          </div>

          <div className="py-4 lg:px-6">
            <div className="text-xs text-zinc-500 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>Study Streaks</span>
            </div>
            <div className="text-2xl font-mono font-medium text-amber-300 mt-1 tabular-nums">
              {currentStreak}d
            </div>
            <div className="text-[11px] font-mono text-zinc-500 mt-0.5 tabular-nums">
              Best record: {longestStreak}d
            </div>
          </div>

          <div className="py-4 lg:px-6">
            <div className="text-xs text-zinc-500">Logged Focus &amp; Recall</div>
            <div className="text-2xl font-mono font-medium text-zinc-100 mt-1 tabular-nums">
              {(totalMinutes / 60).toFixed(1)}h
            </div>
            <div className="text-[11px] font-mono text-zinc-500 mt-0.5 tabular-nums">
              {revisions.length} reviews · {topics.filter(isTopicMastered).length} mastered
            </div>
          </div>

          <div className="py-4 lg:pl-6">
            <div className="text-xs text-zinc-500">Weekly Challenge</div>
            <div className="text-2xl font-mono font-medium text-emerald-400 mt-1 tabular-nums">
              {Math.min(100, Math.round((weeklyChallengeMinutes / weeklyTarget) * 100))}%
            </div>
            <div className="text-[11px] font-mono text-zinc-500 mt-0.5 tabular-nums">
              {weeklyChallengeMinutes} / {weeklyTarget} min
            </div>
          </div>
        </div>

        {/* Achievement Catalog */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="text-xs uppercase tracking-wider text-zinc-400">
              Milestones ({earnedCount}/{achievements.length} unlocked)
            </h2>
            <span className="text-[11px] font-mono text-zinc-500">
              XP awarded only on verified study actions
            </span>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {achievements.map((ach) => {
              const unlocked = Boolean(ach.earnedAt);
              return (
                <div
                  key={ach.id}
                  className={`py-4 flex flex-wrap items-center justify-between gap-4 ${
                    unlocked ? 'opacity-100' : 'opacity-55'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="mt-0.5">
                      {unlocked ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-zinc-600 shrink-0" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-sm font-medium text-white">{ach.name}</h3>
                        <span className="text-[11px] font-mono capitalize text-zinc-500">
                          {ach.category} · +{ach.xp} XP
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">{ach.description}</p>
                    </div>
                  </div>

                  <div className="text-[11px] font-mono text-zinc-500 shrink-0 tabular-nums">
                    {unlocked ? `Earned ${ach.earnedAt!.slice(0, 10)}` : 'In progress'}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
