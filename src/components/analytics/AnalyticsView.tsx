import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Play } from 'lucide-react';
import { useAcademic } from '@/src/context/AcademicContext';
import {
  calculateExamReadiness,
  computeCoverage,
} from '@/src/lib/academicEngine';

export const AnalyticsView: React.FC = () => {
  const {
    subjects,
    units,
    topics,
    studySessions,
    revisions,
    exams,
    startFocusForTopic,
    setSelectedTopicId,
    setActiveSection,
  } = useAcademic();

  const overall = useMemo(() => computeCoverage(topics), [topics]);
  const readiness = useMemo(() => calculateExamReadiness(topics, exams), [topics, exams]);

  const totalFocusedMinutes = useMemo(
    () => studySessions.reduce((acc, s) => acc + s.duration, 0),
    [studySessions],
  );

  const totalEstimatedMinutes = useMemo(
    () => topics.reduce((acc, t) => acc + t.estimatedMinutes, 0),
    [topics],
  );

  const overdueRevisions = useMemo(() => {
    const now = Date.now();
    return topics.filter(
      (t) =>
        t.status === 'needs_revision' ||
        (t.nextRevisionAt && new Date(t.nextRevisionAt).getTime() <= now),
    );
  }, [topics]);

  const subjectChartData = useMemo(() => {
    return subjects.map((sub) => {
      const subTopics = topics.filter((t) => t.subjectId === sub.id);
      const cov = computeCoverage(subTopics);
      const plannedMin = subTopics.reduce((a, t) => a + t.estimatedMinutes, 0);
      const actualMin = subTopics.reduce((a, t) => a + t.actualMinutes, 0);
      return {
        name: sub.code || sub.name.slice(0, 10),
        fullName: sub.name,
        completion: cov.percentage,
        plannedHours: Number((plannedMin / 60).toFixed(1)),
        actualHours: Number((actualMin / 60).toFixed(1)),
        color: sub.color,
      };
    });
  }, [subjects, topics]);

  const weeklyConsistencyData = useMemo(() => {
    const days: Array<{ day: string; minutes: number }> = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const ymd = d.toISOString().slice(0, 10);
      const mins = studySessions
        .filter((s) => s.startTime.slice(0, 10) === ymd)
        .reduce((acc, s) => acc + s.duration, 0);
      days.push({
        day: d.toLocaleDateString(undefined, { weekday: 'short' }),
        minutes: mins,
      });
    }
    return days;
  }, [studySessions]);

  const confidenceDistData = useMemo(() => {
    return [1, 2, 3, 4, 5].map((level) => ({
      level: `${level}/5`,
      count: topics.filter((t) => t.confidence === level).length,
    }));
  }, [topics]);

  const weakTopics = useMemo(
    () =>
      topics
        .filter((t) => t.confidence <= 2 || t.status === 'needs_revision')
        .sort((a, b) => a.confidence - b.confidence),
    [topics],
  );

  const revisionSuccessRate = useMemo(() => {
    if (revisions.length === 0) return 0;
    const good = revisions.filter((r) => r.response === 'good' || r.response === 'easy').length;
    return Math.round((good / revisions.length) * 100);
  }, [revisions]);

  const tooltipStyle = {
    backgroundColor: '#111114',
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: '6px',
    fontSize: '12px',
    color: '#F4F4F5',
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto px-6 lg:px-10 py-8 space-y-10">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">Academic Analytics</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Empirical progress telemetry calculated strictly from your syllabus records, study sessions, and SM-2 revisions.
          </p>
        </div>

        {/* Unboxed 5-column Telemetry Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 border-y border-white/[0.06] divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06]">
          <div className="py-4 lg:pr-5">
            <div className="text-xs text-zinc-500">Syllabus Completion</div>
            <div className="text-2xl font-mono font-medium text-white mt-1 tabular-nums">
              {overall.percentage}%
            </div>
            <div className="text-[11px] font-mono text-zinc-500 mt-0.5 tabular-nums">
              {overall.completedTopics}/{overall.totalTopics} topics
            </div>
          </div>

          <div className="py-4 lg:px-5">
            <div className="text-xs text-zinc-500">Total Focused Time</div>
            <div className="text-2xl font-mono font-medium text-zinc-100 mt-1 tabular-nums">
              {(totalFocusedMinutes / 60).toFixed(1)}h
            </div>
            <div className="text-[11px] font-mono text-zinc-500 mt-0.5 tabular-nums">
              {totalFocusedMinutes}m · {studySessions.length} sessions
            </div>
          </div>

          <div className="py-4 lg:px-5">
            <div className="text-xs text-zinc-500">Est. Remaining</div>
            <div className="text-2xl font-mono font-medium text-zinc-100 mt-1 tabular-nums">
              {(overall.estimatedRemainingMinutes / 60).toFixed(1)}h
            </div>
            <div className="text-[11px] font-mono text-zinc-500 mt-0.5 tabular-nums">
              Planned {(totalEstimatedMinutes / 60).toFixed(1)}h
            </div>
          </div>

          <div className="py-4 lg:px-5">
            <div className="text-xs text-zinc-500">Overdue Revisions</div>
            <div className="text-2xl font-mono font-medium text-amber-300 mt-1 tabular-nums">
              {overdueRevisions.length}
            </div>
            <div className="text-[11px] font-mono text-zinc-500 mt-0.5 tabular-nums">
              Recall success {revisionSuccessRate}%
            </div>
          </div>

          <div className="py-4 lg:pl-5">
            <div className="text-xs text-zinc-500">Exam Readiness</div>
            <div className="text-2xl font-mono font-medium text-emerald-400 mt-1 tabular-nums">
              {readiness.overallReadiness}%
            </div>
            <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
              Composite index
            </div>
          </div>
        </div>

        {/* Examination Readiness Breakdown */}
        <section className="pb-8 border-b border-white/[0.06] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs uppercase tracking-wider text-zinc-400">
              Examination Readiness Indicator Breakdown
            </h2>
            <span className="text-xs font-mono text-emerald-400 tabular-nums">
              {readiness.overallReadiness}%
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-xs">
            {[
              ['Syllabus Completion (40%)', readiness.completionComponent, 'bg-zinc-200'],
              ['Normalized Confidence (25%)', readiness.confidenceComponent, 'bg-zinc-400'],
              ['Revision Currency (20%)', readiness.revisionHealthComponent, 'bg-violet-400'],
              ['Exam Time Buffer (15%)', readiness.timeBufferComponent, 'bg-emerald-400'],
            ].map(([label, val, barColor]) => (
              <div key={label as string} className="space-y-2">
                <div className="flex justify-between text-zinc-300 gap-2">
                  <span className="truncate">{label}</span>
                  <span className="font-mono tabular-nums">{val}%</span>
                </div>
                <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className={`h-full ${barColor as string}`}
                    style={{ width: `${val as number}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-zinc-500 leading-relaxed">{readiness.explanation}</p>
        </section>

        {/* Charts Grid — Open Minimalist Canvas */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-10 gap-y-10 pb-8 border-b border-white/[0.06]">
          {/* Subject Completion */}
          <div className="space-y-4">
            <h2 className="text-xs uppercase tracking-wider text-zinc-400">
              Subject-Wise Completion (%)
            </h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272A" vertical={false} />
                  <XAxis dataKey="name" stroke="#71717A" fontSize={11} tickLine={false} />
                  <YAxis stroke="#71717A" fontSize={11} domain={[0, 100]} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                  <Bar dataKey="completion" radius={[3, 3, 0, 0]}>
                    {subjectChartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Weekly Consistency */}
          <div className="space-y-4">
            <h2 className="text-xs uppercase tracking-wider text-zinc-400">
              Weekly Consistency (Focused Minutes · Last 7 Days)
            </h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyConsistencyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272A" vertical={false} />
                  <XAxis dataKey="day" stroke="#71717A" fontSize={11} tickLine={false} />
                  <YAxis stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                  <Bar dataKey="minutes" fill="#E4E4E7" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Planned vs Actual Hours */}
          <div className="space-y-4">
            <h2 className="text-xs uppercase tracking-wider text-zinc-400">
              Planned vs Actual Study Hours
            </h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272A" vertical={false} />
                  <XAxis dataKey="name" stroke="#71717A" fontSize={11} tickLine={false} />
                  <YAxis stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                  <Bar dataKey="plannedHours" name="Planned (h)" fill="#3F3F46" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="actualHours" name="Actual (h)" fill="#10B981" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Confidence Distribution */}
          <div className="space-y-4">
            <h2 className="text-xs uppercase tracking-wider text-zinc-400">
              Topic Confidence Distribution
            </h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={confidenceDistData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272A" vertical={false} />
                  <XAxis dataKey="level" stroke="#71717A" fontSize={11} tickLine={false} />
                  <YAxis stroke="#71717A" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                  <Bar dataKey="count" name="Topics" fill="#A1A1AA" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Unit Progress & Weak Topics */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="space-y-4">
            <h2 className="text-xs uppercase tracking-wider text-zinc-400">Unit-Wise Progress</h2>
            <div className="space-y-3.5 max-h-72 overflow-y-auto pr-2">
              {units.map((u) => {
                const uTopics = topics.filter((t) => t.unitId === u.id);
                const uCov = computeCoverage(uTopics);
                const sub = subjects.find((s) => s.id === u.subjectId);
                return (
                  <div key={u.id} className="space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-200 truncate">
                        <span className="font-mono text-zinc-500 mr-2">{sub?.code}</span>
                        {u.name}
                      </span>
                      <span className="font-mono text-zinc-400 tabular-nums shrink-0">
                        {uCov.percentage}% ({uCov.completedTopics}/{uCov.totalTopics})
                      </span>
                    </div>
                    <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full"
                        style={{
                          width: `${uCov.percentage}%`,
                          backgroundColor: sub?.color || '#E4E4E7',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 lg:border-l lg:border-white/[0.06] lg:pl-10">
            <h2 className="text-xs uppercase tracking-wider text-zinc-400">
              Attention-Needed Topics ({weakTopics.length})
            </h2>
            {weakTopics.length === 0 ? (
              <div className="text-xs text-zinc-500 py-8">
                No weak topics detected. Confidence across active topics is solid.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.05] max-h-72 overflow-y-auto pr-1">
                {weakTopics.map((t) => (
                  <div
                    key={t.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTopicId(t.id);
                        setActiveSection('universe');
                      }}
                      className="text-left min-w-0 hover:text-white transition-colors"
                    >
                      <div className="text-zinc-200 font-medium truncate">{t.title}</div>
                      <div className="text-[11px] font-mono text-rose-400/90 mt-0.5">
                        Confidence {t.confidence}/5 · {t.status.replace('_', ' ')}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => startFocusForTopic(t.id)}
                      className="px-2.5 py-1 rounded-md border border-white/[0.08] hover:bg-white/[0.05] text-[11px] text-zinc-200 flex items-center gap-1 shrink-0 transition-colors"
                    >
                      <Play className="w-3 h-3" />
                      <span>Study</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
