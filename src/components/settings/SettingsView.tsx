import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  Download,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { useAcademic } from '@/src/context/AcademicContext';
import type { AcademicLevel, UserPreferences } from '@/src/types/academic';

export const SettingsView: React.FC = () => {
  const {
    profile,
    topics,
    subjects,
    updatePreferences,
    updateProfileGoals,
    exportJsonBackup,
    importJsonBackup,
    loadDemoWorkspace,
    resetWorkspace,
  } = useAcademic();

  const [studentName, setStudentName] = useState(profile?.studentName || 'Scholar');
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel>(
    profile?.academicLevel || 'University',
  );
  const [dailyGoal, setDailyGoal] = useState(profile?.dailyGoalMinutes || 120);
  const [weeklyGoal, setWeeklyGoal] = useState(profile?.weeklyGoalMinutes || 840);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetText, setResetText] = useState('');

  const notifySaved = (msg: string) => {
    setErrorBanner(null);
    setSavedBanner(msg);
    window.setTimeout(() => setSavedBanner(null), 3000);
  };

  const handleDownloadJson = async () => {
    const json = await exportJsonBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-study-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notifySaved('Full JSON backup exported.');
  };

  const handleDownloadCsv = () => {
    const subMap = new Map(subjects.map((s) => [s.id, s]));
    const rows = [
      ['Subject Code', 'Subject Name', 'Topic', 'Status', 'Confidence', 'Est Minutes', 'Actual Minutes', 'Next Revision'],
      ...topics.map((t) => {
        const s = subMap.get(t.subjectId);
        return [
          s?.code || '',
          s?.name || '',
          t.title,
          t.status,
          String(t.confidence),
          String(t.estimatedMinutes),
          String(t.actualMinutes),
          t.nextRevisionAt ? t.nextRevisionAt.slice(0, 10) : '',
        ];
      }),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-study-syllabus-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifySaved('Syllabus CSV exported.');
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorBanner(null);
    try {
      const text = await file.text();
      await importJsonBackup(text);
      notifySaved('Workspace restored from backup.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Restore failed.');
    }
  };

  const requestBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') {
      setErrorBanner('Browser notifications are not supported in this environment.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      await updatePreferences({ browserNotifications: true });
      new Notification('NEXUS STUDY', {
        body: 'Local study & spaced repetition reminders are active.',
      });
      notifySaved('Browser notifications enabled.');
    } else {
      setErrorBanner('Browser notification permission was denied.');
    }
  };

  const prefs = profile?.preferences;

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto px-6 lg:px-10 py-8 space-y-6">
        <div className="pb-4 border-b border-white/[0.06]">
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Settings &amp; Data Management
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Local-first storage preferences, graph appearance, notification rules, and full backup/restore controls.
          </p>
        </div>

        {savedBanner && (
          <div className="px-3.5 py-2.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-300 flex items-center gap-2">
            <Check className="w-4 h-4" />
            <span>{savedBanner}</span>
          </div>
        )}
        {errorBanner && (
          <div className="px-3.5 py-2.5 rounded-md border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
            {errorBanner}
          </div>
        )}

        <div className="divide-y divide-white/[0.06]">
          {/* Profile & Study Goals */}
          <section className="py-6 space-y-4">
            <h2 className="text-xs uppercase tracking-wider text-zinc-400">
              Student Profile &amp; Study Goals
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Student Name</label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-white/25"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Academic Track</label>
                <select
                  value={academicLevel}
                  onChange={(e) => setAcademicLevel(e.target.value as AcademicLevel)}
                  className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none focus:border-white/25"
                >
                  <option value="University" className="bg-[#111114]">University</option>
                  <option value="Engineering" className="bg-[#111114]">Engineering</option>
                  <option value="High School" className="bg-[#111114]">High School</option>
                  <option value="Competitive Exam" className="bg-[#111114]">Competitive Exam</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Daily Goal (minutes)</label>
                <input
                  type="number"
                  min={15}
                  max={600}
                  value={dailyGoal}
                  onChange={(e) => setDailyGoal(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white focus:outline-none focus:border-white/25"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Weekly Goal (minutes)</label>
                <input
                  type="number"
                  min={60}
                  max={4200}
                  value={weeklyGoal}
                  onChange={(e) => setWeeklyGoal(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white focus:outline-none focus:border-white/25"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await updateProfileGoals(dailyGoal, weeklyGoal, studentName, academicLevel);
                notifySaved('Profile and study goals updated.');
              }}
              className="px-4 py-2 rounded-md bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950 transition-colors"
            >
              Save Profile &amp; Goals
            </button>
          </section>

          {/* Appearance & Graph Preferences */}
          {prefs && (
            <section className="py-6 space-y-4">
              <h2 className="text-xs uppercase tracking-wider text-zinc-400">
                Appearance, Graph &amp; Focus Preferences
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Workspace Surface</label>
                  <select
                    value={prefs.theme}
                    onChange={(e) =>
                      updatePreferences({ theme: e.target.value as UserPreferences['theme'] })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none focus:border-white/25"
                  >
                    <option value="obsidian" className="bg-[#111114]">Deep Obsidian (#09090B)</option>
                    <option value="midnight" className="bg-[#111114]">Carbon Dark (#070709)</option>
                    <option value="slate" className="bg-[#111114]">Graphite Slate (#101013)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Pomodoro Focus (min)</label>
                  <input
                    type="number"
                    min={10}
                    max={90}
                    value={prefs.pomodoroFocusMin}
                    onChange={(e) =>
                      updatePreferences({ pomodoroFocusMin: Math.max(10, Number(e.target.value)) })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white focus:outline-none focus:border-white/25"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Pomodoro Break (min)</label>
                  <input
                    type="number"
                    min={3}
                    max={30}
                    value={prefs.pomodoroBreakMin}
                    onChange={(e) =>
                      updatePreferences({ pomodoroBreakMin: Math.max(3, Number(e.target.value)) })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white focus:outline-none focus:border-white/25"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-2 text-xs text-zinc-300">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.graphShowLabels}
                    onChange={(e) => updatePreferences({ graphShowLabels: e.target.checked })}
                    className="accent-zinc-200"
                  />
                  <span>Show cluster labels in Knowledge Universe</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.graphAutoRotate}
                    onChange={(e) => updatePreferences({ graphAutoRotate: e.target.checked })}
                    className="accent-zinc-200"
                  />
                  <span>Auto-rotate 3D Knowledge Universe</span>
                </label>
              </div>
            </section>
          )}

          {/* Local Notification Preferences */}
          {prefs && (
            <section className="py-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs uppercase tracking-wider text-zinc-400">
                  Local Notifications &amp; Reminders
                </h2>
                <button
                  type="button"
                  onClick={requestBrowserNotifications}
                  className="px-3 py-1.5 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-xs text-zinc-200 flex items-center gap-1.5 transition-colors"
                >
                  <Bell className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Enable Browser Notifications</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-zinc-300">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.notificationsEnabled}
                    onChange={(e) => updatePreferences({ notificationsEnabled: e.target.checked })}
                    className="accent-zinc-200"
                  />
                  <span>In-app reminder centre enabled</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.remindRevisions}
                    onChange={(e) => updatePreferences({ remindRevisions: e.target.checked })}
                    className="accent-zinc-200"
                  />
                  <span>Upcoming &amp; overdue SM-2 revisions</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.remindPlannedTasks}
                    onChange={(e) => updatePreferences({ remindPlannedTasks: e.target.checked })}
                    className="accent-zinc-200"
                  />
                  <span>Planned &amp; missed study tasks</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.remindExams}
                    onChange={(e) => updatePreferences({ remindExams: e.target.checked })}
                    className="accent-zinc-200"
                  />
                  <span>Examination deadlines</span>
                </label>
              </div>
            </section>
          )}

          {/* Local-First Data Ownership */}
          <section className="py-6 space-y-4">
            <div>
              <h2 className="text-xs uppercase tracking-wider text-zinc-400">
                Data Ownership, Backup &amp; Restore
              </h2>
              <p className="text-xs text-zinc-500 mt-1">
                All syllabus nodes, notes, flashcards, and focus logs live privately in your browser IndexedDB. No external servers receive your academic data.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="px-3.5 py-2 rounded-md border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-zinc-400" />
                <span>Export JSON Backup</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="px-3.5 py-2 rounded-md border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>Export Syllabus CSV</span>
              </button>

              <label className="px-3.5 py-2 rounded-md border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5 text-zinc-400" />
                <span>Restore Backup</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleRestoreBackup}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={async () => {
                  await loadDemoWorkspace(studentName);
                  notifySaved('Demo workspace loaded.');
                }}
                className="px-3.5 py-2 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-xs font-medium text-zinc-300 flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
                <span>Load Demo Workspace</span>
              </button>

              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="px-3.5 py-2 rounded-md border border-rose-500/30 bg-rose-500/[0.06] hover:bg-rose-500/[0.12] text-xs font-medium text-rose-300 flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset All Data</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#111114] border border-white/[0.1] rounded-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-rose-400">
              <AlertTriangle className="w-4 h-4" />
              <h3 className="text-sm font-semibold text-white">Confirm Workspace Reset</h3>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              This permanently clears all local IndexedDB records and returns to onboarding. Type <span className="font-mono text-white">RESET</span> to confirm.
            </p>
            <input
              type="text"
              value={resetText}
              onChange={(e) => setResetText(e.target.value)}
              placeholder="Type RESET"
              className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowResetConfirm(false);
                  setResetText('');
                }}
                className="px-3.5 py-2 text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetText !== 'RESET'}
                onClick={async () => {
                  await resetWorkspace();
                  setShowResetConfirm(false);
                  setResetText('');
                }}
                className="px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-xs font-semibold text-white"
              >
                Erase &amp; Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
