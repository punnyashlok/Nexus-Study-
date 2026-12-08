import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import { useAcademic } from '@/src/context/AcademicContext';

type TimerMode = 'pomodoro' | 'custom' | 'stopwatch';

export const FocusSessionView: React.FC = () => {
  const {
    subjects,
    topics,
    studySessions,
    profile,
    todayMinutes,
    focusTopicId,
    recordStudySession,
  } = useAcademic();

  const initialTopic = topics.find((t) => t.id === focusTopicId) || topics[0] || null;
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    initialTopic?.subjectId || subjects[0]?.id || '',
  );
  const [selectedTopicId, setSelectedTopicId] = useState<string>(initialTopic?.id || '');
  const [mode, setMode] = useState<TimerMode>('pomodoro');
  const [customMinutes, setCustomMinutes] = useState(45);
  const [sessionGoal, setSessionGoal] = useState('');
  const [isBreak, setIsBreak] = useState(false);

  const workDurationSec =
    mode === 'pomodoro'
      ? (profile?.preferences.pomodoroFocusMin || 25) * 60
      : mode === 'custom'
      ? customMinutes * 60
      : 0;
  const breakDurationSec = (profile?.preferences.pomodoroBreakMin || 5) * 60;

  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [distractionNote, setDistractionNote] = useState('');
  const [distractions, setDistractions] = useState<
    Array<{ id: string; note: string; timestamp: string }>
  >([]);
  const [focusOverlay, setFocusOverlay] = useState(false);

  const [showReflection, setShowReflection] = useState(false);
  const [refStudied, setRefStudied] = useState('');
  const [refUnderstood, setRefUnderstood] = useState('');
  const [refUnclear, setRefUnclear] = useState('');
  const [refConfidence, setRefConfidence] = useState(3);

  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (focusTopicId) {
      const t = topics.find((item) => item.id === focusTopicId);
      if (t) {
        setSelectedSubjectId(t.subjectId);
        setSelectedTopicId(t.id);
      }
    }
  }, [focusTopicId, topics]);

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running]);

  useEffect(() => {
    if (
      running &&
      !isBreak &&
      mode !== 'stopwatch' &&
      workDurationSec > 0 &&
      elapsedSec >= workDurationSec
    ) {
      setRunning(false);
      setShowReflection(true);
    }
  }, [running, isBreak, mode, workDurationSec, elapsedSec]);

  const targetSec = isBreak ? breakDurationSec : workDurationSec;
  const displaySec =
    mode === 'stopwatch' && !isBreak
      ? elapsedSec
      : Math.max(0, targetSec - elapsedSec);

  const mm = String(Math.floor(displaySec / 60)).padStart(2, '0');
  const ss = String(displaySec % 60).padStart(2, '0');

  const filteredTopics = useMemo(() => {
    if (!selectedSubjectId) return topics;
    return topics.filter((t) => t.subjectId === selectedSubjectId);
  }, [topics, selectedSubjectId]);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const topicMap = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);

  const startOrResume = () => {
    if (!startedAt) setStartedAt(new Date().toISOString());
    setRunning(true);
  };

  const resetTimer = () => {
    setRunning(false);
    setElapsedSec(0);
    setStartedAt(null);
    setDistractions([]);
  };

  const handleFinishSession = () => {
    setRunning(false);
    setFocusOverlay(false);
    if (isBreak) {
      setIsBreak(false);
      resetTimer();
      return;
    }
    const topic = topicMap.get(selectedTopicId);
    setRefStudied(topic ? topic.title : sessionGoal);
    setRefConfidence(topic?.confidence || 3);
    setShowReflection(true);
  };

  const handleSaveReflection = async () => {
    const minutes = Math.max(1, Math.round(elapsedSec / 60));
    const endIso = new Date().toISOString();
    await recordStudySession({
      topicId: selectedTopicId || null,
      subjectId: selectedSubjectId || null,
      startTime: startedAt || endIso,
      endTime: endIso,
      duration: minutes,
      mode,
      goal: sessionGoal.trim() || 'Focused syllabus study',
      distractions,
      reflection: {
        studied: refStudied.trim() || 'Completed study block',
        understood: refUnderstood.trim() || 'Core concepts reviewed',
        unclear: refUnclear.trim() || 'None noted',
        confidence: refConfidence,
      },
    });
    setShowReflection(false);
    setRefStudied('');
    setRefUnderstood('');
    setRefUnclear('');
    resetTimer();
  };

  const logDistraction = () => {
    const note = distractionNote.trim() || 'Brief distraction';
    setDistractions((prev) => [
      ...prev,
      { id: `${Date.now()}`, note, timestamp: new Date().toISOString() },
    ]);
    setDistractionNote('');
  };

  const timerShell = (
    <div
      className={
        focusOverlay
          ? 'fixed inset-0 z-50 bg-[#070709] flex flex-col items-center justify-center p-8 space-y-10'
          : 'py-8 lg:py-12 flex flex-col items-center justify-center space-y-8'
      }
    >
      <div className="w-full flex items-center justify-between">
        <div className="text-[11px] uppercase tracking-wider font-mono text-zinc-400">
          {isBreak ? 'Break Interval' : `${mode} · Deep Focus`}
        </div>
        <button
          type="button"
          onClick={() => setFocusOverlay((o) => !o)}
          className="px-2.5 py-1.5 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-xs text-zinc-300 hover:text-white flex items-center gap-1.5 transition-colors"
        >
          {focusOverlay ? (
            <>
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Exit Focus Mode</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Focus Mode</span>
            </>
          )}
        </button>
      </div>

      {/* Mode Switcher */}
      {!running && elapsedSec === 0 && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="flex items-center gap-1 p-0.5 rounded-md bg-white/[0.03] border border-white/[0.06] text-xs">
            {(['pomodoro', 'custom', 'stopwatch'] as TimerMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setIsBreak(false);
                }}
                className={`px-3 py-1 rounded capitalize transition-colors ${
                  mode === m
                    ? 'bg-white/[0.1] text-white font-medium'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          {mode === 'custom' && (
            <div className="flex items-center gap-1.5 text-xs">
              <input
                type="number"
                min={5}
                max={180}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(Math.max(5, Number(e.target.value)))}
                className="w-16 px-2 py-1 rounded-md bg-white/[0.03] border border-white/[0.08] font-mono text-white focus:outline-none"
              />
              <span className="text-zinc-500">min</span>
            </div>
          )}
        </div>
      )}

      {/* Clock Display */}
      <div className="text-center space-y-2.5">
        <div className="text-6xl lg:text-8xl font-mono font-medium tracking-tight text-white tabular-nums">
          {mm}:{ss}
        </div>
        <div className="text-xs text-zinc-400">
          {topicMap.get(selectedTopicId)?.title || 'General Study'} ·{' '}
          {subjectMap.get(selectedSubjectId)?.name || 'All Subjects'}
        </div>
        {sessionGoal && (
          <div className="text-xs text-zinc-300">Goal: {sessionGoal}</div>
        )}
      </div>

      {/* Timer Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {!running ? (
          <button
            type="button"
            onClick={startOrResume}
            className="px-6 py-2.5 rounded-md bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950 flex items-center gap-2 transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{elapsedSec > 0 ? 'Resume' : 'Start Session'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setRunning(false)}
            className="px-6 py-2.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-xs font-semibold text-amber-200 flex items-center gap-2 transition-colors"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pause</span>
          </button>
        )}

        {elapsedSec > 0 && (
          <button
            type="button"
            onClick={handleFinishSession}
            className="px-5 py-2.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-xs font-semibold text-emerald-200 flex items-center gap-2 transition-colors"
          >
            <Square className="w-3.5 h-3.5" />
            <span>{isBreak ? 'End Break' : 'Complete & Reflect'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setElapsedSec(0);
            setIsBreak((b) => !b);
          }}
          className="px-3.5 py-2.5 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-xs text-zinc-300 hover:text-white transition-colors"
        >
          {isBreak ? 'Switch to Study' : 'Break Timer'}
        </button>

        <button
          type="button"
          onClick={resetTimer}
          className="p-2.5 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-zinc-400 hover:text-white transition-colors"
          title="Reset timer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Quick Distraction Logger */}
      <div className="w-full max-w-md pt-6 border-t border-white/[0.06] flex items-center gap-2">
        <input
          type="text"
          value={distractionNote}
          onChange={(e) => setDistractionNote(e.target.value)}
          placeholder="Log distraction (optional note)..."
          className="flex-1 px-3 py-1.5 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
        />
        <button
          type="button"
          onClick={logDistraction}
          className="px-3 py-1.5 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-xs text-zinc-300 flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
          <span>Log ({distractions.length})</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-6 lg:px-10 py-8 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-white/[0.06]">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-white">Focus Sessions</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Structured Pomodoro, custom, and stopwatch blocks with post-session reflection.
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wider text-zinc-500">Today Focused</div>
            <div className="text-xl font-mono font-medium text-white tabular-nums mt-0.5">
              {todayMinutes} min
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            {/* Session Target Selector Bar */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pb-4 border-b border-white/[0.06]">
              <select
                value={selectedSubjectId}
                onChange={(e) => {
                  setSelectedSubjectId(e.target.value);
                  setSelectedTopicId('');
                }}
                className="px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none focus:border-white/25"
              >
                <option value="" className="bg-[#111114]">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[#111114]">
                    {s.code} · {s.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedTopicId}
                onChange={(e) => setSelectedTopicId(e.target.value)}
                className="px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none focus:border-white/25"
              >
                <option value="" className="bg-[#111114]">Select Topic (optional)</option>
                {filteredTopics.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#111114]">
                    {t.title}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={sessionGoal}
                onChange={(e) => setSessionGoal(e.target.value)}
                placeholder="Session objective..."
                className="px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
              />
            </div>

            {timerShell}
          </div>

          {/* Session History */}
          <div className="lg:border-l lg:border-white/[0.06] lg:pl-7 flex flex-col space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] uppercase tracking-wider text-zinc-500">
                Session History
              </h2>
              <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
                {studySessions.length} logged
              </span>
            </div>

            <div className="divide-y divide-white/[0.05] overflow-y-auto max-h-[480px] pr-1">
              {studySessions.length === 0 ? (
                <div className="text-xs text-zinc-500 py-8 text-center">
                  Complete a focus session to record duration and reflections.
                </div>
              ) : (
                studySessions.map((sess) => {
                  const topic = sess.topicId ? topicMap.get(sess.topicId) : undefined;
                  const sub = sess.subjectId ? subjectMap.get(sess.subjectId) : undefined;
                  return (
                    <div key={sess.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-zinc-100 truncate">
                          {topic?.title || sess.goal || 'Study Block'}
                        </span>
                        <span className="font-mono text-zinc-300 shrink-0 tabular-nums">
                          {sess.duration}m
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-zinc-500">
                        {sub?.code || 'General'} · {sess.startTime.slice(0, 10)} · Conf{' '}
                        {sess.reflection.confidence}/5
                      </div>
                      {sess.reflection.understood && (
                        <div className="text-[11px] text-zinc-400">
                          Understood: {sess.reflection.understood}
                        </div>
                      )}
                      {sess.reflection.unclear && sess.reflection.unclear !== 'None noted' && (
                        <div className="text-[11px] text-amber-300/90">
                          Unclear: {sess.reflection.unclear}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* End-of-Session Reflection Modal */}
      {showReflection && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#111114] border border-white/[0.1] rounded-lg p-6 space-y-4 shadow-2xl">
            <div>
              <h3 className="text-sm font-semibold text-white">End-of-Session Reflection</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Logging {Math.max(1, Math.round(elapsedSec / 60))} minute(s) of focus. Your answers update study logs and topic confidence.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  1. What did you study?
                </label>
                <input
                  type="text"
                  value={refStudied}
                  onChange={(e) => setRefStudied(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-white/25"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  2. What did you understand?
                </label>
                <textarea
                  rows={2}
                  value={refUnderstood}
                  onChange={(e) => setRefUnderstood(e.target.value)}
                  placeholder="Key insight or solved problem..."
                  className="w-full p-2.5 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  3. What remains unclear?
                </label>
                <textarea
                  rows={2}
                  value={refUnclear}
                  onChange={(e) => setRefUnclear(e.target.value)}
                  placeholder="Doubts or derivations to revisit..."
                  className="w-full p-2.5 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  4. How confident do you feel? ({refConfidence}/5)
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setRefConfidence(c)}
                      className={`w-8 h-8 rounded-md font-mono text-xs border transition-colors ${
                        refConfidence >= c
                          ? 'bg-zinc-100 text-zinc-950 border-white font-semibold'
                          : 'bg-white/[0.03] border-white/[0.08] text-zinc-400'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowReflection(false);
                  resetTimer();
                }}
                className="px-3.5 py-2 text-xs text-zinc-400 hover:text-white"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={handleSaveReflection}
                className="px-4 py-2 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Session Log</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
