import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookMarked,
  CalendarDays,
  Clock,
  Flame,
  FolderKanban,
  Menu,
  Orbit,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  User,
  X,
} from 'lucide-react';
import { useAcademic } from '@/src/context/AcademicContext';
import type { NavSection } from '@/src/types/academic';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'universe', label: 'Knowledge Universe', icon: Orbit },
  { id: 'syllabus', label: 'My Syllabus', icon: FolderKanban },
  { id: 'planner', label: 'Study Planner', icon: CalendarDays },
  { id: 'revision', label: 'Revision Centre', icon: RefreshCw },
  { id: 'focus', label: 'Focus Sessions', icon: Clock },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'library', label: 'Learning Library', icon: BookMarked },
  { id: 'achievements', label: 'Achievements', icon: Award },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    profile,
    activeSection,
    setActiveSection,
    topics,
    subjects,
    notes,
    notifications,
    currentStreak,
    todayMinutes,
    setSelectedTopicId,
    setSelectedSubjectId,
    loadDemoWorkspace,
  } = useAcademic();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { topics: [], subjects: [], notes: [] };
    return {
      subjects: subjects
        .filter((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q))
        .slice(0, 4),
      topics: topics
        .filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q),
        )
        .slice(0, 6),
      notes: notes
        .filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q),
        )
        .slice(0, 4),
    };
  }, [searchQuery, subjects, topics, notes]);

  const dailyGoal = profile?.dailyGoalMinutes || 120;
  const dailyPct = Math.min(100, Math.round((todayMinutes / dailyGoal) * 100));

  const themeBg =
    profile?.preferences.theme === 'midnight'
      ? 'bg-[#070709]'
      : profile?.preferences.theme === 'slate'
      ? 'bg-[#101013]'
      : 'bg-[#09090B]';

  return (
    <div className={`h-screen w-screen overflow-hidden flex ${themeBg} text-zinc-100`}>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-56 shrink-0 flex-col border-r border-white/[0.06] bg-[#0B0B0D]">
        <div className="h-12 px-4 flex items-center gap-2.5 border-b border-white/[0.06]">
          <Orbit className="w-4 h-4 text-zinc-200" />
          <span className="font-display text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">
            NEXUS STUDY
          </span>
        </div>

        <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white/[0.08] text-white font-medium'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.03]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-zinc-500'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-4 py-3 border-t border-white/[0.06] text-[11px] text-zinc-500 space-y-1">
          <div className="flex items-center justify-between">
            <span>Local graph</span>
            <span className="font-mono text-zinc-400">{topics.length} nodes</span>
          </div>
          {profile?.isDemoWorkspace && (
            <div className="text-amber-300/80">Demo workspace</div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-60 bg-[#0B0B0D] border-r border-white/[0.08] flex flex-col">
            <div className="h-12 px-4 flex items-center justify-between border-b border-white/[0.06]">
              <span className="font-display text-xs font-semibold text-white">NEXUS STUDY</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-zinc-400 hover:text-white"
                aria-label="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-2.5 space-y-0.5 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] transition-colors whitespace-nowrap ${
                      active ? 'bg-white/[0.08] text-white font-medium' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Minimal Top Bar */}
        <header className="h-12 shrink-0 px-4 lg:px-6 border-b border-white/[0.06] bg-[#0B0B0D] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.05]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div ref={searchRef} className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search concepts, subjects, notes..."
                className="w-full pl-8 pr-3 py-1 rounded-md bg-white/[0.03] border border-white/[0.06] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.2]"
              />
              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 rounded-lg border border-white/[0.08] bg-[#121215] shadow-2xl z-40 max-h-80 overflow-y-auto divide-y divide-white/[0.06]">
                  {searchResults.subjects.length === 0 &&
                  searchResults.topics.length === 0 &&
                  searchResults.notes.length === 0 ? (
                    <div className="p-4 text-xs text-zinc-500 text-center">
                      No matching items found.
                    </div>
                  ) : (
                    <>
                      {searchResults.subjects.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            setSelectedSubjectId(sub.id);
                            setActiveSection('universe');
                            setSearchOpen(false);
                          }}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-white/[0.04] flex items-center justify-between gap-2"
                        >
                          <span className="text-xs font-medium text-white truncate">
                            {sub.code} · {sub.name}
                          </span>
                          <span className="text-[11px] font-mono text-zinc-500">Subject</span>
                        </button>
                      ))}
                      {searchResults.topics.map((top) => {
                        const sub = subjectMap.get(top.subjectId);
                        return (
                          <button
                            key={top.id}
                            type="button"
                            onClick={() => {
                              setSelectedTopicId(top.id);
                              setActiveSection('universe');
                              setSearchOpen(false);
                            }}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-white/[0.04] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-zinc-100 truncate">
                                {top.title}
                              </div>
                              <div className="text-[11px] text-zinc-500 truncate">
                                {sub?.name || 'Subject'}
                              </div>
                            </div>
                            <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                              Topic
                            </span>
                          </button>
                        );
                      })}
                      {searchResults.notes.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setActiveSection('library');
                            setSearchOpen(false);
                          }}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-white/[0.04] flex items-center justify-between gap-2"
                        >
                          <span className="text-xs text-zinc-200 truncate">{n.title}</span>
                          <span className="text-[11px] font-mono text-zinc-500">Note</span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('achievements')}
              className="hidden sm:flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white whitespace-nowrap"
              title="Current study streak"
            >
              <Flame className="w-3.5 h-3.5 text-amber-400/90" />
              <span className="font-mono tabular-nums text-zinc-200">{currentStreak}d</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('focus')}
              className="hidden md:flex items-center gap-2 text-xs text-zinc-400 hover:text-white whitespace-nowrap"
              title="Today's focused study progress"
            >
              <span className="font-mono tabular-nums text-zinc-200">
                {todayMinutes}/{dailyGoal}m
              </span>
              <span className="w-12 h-1 rounded-full bg-white/[0.08] overflow-hidden">
                <span
                  className="block h-full bg-zinc-200 transition-all"
                  style={{ width: `${dailyPct}%` }}
                />
              </span>
            </button>

            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.05] transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-3.5 h-3.5" />
                {notifications.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-3.5 px-1 rounded-full bg-zinc-100 text-zinc-950 text-[9px] font-mono font-semibold flex items-center justify-center">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 rounded-lg border border-white/[0.08] bg-[#121215] shadow-2xl z-40 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-white/[0.06] flex items-center justify-between">
                    <span className="text-xs font-medium text-white">Reminders</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        setActiveSection('settings');
                      }}
                      className="text-[11px] text-zinc-400 hover:text-white"
                    >
                      Settings
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-white/[0.05]">
                    {notifications.length === 0 ? (
                      <div className="p-5 text-xs text-zinc-500 text-center">
                        All scheduled revisions and tasks are up to date.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (n.actionSection) setActiveSection(n.actionSection);
                            if (n.topicId) setSelectedTopicId(n.topicId);
                            setNotifOpen(false);
                          }}
                          className="w-full px-4 py-2.5 text-left hover:bg-white/[0.04] transition-colors"
                        >
                          <div className="text-xs font-medium text-zinc-100">{n.title}</div>
                          <div className="text-[11px] text-zinc-400 mt-0.5">{n.message}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-white/[0.05] text-xs text-zinc-300 hover:text-white whitespace-nowrap"
              >
                <User className="w-3.5 h-3.5 text-zinc-400" />
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {profile?.studentName || 'Scholar'}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-white/[0.08] bg-[#121215] shadow-2xl z-40 p-2 space-y-1">
                  <div className="px-2.5 py-2 border-b border-white/[0.06]">
                    <div className="text-xs font-medium text-white">
                      {profile?.studentName}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {profile?.academicLevel} · {profile?.xp || 0} XP
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSection('settings');
                      setProfileOpen(false);
                    }}
                    className="w-full px-2.5 py-1.5 rounded text-left text-xs text-zinc-300 hover:bg-white/[0.05]"
                  >
                    Settings &amp; Export
                  </button>
                  {!profile?.isDemoWorkspace && (
                    <button
                      type="button"
                      onClick={async () => {
                        setProfileOpen(false);
                        await loadDemoWorkspace(profile?.studentName || 'Demo Scholar');
                      }}
                      className="w-full px-2.5 py-1.5 rounded text-left text-xs text-zinc-300 hover:bg-white/[0.05]"
                    >
                      Load Demo Workspace
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-hidden relative">{children}</main>
      </div>
    </div>
  );
};
