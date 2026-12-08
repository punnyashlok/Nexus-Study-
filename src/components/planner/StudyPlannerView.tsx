import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useAcademic } from '@/src/context/AcademicContext';
import { generateStudyRecommendations } from '@/src/lib/academicEngine';
import type { TaskPriority } from '@/src/types/academic';

type PlannerTab = 'daily' | 'weekly' | 'monthly' | 'exams';

function formatYMD(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function getWeekDates(anchorDateStr: string): string[] {
  const anchor = new Date(anchorDateStr + 'T12:00:00');
  const day = anchor.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(anchor);
  mon.setDate(anchor.getDate() + diffToMon);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    return formatYMD(d);
  });
}

function getMonthGrid(year: number, monthIndex: number): Array<string | null> {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, monthIndex, d);
    cells.push(formatYMD(dt));
  }
  return cells;
}

export const StudyPlannerView: React.FC = () => {
  const {
    subjects,
    topics,
    dependencies,
    studyTasks,
    studySessions,
    exams,
    profile,
    todayMinutes,
    createStudyTask,
    updateStudyTask,
    deleteStudyTask,
    createExamEvent,
    deleteExamEvent,
    startFocusForTopic,
  } = useAcademic();

  const todayStr = formatYMD(new Date());
  const [tab, setTab] = useState<PlannerTab>('weekly');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [filterSubjectId, setFilterSubjectId] = useState<string>('all');
  const [dismissedRecIds, setDismissedRecIds] = useState<Set<string>>(new Set());

  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubjectId, setTaskSubjectId] = useState<string>(subjects[0]?.id || '');
  const [taskTopicId, setTaskTopicId] = useState<string>('');
  const [taskDate, setTaskDate] = useState(todayStr);
  const [taskTime, setTaskTime] = useState('10:00');
  const [taskDuration, setTaskDuration] = useState(45);
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskType, setTaskType] = useState<'study' | 'revision' | 'exam' | 'assignment'>('study');

  const [showExamModal, setShowExamModal] = useState(false);
  const [examSubjectId, setExamSubjectId] = useState(subjects[0]?.id || '');
  const [examTitle, setExamTitle] = useState('');
  const [examDate, setExamDate] = useState(todayStr);
  const [examTime, setExamTime] = useState('09:30');
  const [examDuration, setExamDuration] = useState(120);
  const [examVenue, setExamVenue] = useState('');

  const [dragTaskId, setDragTaskId] = useState<string | null>(null);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const recommendations = useMemo(
    () =>
      generateStudyRecommendations(topics, subjects, dependencies, exams, 6).filter(
        (r) => !dismissedRecIds.has(r.topic.id),
      ),
    [topics, subjects, dependencies, exams, dismissedRecIds],
  );

  const filteredTasks = useMemo(() => {
    if (filterSubjectId === 'all') return studyTasks;
    return studyTasks.filter((t) => t.subjectId === filterSubjectId);
  }, [studyTasks, filterSubjectId]);

  const missedTasks = useMemo(
    () => filteredTasks.filter((t) => t.status === 'missed'),
    [filteredTasks],
  );

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  const weeklyMinutes = useMemo(() => {
    const weekSet = new Set(weekDates);
    return studySessions
      .filter((s) => weekSet.has(s.startTime.slice(0, 10)))
      .reduce((acc, s) => acc + s.duration, 0);
  }, [studySessions, weekDates]);

  const monthAnchor = new Date(selectedDate + 'T12:00:00');
  const monthGrid = useMemo(
    () => getMonthGrid(monthAnchor.getFullYear(), monthAnchor.getMonth()),
    [monthAnchor],
  );

  const priorityColors: Record<TaskPriority, string> = {
    critical: 'text-rose-400',
    high: 'text-amber-300',
    medium: 'text-zinc-300',
    low: 'text-zinc-500',
  };

  const handleDropOnDate = async (targetDate: string) => {
    if (!dragTaskId) return;
    await updateStudyTask(dragTaskId, {
      scheduledDate: targetDate,
      status: targetDate >= todayStr ? 'pending' : 'missed',
    });
    setDragTaskId(null);
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto px-6 lg:px-10 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-white">Study Planner</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Daily, weekly, monthly, and examination scheduling with local priority recommendations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterSubjectId}
              onChange={(e) => setFilterSubjectId(e.target.value)}
              className="px-3 py-1.5 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
            >
              <option value="all">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowExamModal(true)}
              className="px-3 py-1.5 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-xs text-zinc-200 flex items-center gap-1.5 whitespace-nowrap"
            >
              <GraduationCap className="w-3.5 h-3.5 text-zinc-400" />
              <span>Add Exam</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTaskDate(selectedDate);
                setShowTaskModal(true);
              }}
              className="px-3.5 py-1.5 rounded-md bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Schedule Task</span>
            </button>
          </div>
        </div>

        {/* Unboxed Daily & Weekly Goal Progress */}
        <div className="grid grid-cols-1 md:grid-cols-2 border-y border-white/[0.06] divide-y md:divide-y-0 md:divide-x divide-white/[0.06] py-4">
          <div className="md:pr-6 py-1 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs text-zinc-500">Daily Goal</div>
              <div className="text-lg font-mono font-semibold text-white mt-0.5">
                {todayMinutes} / {profile?.dailyGoalMinutes || 120} min
              </div>
            </div>
            <div className="w-36 h-1 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-zinc-100"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((todayMinutes / (profile?.dailyGoalMinutes || 120)) * 100),
                  )}%`,
                }}
              />
            </div>
          </div>

          <div className="md:pl-6 py-1 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs text-zinc-500">Weekly Goal</div>
              <div className="text-lg font-mono font-semibold text-white mt-0.5">
                {weeklyMinutes} / {profile?.weeklyGoalMinutes || 840} min
              </div>
            </div>
            <div className="w-36 h-1 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-zinc-400"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((weeklyMinutes / (profile?.weeklyGoalMinutes || 840)) * 100),
                  )}%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* WHAT SHOULD I STUDY NEXT? */}
        <section className="space-y-4 border-b border-white/[0.06] pb-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">What Should I Study Next?</h2>
              <p className="text-xs text-zinc-500">
                Ranked locally by prerequisite completion, topic importance, confidence, revision urgency, and exam proximity.
              </p>
            </div>
            {dismissedRecIds.size > 0 && (
              <button
                type="button"
                onClick={() => setDismissedRecIds(new Set())}
                className="text-xs text-zinc-400 hover:text-white flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restore Overridden</span>
              </button>
            )}
          </div>

          {recommendations.length === 0 ? (
            <div className="text-xs text-zinc-500 py-2">
              No pending recommendations right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06]">
              {recommendations.slice(0, 3).map((rec, idx) => (
                <div
                  key={rec.topic.id}
                  className="py-4 lg:py-0 lg:px-6 first:lg:pl-0 last:lg:pr-0 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span style={{ color: rec.subject?.color || '#A1A1AA' }}>
                        {rec.subject?.code} · {rec.subject?.name}
                      </span>
                      <span className="text-zinc-600">#{idx + 1}</span>
                    </div>
                    <div className="text-sm font-medium text-white">{rec.topic.title}</div>
                    <ul className="space-y-0.5 text-[11px] text-zinc-400">
                      {rec.reasons.map((r, i) => (
                        <li key={i}>· {r}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center gap-3 pt-1 text-[11px]">
                    <button
                      type="button"
                      onClick={() => startFocusForTopic(rec.topic.id)}
                      className="px-2.5 py-1 rounded bg-zinc-100 hover:bg-white font-medium text-zinc-950 flex items-center gap-1"
                    >
                      <Play className="w-3 h-3" />
                      <span>Study</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        createStudyTask({
                          topicId: rec.topic.id,
                          subjectId: rec.topic.subjectId,
                          title: `Study: ${rec.topic.title}`,
                          scheduledDate: todayStr,
                          scheduledTime: '15:00',
                          estimatedDuration: rec.topic.estimatedMinutes || 45,
                          actualDuration: 0,
                          priority: 'high',
                          status: 'pending',
                          taskType: rec.topic.status === 'needs_revision' ? 'revision' : 'study',
                        })
                      }
                      className="text-zinc-300 hover:text-white"
                    >
                      Plan Today
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDismissedRecIds((prev) => new Set(prev).add(rec.topic.id))
                      }
                      className="text-zinc-500 hover:text-zinc-300 ml-auto"
                    >
                      Override
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Missed Tasks Alert */}
        {missedTasks.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-500/25 pb-4 text-xs">
            <div className="flex items-center gap-2.5 text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <span className="font-semibold">{missedTasks.length} missed task(s):</span>{' '}
                {missedTasks.map((m) => m.title).join(', ')}
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                await Promise.all(
                  missedTasks.map((m) =>
                    updateStudyTask(m.id, { scheduledDate: todayStr, status: 'pending' }),
                  ),
                );
              }}
              className="px-3 py-1 rounded border border-amber-500/35 text-amber-200 hover:bg-amber-500/10 whitespace-nowrap"
            >
              Reschedule to Today
            </button>
          </div>
        )}

        {/* Mode Tabs */}
        <div className="flex items-center justify-between flex-wrap gap-3 border-b border-white/[0.06] pb-3">
          <div className="flex items-center gap-5 text-xs">
            {(
              [
                ['daily', 'Daily'],
                ['weekly', 'Weekly'],
                ['monthly', 'Monthly'],
                ['exams', 'Exams'],
              ] as Array<[PlannerTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`pb-1 transition-colors whitespace-nowrap ${
                  tab === id
                    ? 'text-white font-medium border-b border-white'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-2.5 py-1 rounded bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-zinc-200"
          />
        </div>

        {/* DAILY VIEW */}
        {tab === 'daily' && (
          <div className="divide-y divide-white/[0.05]">
            {filteredTasks
              .filter((t) => t.scheduledDate === selectedDate)
              .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime))
              .map((task) => {
                const sub = task.subjectId ? subjectMap.get(task.subjectId) : undefined;
                return (
                  <div
                    key={task.id}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02] px-2 -mx-2 rounded-md"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          updateStudyTask(task.id, {
                            status: task.status === 'completed' ? 'pending' : 'completed',
                            actualDuration:
                              task.status === 'completed' ? 0 : task.estimatedDuration,
                          })
                        }
                        className={
                          task.status === 'completed'
                            ? 'text-emerald-400'
                            : 'text-zinc-600 hover:text-zinc-200'
                        }
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                      <div className="min-w-0">
                        <div
                          className={`text-sm ${
                            task.status === 'completed'
                              ? 'line-through text-zinc-500'
                              : 'text-white'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="text-[11px] font-mono text-zinc-500">
                          {task.scheduledTime || 'Anytime'} · {task.estimatedDuration}m ·{' '}
                          <span className={priorityColors[task.priority]}>{task.priority}</span>
                          {sub ? ` · ${sub.code}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {task.topicId && (
                        <button
                          type="button"
                          onClick={() => startFocusForTopic(task.topicId!)}
                          className="px-2.5 py-1 rounded border border-white/[0.08] hover:bg-white/[0.05] text-[11px] text-zinc-200"
                        >
                          Focus
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteStudyTask(task.id)}
                        className="p-1 text-zinc-600 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

            {filteredTasks.filter((t) => t.scheduledDate === selectedDate).length === 0 && (
              <div className="py-12 text-center text-xs text-zinc-500">
                No study tasks scheduled for {selectedDate}.
              </div>
            )}
          </div>
        )}

        {/* WEEKLY DRAG-AND-DROP COLUMNS (Clean vertical hairlines, zero nested boxes) */}
        {tab === 'weekly' && (
          <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-white/[0.06] border-b border-white/[0.06]">
            {weekDates.map((dayStr) => {
              const dayTasks = filteredTasks.filter((t) => t.scheduledDate === dayStr);
              const isToday = dayStr === todayStr;
              const dayLabel = new Date(dayStr + 'T12:00:00').toLocaleDateString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              });
              return (
                <div
                  key={dayStr}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnDate(dayStr)}
                  className={`px-3 py-3 min-h-[260px] flex flex-col gap-2.5 ${
                    isToday ? 'bg-white/[0.02]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                    <span className={`text-xs font-medium ${isToday ? 'text-white' : 'text-zinc-400'}`}>
                      {dayLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setTaskDate(dayStr);
                        setShowTaskModal(true);
                      }}
                      className="text-zinc-500 hover:text-white"
                      title={`Add task on ${dayStr}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-2 flex-1">
                    {dayTasks.map((t) => {
                      const sub = t.subjectId ? subjectMap.get(t.subjectId) : undefined;
                      return (
                        <div
                          key={t.id}
                          draggable
                          onDragStart={() => setDragTaskId(t.id)}
                          className="p-2 rounded-md bg-white/[0.03] hover:bg-white/[0.06] cursor-grab active:cursor-grabbing space-y-1 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <span
                              className={`text-xs leading-snug ${
                                t.status === 'completed'
                                  ? 'line-through text-zinc-500'
                                  : 'text-zinc-100'
                              }`}
                            >
                              {t.title}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateStudyTask(t.id, {
                                  status: t.status === 'completed' ? 'pending' : 'completed',
                                })
                              }
                              className={
                                t.status === 'completed'
                                  ? 'text-emerald-400 shrink-0'
                                  : 'text-zinc-600 hover:text-zinc-200 shrink-0'
                              }
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                            <span style={{ color: sub?.color }}>
                              {sub?.code || t.taskType}
                            </span>
                            <span>{t.estimatedDuration}m</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* MONTHLY CALENDAR */}
        {tab === 'monthly' && (
          <div className="space-y-3">
            <div className="text-sm font-medium text-white">
              {monthAnchor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </div>
            <div className="grid grid-cols-7 gap-px bg-white/[0.06] border border-white/[0.06] rounded-lg overflow-hidden">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div
                  key={d}
                  className="bg-[#0B0B0D] py-2 text-center text-[11px] font-mono text-zinc-500"
                >
                  {d}
                </div>
              ))}
              {monthGrid.map((cell, idx) => {
                if (!cell) return <div key={`empty_${idx}`} className="h-24 bg-[#09090B]" />;
                const cellTasks = filteredTasks.filter((t) => t.scheduledDate === cell);
                const cellExams = exams.filter((e) => e.date === cell);
                const isToday = cell === todayStr;
                return (
                  <button
                    key={cell}
                    type="button"
                    onClick={() => {
                      setSelectedDate(cell);
                      setTab('daily');
                    }}
                    className={`h-24 p-2 text-left flex flex-col justify-between overflow-hidden transition-colors ${
                      isToday ? 'bg-white/[0.05]' : 'bg-[#09090B] hover:bg-white/[0.025]'
                    }`}
                  >
                    <span className={`text-[11px] font-mono ${isToday ? 'text-white font-semibold' : 'text-zinc-500'}`}>
                      {Number(cell.slice(8, 10))}
                    </span>
                    <div className="space-y-0.5 w-full">
                      {cellExams.map((e) => (
                        <div key={e.id} className="text-[10px] text-amber-300 truncate">
                          Exam: {e.title}
                        </div>
                      ))}
                      {cellTasks.slice(0, 2).map((t) => (
                        <div key={t.id} className="text-[10px] text-zinc-300 truncate">
                          · {t.title}
                        </div>
                      ))}
                      {cellTasks.length > 2 && (
                        <div className="text-[10px] font-mono text-zinc-500">
                          +{cellTasks.length - 2} more
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* EXAMINATION CALENDAR */}
        {tab === 'exams' && (
          <div className="divide-y divide-white/[0.06]">
            {exams.length === 0 ? (
              <div className="py-12 text-center text-xs text-zinc-500">
                No upcoming examinations scheduled.
              </div>
            ) : (
              exams.map((exam) => {
                const sub = subjectMap.get(exam.subjectId);
                const daysLeft = Math.ceil(
                  (new Date(exam.date).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
                );
                return (
                  <div
                    key={exam.id}
                    className="py-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-mono" style={{ color: sub?.color || '#A1A1AA' }}>
                        {sub?.code} · {sub?.name}
                      </div>
                      <div className="text-sm font-medium text-white">{exam.title}</div>
                      <div className="text-xs text-zinc-500 flex items-center gap-3">
                        <span className="flex items-center gap-1 font-mono">
                          <Calendar className="w-3.5 h-3.5" />
                          {exam.date}
                        </span>
                        <span className="flex items-center gap-1 font-mono">
                          <Clock className="w-3.5 h-3.5" />
                          {exam.startTime} ({exam.durationMinutes}m)
                        </span>
                        {exam.venue && <span>· {exam.venue}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-lg font-mono font-semibold text-amber-300">
                          {daysLeft >= 0 ? `${daysLeft}d` : 'Past'}
                        </div>
                        <div className="text-[10px] text-zinc-500">Remaining</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteExamEvent(exam.id)}
                        className="p-2 text-zinc-600 hover:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Task Creation Modal */}
      {showTaskModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111114] border border-white/[0.1] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Schedule Study Task</h3>
              <button type="button" onClick={() => setShowTaskModal(false)} className="text-zinc-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Task title..."
                className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={taskSubjectId}
                  onChange={(e) => {
                    setTaskSubjectId(e.target.value);
                    setTaskTopicId('');
                  }}
                  className="px-2.5 py-2 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
                >
                  <option value="">General</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={taskTopicId}
                  onChange={(e) => setTaskTopicId(e.target.value)}
                  className="px-2.5 py-2 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
                >
                  <option value="">Optional Topic</option>
                  {topics
                    .filter((t) => !taskSubjectId || t.subjectId === taskSubjectId)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={taskDate}
                  onChange={(e) => setTaskDate(e.target.value)}
                  className="px-2.5 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white"
                />
                <input
                  type="time"
                  value={taskTime}
                  onChange={(e) => setTaskTime(e.target.value)}
                  className="px-2.5 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={10}
                  max={360}
                  value={taskDuration}
                  onChange={(e) => setTaskDuration(Number(e.target.value))}
                  className="px-2.5 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white"
                />
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                  className="px-2 py-2 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
                <select
                  value={taskType}
                  onChange={(e) =>
                    setTaskType(e.target.value as 'study' | 'revision' | 'exam' | 'assignment')
                  }
                  className="px-2 py-2 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
                >
                  <option value="study">Study</option>
                  <option value="revision">Revision</option>
                  <option value="assignment">Assignment</option>
                  <option value="exam">Exam Prep</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowTaskModal(false)}
                className="px-3.5 py-2 text-xs text-zinc-400"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!taskTitle.trim()) return;
                  await createStudyTask({
                    topicId: taskTopicId || null,
                    subjectId: taskSubjectId || null,
                    title: taskTitle.trim(),
                    scheduledDate: taskDate,
                    scheduledTime: taskTime,
                    estimatedDuration: taskDuration,
                    actualDuration: 0,
                    priority: taskPriority,
                    status: 'pending',
                    taskType,
                  });
                  setTaskTitle('');
                  setShowTaskModal(false);
                }}
                className="px-4 py-2 rounded-md bg-zinc-100 text-xs font-semibold text-zinc-950"
              >
                Save Task
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exam Creation Modal */}
      {showExamModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111114] border border-white/[0.1] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Add Examination Date</h3>
              <button type="button" onClick={() => setShowExamModal(false)} className="text-zinc-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <select
                value={examSubjectId}
                onChange={(e) => setExamSubjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="Examination title..."
                className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="px-2.5 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white"
                />
                <input
                  type="time"
                  value={examTime}
                  onChange={(e) => setExamTime(e.target.value)}
                  className="px-2.5 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white"
                />
                <input
                  type="number"
                  min={15}
                  value={examDuration}
                  onChange={(e) => setExamDuration(Number(e.target.value))}
                  className="px-2.5 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white"
                />
              </div>
              <input
                type="text"
                value={examVenue}
                onChange={(e) => setExamVenue(e.target.value)}
                placeholder="Venue (optional)"
                className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowExamModal(false)}
                className="px-3.5 py-2 text-xs text-zinc-400"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!examTitle.trim() || !examSubjectId) return;
                  await createExamEvent({
                    subjectId: examSubjectId,
                    title: examTitle.trim(),
                    date: examDate,
                    startTime: examTime,
                    durationMinutes: examDuration,
                    venue: examVenue,
                    notes: '',
                  });
                  setExamTitle('');
                  setShowExamModal(false);
                }}
                className="px-4 py-2 rounded-md bg-zinc-100 text-xs font-semibold text-zinc-950"
              >
                Save Exam
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
