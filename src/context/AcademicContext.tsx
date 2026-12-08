import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createStableId,
  db,
  exportFullBackup,
  resetAllDatabaseData,
  restoreFromBackup,
  validateBackupPayload,
} from '@/src/db/database';
import {
  buildDemoWorkspaceBundle,
  createEmptyProfile,
  DEFAULT_ACHIEVEMENTS_CATALOG,
} from '@/src/db/seedData';
import {
  buildLocalNotifications,
  calculateFlashcardSM2,
  calculateNextSM2Schedule,
  calculateStudyStreaks,
  isTopicMastered,
} from '@/src/lib/academicEngine';
import type { ParsedSubjectDraft } from '@/src/lib/syllabusParser';
import type {
  AcademicLevel,
  AcademicYear,
  Achievement,
  AppNotification,
  Chapter,
  ExamEvent,
  Flashcard,
  NavSection,
  Note,
  RelationshipType,
  Revision,
  RevisionResponse,
  Semester,
  StudySession,
  StudySessionReflection,
  StudyTask,
  Subject,
  Topic,
  TopicDependency,
  TopicStatus,
  Unit,
  UserPreferences,
  WorkspaceProfile,
} from '@/src/types/academic';

interface AcademicContextValue {
  loading: boolean;
  error: string | null;
  profile: WorkspaceProfile | null;
  academicYears: AcademicYear[];
  semesters: Semester[];
  subjects: Subject[];
  units: Unit[];
  chapters: Chapter[];
  topics: Topic[];
  dependencies: TopicDependency[];
  studySessions: StudySession[];
  revisions: Revision[];
  studyTasks: StudyTask[];
  exams: ExamEvent[];
  notes: Note[];
  flashcards: Flashcard[];
  achievements: Achievement[];
  notifications: AppNotification[];

  // Navigation & focus shortcuts
  activeSection: NavSection;
  setActiveSection: (s: NavSection) => void;
  selectedTopicId: string | null;
  setSelectedTopicId: (id: string | null) => void;
  selectedSubjectId: string | null;
  setSelectedSubjectId: (id: string | null) => void;
  focusTopicId: string | null;
  startFocusForTopic: (topicId: string) => void;
  startRevisionForTopic: (topicId: string) => void;
  revisionFocusTopicId: string | null;
  recentlyCompletedTopicId: string | null;

  // Derived metrics
  currentStreak: number;
  longestStreak: number;
  todayMinutes: number;

  // Actions
  reloadAll: () => Promise<void>;
  loadDemoWorkspace: (studentName?: string) => Promise<void>;
  completeOnboardingCustom: (payload: {
    studentName: string;
    academicLevel: AcademicLevel;
    yearName: string;
    semesterName: string;
    dailyGoalMinutes: number;
    subjects: Array<{ name: string; code: string; color: string; importance: number }>;
    importedDraft?: ParsedSubjectDraft | null;
  }) => Promise<void>;
  updatePreferences: (partial: Partial<UserPreferences>) => Promise<void>;
  updateProfileGoals: (dailyMinutes: number, weeklyMinutes: number, studentName: string, academicLevel: AcademicLevel) => Promise<void>;

  // Syllabus CRUD
  createAcademicYear: (name: string, startDate: string, endDate: string) => Promise<string>;
  createSemester: (academicYearId: string, name: string) => Promise<string>;
  createSubject: (data: Omit<Subject, 'id'>) => Promise<string>;
  updateSubject: (id: string, patch: Partial<Subject>) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;
  createUnit: (subjectId: string, name: string) => Promise<string>;
  updateUnit: (id: string, name: string) => Promise<void>;
  deleteUnit: (id: string) => Promise<void>;
  createChapter: (unitId: string, subjectId: string, name: string) => Promise<string>;
  updateChapter: (id: string, name: string) => Promise<void>;
  deleteChapter: (id: string) => Promise<void>;
  createTopic: (data: {
    subjectId: string;
    unitId: string;
    chapterId: string;
    title: string;
    description?: string;
    estimatedMinutes?: number;
    importance?: number;
    examWeightage?: number;
  }) => Promise<string>;
  updateTopic: (id: string, patch: Partial<Topic>) => Promise<void>;
  deleteTopic: (id: string) => Promise<void>;
  reorderTopics: (orderedIds: string[]) => Promise<void>;
  importParsedSyllabus: (semesterId: string, draft: ParsedSubjectDraft, color: string) => Promise<string>;

  // Dependencies
  addDependency: (sourceTopicId: string, targetTopicId: string, relationshipType: RelationshipType) => Promise<void>;
  removeDependency: (id: string) => Promise<void>;

  // Revision & Flashcards
  recordTopicRevision: (topicId: string, response: RevisionResponse, updatedConfidence?: number) => Promise<void>;
  createFlashcard: (topicId: string, question: string, answer: string) => Promise<void>;
  reviewFlashcard: (cardId: string, response: RevisionResponse) => Promise<void>;
  deleteFlashcard: (cardId: string) => Promise<void>;

  // Focus Sessions
  recordStudySession: (session: {
    topicId: string | null;
    subjectId: string | null;
    startTime: string;
    endTime: string;
    duration: number;
    mode: 'pomodoro' | 'custom' | 'stopwatch';
    goal: string;
    distractions: Array<{ id: string; note: string; timestamp: string }>;
    reflection: StudySessionReflection;
  }) => Promise<void>;

  // Planner Tasks & Exams
  createStudyTask: (task: Omit<StudyTask, 'id'>) => Promise<string>;
  updateStudyTask: (id: string, patch: Partial<StudyTask>) => Promise<void>;
  deleteStudyTask: (id: string) => Promise<void>;
  createExamEvent: (exam: Omit<ExamEvent, 'id'>) => Promise<string>;
  deleteExamEvent: (id: string) => Promise<void>;

  // Learning Library
  createNote: (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateNote: (id: string, patch: Partial<Note>) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;

  // Data Management
  exportJsonBackup: () => Promise<string>;
  importJsonBackup: (jsonText: string) => Promise<void>;
  resetWorkspace: () => Promise<void>;
}

const AcademicContext = createContext<AcademicContextValue | null>(null);

export const AcademicProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [profile, setProfile] = useState<WorkspaceProfile | null>(null);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [dependencies, setDependencies] = useState<TopicDependency[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [studyTasks, setStudyTasks] = useState<StudyTask[]>([]);
  const [exams, setExams] = useState<ExamEvent[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);

  const [activeSection, setActiveSection] = useState<NavSection>('universe');
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [focusTopicId, setFocusTopicId] = useState<string | null>(null);
  const [revisionFocusTopicId, setRevisionFocusTopicId] = useState<string | null>(null);
  const [recentlyCompletedTopicId, setRecentlyCompletedTopicId] = useState<string | null>(null);

  const evaluateAchievements = useCallback(async () => {
    const [
      currentProfile,
      allTopics,
      allSubjects,
      allSessions,
      allRevisions,
      allAchievements,
    ] = await Promise.all([
      db.profiles.get('primary'),
      db.topics.toArray(),
      db.subjects.toArray(),
      db.studySessions.toArray(),
      db.revisions.toArray(),
      db.achievements.toArray(),
    ]);

    if (!currentProfile) return;

    const catalog =
      allAchievements.length > 0 ? allAchievements : DEFAULT_ACHIEVEMENTS_CATALOG;

    const completedTopicsCount = allTopics.filter((t) => t.status === 'completed').length;
    const masteredCount = allTopics.filter((t) => isTopicMastered(t)).length;
    const totalMinutes = allSessions.reduce((acc, s) => acc + s.duration, 0);
    const { longestStreak } = calculateStudyStreaks(allSessions, allRevisions);

    const hasSubjectSpecialist = allSubjects.some((sub) => {
      const subTopics = allTopics.filter((t) => t.subjectId === sub.id);
      if (subTopics.length < 3) return false;
      const done = subTopics.filter((t) => t.status === 'completed').length;
      return done / subTopics.length >= 0.75;
    });

    const unlockConditions: Record<string, boolean> = {
      ach_first_topic: completedTopicsCount >= 1 && (totalMinutes > 0 || allRevisions.length > 0),
      ach_five_topics: completedTopicsCount >= 5,
      ach_ten_topics: completedTopicsCount >= 10,
      ach_first_mastery: masteredCount >= 1,
      ach_subject_mastery: hasSubjectSpecialist,
      ach_revision_five: allRevisions.length >= 5,
      ach_focus_two_hours: totalMinutes >= 120,
      ach_focus_ten_hours: totalMinutes >= 600,
      ach_streak_three: longestStreak >= 3,
      ach_streak_seven: longestStreak >= 7,
    };

    const nowIso = new Date().toISOString();
    let xpDelta = 0;
    const updated: Achievement[] = catalog.map((ach) => {
      if (!ach.earnedAt && unlockConditions[ach.id]) {
        xpDelta += ach.xp;
        return { ...ach, earnedAt: nowIso };
      }
      return ach;
    });

    await db.achievements.bulkPut(updated);
    if (xpDelta > 0) {
      await db.profiles.update('primary', { xp: (currentProfile.xp || 0) + xpDelta });
    }
    setAchievements(updated);
    const refreshedProfile = await db.profiles.get('primary');
    if (refreshedProfile) setProfile(refreshedProfile);
  }, []);

  const reloadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Auto-mark overdue pending tasks as missed
      const todayStr = new Date().toISOString().slice(0, 10);
      const rawTasks = await db.studyTasks.toArray();
      const overduePending = rawTasks.filter(
        (t) => t.status === 'pending' && t.scheduledDate < todayStr,
      );
      if (overduePending.length > 0) {
        await Promise.all(
          overduePending.map((t) => db.studyTasks.update(t.id, { status: 'missed' })),
        );
      }

      const [
        prof,
        ays,
        sems,
        subs,
        uns,
        chs,
        tops,
        deps,
        sess,
        revs,
        tasks,
        exs,
        nts,
        fcs,
        achs,
      ] = await Promise.all([
        db.profiles.get('primary'),
        db.academicYears.toArray(),
        db.semesters.toArray(),
        db.subjects.toArray(),
        db.units.toArray(),
        db.chapters.toArray(),
        db.topics.toArray(),
        db.dependencies.toArray(),
        db.studySessions.toArray(),
        db.revisions.toArray(),
        db.studyTasks.toArray(),
        db.exams.toArray(),
        db.notes.toArray(),
        db.flashcards.toArray(),
        db.achievements.toArray(),
      ]);

      if (!prof) {
        const emptyProf = createEmptyProfile({ onboardingCompleted: false });
        await db.profiles.put(emptyProf);
        await db.achievements.bulkPut(DEFAULT_ACHIEVEMENTS_CATALOG);
        setProfile(emptyProf);
        setAchievements(DEFAULT_ACHIEVEMENTS_CATALOG);
      } else {
        setProfile(prof);
        setAchievements(achs.length > 0 ? achs : DEFAULT_ACHIEVEMENTS_CATALOG);
      }

      setAcademicYears(ays);
      setSemesters(sems);
      setSubjects(subs);
      setUnits(uns.sort((a, b) => a.position - b.position));
      setChapters(chs.sort((a, b) => a.position - b.position));
      setTopics(tops.sort((a, b) => a.position - b.position));
      setDependencies(deps);
      setStudySessions(sess.sort((a, b) => b.startTime.localeCompare(a.startTime)));
      setRevisions(revs.sort((a, b) => b.revisionDate.localeCompare(a.revisionDate)));
      setStudyTasks(tasks);
      setExams(exs.sort((a, b) => a.date.localeCompare(b.date)));
      setNotes(nts.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      setFlashcards(fcs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load local workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll]);

  const loadDemoWorkspace = useCallback(
    async (studentName = 'Demo Scholar') => {
      const bundle = buildDemoWorkspaceBundle(studentName);
      await db.transaction(
        'rw',
        [
          db.profiles,
          db.academicYears,
          db.semesters,
          db.subjects,
          db.units,
          db.chapters,
          db.topics,
          db.dependencies,
          db.studySessions,
          db.revisions,
          db.studyTasks,
          db.exams,
          db.notes,
          db.flashcards,
          db.achievements,
        ],
        async () => {
          await Promise.all([
            db.profiles.clear(),
            db.academicYears.clear(),
            db.semesters.clear(),
            db.subjects.clear(),
            db.units.clear(),
            db.chapters.clear(),
            db.topics.clear(),
            db.dependencies.clear(),
            db.studySessions.clear(),
            db.revisions.clear(),
            db.studyTasks.clear(),
            db.exams.clear(),
            db.notes.clear(),
            db.flashcards.clear(),
            db.achievements.clear(),
          ]);
          await Promise.all([
            db.profiles.put(bundle.profile),
            db.academicYears.bulkPut(bundle.academicYears),
            db.semesters.bulkPut(bundle.semesters),
            db.subjects.bulkPut(bundle.subjects),
            db.units.bulkPut(bundle.units),
            db.chapters.bulkPut(bundle.chapters),
            db.topics.bulkPut(bundle.topics),
            db.dependencies.bulkPut(bundle.dependencies),
            db.studySessions.bulkPut(bundle.studySessions),
            db.revisions.bulkPut(bundle.revisions),
            db.studyTasks.bulkPut(bundle.studyTasks),
            db.exams.bulkPut(bundle.exams),
            db.notes.bulkPut(bundle.notes),
            db.flashcards.bulkPut(bundle.flashcards),
            db.achievements.bulkPut(bundle.achievements),
          ]);
        },
      );
      await reloadAll();
    },
    [reloadAll],
  );

  const importParsedSyllabus = useCallback(
    async (semesterId: string, draft: ParsedSubjectDraft, color = '#3B82F6'): Promise<string> => {
      const subjectId = createStableId('sub');
      await db.subjects.put({
        id: subjectId,
        semesterId,
        name: draft.subjectName,
        code: draft.subjectCode || 'SUB',
        color,
        description: `Imported syllabus (${draft.units.length} units).`,
        importance: 4,
      });

      const newUnits: Unit[] = [];
      const newChapters: Chapter[] = [];
      const newTopics: Topic[] = [];

      draft.units.forEach((u, uIdx) => {
        const unitId = createStableId('unit');
        newUnits.push({
          id: unitId,
          subjectId,
          name: u.name,
          position: uIdx + 1,
        });

        u.chapters.forEach((c, cIdx) => {
          const chapterId = createStableId('ch');
          newChapters.push({
            id: chapterId,
            unitId,
            subjectId,
            name: c.name,
            position: cIdx + 1,
          });

          c.topics.forEach((t, tIdx) => {
            newTopics.push({
              id: createStableId('top'),
              subjectId,
              unitId,
              chapterId,
              title: t.title,
              description: '',
              status: 'not_started',
              confidence: 1,
              estimatedMinutes: t.estimatedMinutes || 45,
              actualMinutes: 0,
              importance: 3,
              examWeightage: 5,
              completedAt: null,
              lastStudiedAt: null,
              lastRevisionAt: null,
              nextRevisionAt: null,
              successfulRecalls: 0,
              easeFactor: 2.5,
              intervalDays: 1,
              notes: '',
              position: tIdx + 1,
            });
          });
        });
      });

      // Sequential prerequisite links within chapters when reasonable (optional structural baseline? No: keep dependencies authentic—only link within same chapter as 'Part of' or leave clean for student!)
      await Promise.all([
        db.units.bulkPut(newUnits),
        db.chapters.bulkPut(newChapters),
        db.topics.bulkPut(newTopics),
      ]);

      await reloadAll();
      return subjectId;
    },
    [reloadAll],
  );

  const completeOnboardingCustom = useCallback(
    async (payload: {
      studentName: string;
      academicLevel: AcademicLevel;
      yearName: string;
      semesterName: string;
      dailyGoalMinutes: number;
      subjects: Array<{ name: string; code: string; color: string; importance: number }>;
      importedDraft?: ParsedSubjectDraft | null;
    }) => {
      const ayId = createStableId('ay');
      const semId = createStableId('sem');
      const nowYear = new Date().getFullYear();

      await resetAllDatabaseData();

      const newProfile = createEmptyProfile({
        studentName: payload.studentName.trim() || 'Scholar',
        academicLevel: payload.academicLevel,
        onboardingCompleted: true,
        isDemoWorkspace: false,
        dailyGoalMinutes: payload.dailyGoalMinutes,
        weeklyGoalMinutes: payload.dailyGoalMinutes * 7,
      });

      await db.profiles.put(newProfile);
      await db.achievements.bulkPut(DEFAULT_ACHIEVEMENTS_CATALOG);
      await db.academicYears.put({
        id: ayId,
        name: payload.yearName.trim() || `${nowYear}–${nowYear + 1} Academic Year`,
        startDate: `${nowYear}-09-01`,
        endDate: `${nowYear + 1}-05-30`,
      });
      await db.semesters.put({
        id: semId,
        academicYearId: ayId,
        name: payload.semesterName.trim() || 'Semester 1',
      });

      for (const s of payload.subjects) {
        if (!s.name.trim()) continue;
        const subId = createStableId('sub');
        const unitId = createStableId('unit');
        const chId = createStableId('ch');
        await db.subjects.put({
          id: subId,
          semesterId: semId,
          name: s.name.trim(),
          code: s.code.trim() || 'CRS',
          color: s.color,
          description: '',
          importance: s.importance,
        });
        await db.units.put({ id: unitId, subjectId: subId, name: 'Unit 1 · Core Concepts', position: 1 });
        await db.chapters.put({ id: chId, unitId, subjectId: subId, name: 'Chapter 1 · Foundations', position: 1 });
      }

      if (payload.importedDraft && payload.importedDraft.units.length > 0) {
        await importParsedSyllabus(semId, payload.importedDraft, '#3B82F6');
      } else {
        await reloadAll();
      }
    },
    [importParsedSyllabus, reloadAll],
  );

  const updatePreferences = useCallback(async (partial: Partial<UserPreferences>) => {
    const prof = await db.profiles.get('primary');
    if (!prof) return;
    const next: WorkspaceProfile = {
      ...prof,
      preferences: { ...prof.preferences, ...partial },
    };
    await db.profiles.put(next);
    try {
      localStorage.setItem('nexus_ui_prefs', JSON.stringify(next.preferences));
    } catch {
      // ignore storage errors
    }
    setProfile(next);
  }, []);

  const updateProfileGoals = useCallback(
    async (dailyMinutes: number, weeklyMinutes: number, studentName: string, academicLevel: AcademicLevel) => {
      const prof = await db.profiles.get('primary');
      if (!prof) return;
      const next: WorkspaceProfile = {
        ...prof,
        dailyGoalMinutes: dailyMinutes,
        weeklyGoalMinutes: weeklyMinutes,
        studentName: studentName.trim() || prof.studentName,
        academicLevel,
      };
      await db.profiles.put(next);
      setProfile(next);
    },
    [],
  );

  const createAcademicYear = useCallback(async (name: string, startDate: string, endDate: string) => {
    const id = createStableId('ay');
    await db.academicYears.put({ id, name, startDate, endDate });
    setAcademicYears(await db.academicYears.toArray());
    return id;
  }, []);

  const createSemester = useCallback(async (academicYearId: string, name: string) => {
    const id = createStableId('sem');
    await db.semesters.put({ id, academicYearId, name });
    setSemesters(await db.semesters.toArray());
    return id;
  }, []);

  const createSubject = useCallback(async (data: Omit<Subject, 'id'>) => {
    const id = createStableId('sub');
    await db.subjects.put({ id, ...data });
    setSubjects(await db.subjects.toArray());
    return id;
  }, []);

  const updateSubject = useCallback(async (id: string, patch: Partial<Subject>) => {
    await db.subjects.update(id, patch);
    setSubjects(await db.subjects.toArray());
  }, []);

  const deleteSubject = useCallback(async (id: string) => {
    const subTopics = await db.topics.where('subjectId').equals(id).toArray();
    const topicIds = new Set(subTopics.map((t) => t.id));
    const allDeps = await db.dependencies.toArray();
    const depIds = allDeps
      .filter((d) => topicIds.has(d.sourceTopicId) || topicIds.has(d.targetTopicId))
      .map((d) => d.id);

    await db.transaction(
      'rw',
      [db.subjects, db.units, db.chapters, db.topics, db.dependencies, db.exams],
      async () => {
        await db.subjects.delete(id);
        await db.units.where('subjectId').equals(id).delete();
        await db.chapters.where('subjectId').equals(id).delete();
        await db.topics.where('subjectId').equals(id).delete();
        await db.exams.where('subjectId').equals(id).delete();
        if (depIds.length > 0) await db.dependencies.bulkDelete(depIds);
      },
    );
    await reloadAll();
  }, [reloadAll]);

  const createUnit = useCallback(async (subjectId: string, name: string) => {
    const existing = await db.units.where('subjectId').equals(subjectId).toArray();
    const id = createStableId('unit');
    await db.units.put({ id, subjectId, name, position: existing.length + 1 });
    setUnits((await db.units.toArray()).sort((a, b) => a.position - b.position));
    return id;
  }, []);

  const updateUnit = useCallback(async (id: string, name: string) => {
    await db.units.update(id, { name });
    setUnits((await db.units.toArray()).sort((a, b) => a.position - b.position));
  }, []);

  const deleteUnit = useCallback(async (id: string) => {
    const unitTopics = await db.topics.where('unitId').equals(id).toArray();
    const topicIds = new Set(unitTopics.map((t) => t.id));
    const allDeps = await db.dependencies.toArray();
    const depIds = allDeps
      .filter((d) => topicIds.has(d.sourceTopicId) || topicIds.has(d.targetTopicId))
      .map((d) => d.id);
    await db.transaction('rw', [db.units, db.chapters, db.topics, db.dependencies], async () => {
      await db.units.delete(id);
      await db.chapters.where('unitId').equals(id).delete();
      await db.topics.where('unitId').equals(id).delete();
      if (depIds.length > 0) await db.dependencies.bulkDelete(depIds);
    });
    await reloadAll();
  }, [reloadAll]);

  const createChapter = useCallback(async (unitId: string, subjectId: string, name: string) => {
    const existing = await db.chapters.where('unitId').equals(unitId).toArray();
    const id = createStableId('ch');
    await db.chapters.put({ id, unitId, subjectId, name, position: existing.length + 1 });
    setChapters((await db.chapters.toArray()).sort((a, b) => a.position - b.position));
    return id;
  }, []);

  const updateChapter = useCallback(async (id: string, name: string) => {
    await db.chapters.update(id, { name });
    setChapters((await db.chapters.toArray()).sort((a, b) => a.position - b.position));
  }, []);

  const deleteChapter = useCallback(async (id: string) => {
    const chTopics = await db.topics.where('chapterId').equals(id).toArray();
    const topicIds = new Set(chTopics.map((t) => t.id));
    const allDeps = await db.dependencies.toArray();
    const depIds = allDeps
      .filter((d) => topicIds.has(d.sourceTopicId) || topicIds.has(d.targetTopicId))
      .map((d) => d.id);
    await db.transaction('rw', [db.chapters, db.topics, db.dependencies], async () => {
      await db.chapters.delete(id);
      await db.topics.where('chapterId').equals(id).delete();
      if (depIds.length > 0) await db.dependencies.bulkDelete(depIds);
    });
    await reloadAll();
  }, [reloadAll]);

  const createTopic = useCallback(
    async (data: {
      subjectId: string;
      unitId: string;
      chapterId: string;
      title: string;
      description?: string;
      estimatedMinutes?: number;
      importance?: number;
      examWeightage?: number;
    }) => {
      const existing = await db.topics.where('chapterId').equals(data.chapterId).toArray();
      const id = createStableId('top');
      await db.topics.put({
        id,
        subjectId: data.subjectId,
        unitId: data.unitId,
        chapterId: data.chapterId,
        title: data.title,
        description: data.description || '',
        status: 'not_started',
        confidence: 1,
        estimatedMinutes: data.estimatedMinutes || 45,
        actualMinutes: 0,
        importance: data.importance || 3,
        examWeightage: data.examWeightage || 5,
        completedAt: null,
        lastStudiedAt: null,
        lastRevisionAt: null,
        nextRevisionAt: null,
        successfulRecalls: 0,
        easeFactor: 2.5,
        intervalDays: 1,
        notes: '',
        position: existing.length + 1,
      });
      setTopics((await db.topics.toArray()).sort((a, b) => a.position - b.position));
      return id;
    },
    [],
  );

  const updateTopic = useCallback(
    async (id: string, patch: Partial<Topic>) => {
      const prev = await db.topics.get(id);
      if (!prev) return;

      const nextPatch: Partial<Topic> = { ...patch };
      if (patch.status === 'completed' && prev.status !== 'completed') {
        nextPatch.completedAt = new Date().toISOString();
        if (!prev.nextRevisionAt) {
          const revDate = new Date();
          revDate.setDate(revDate.getDate() + 2);
          revDate.setHours(9, 0, 0, 0);
          nextPatch.nextRevisionAt = revDate.toISOString();
        }
        setRecentlyCompletedTopicId(id);
        window.setTimeout(() => {
          setRecentlyCompletedTopicId((curr) => (curr === id ? null : curr));
        }, 3200);
      }

      await db.topics.update(id, nextPatch);
      setTopics((await db.topics.toArray()).sort((a, b) => a.position - b.position));
      await evaluateAchievements();
    },
    [evaluateAchievements],
  );

  const deleteTopic = useCallback(
    async (id: string) => {
      const allDeps = await db.dependencies.toArray();
      const depIds = allDeps
        .filter((d) => d.sourceTopicId === id || d.targetTopicId === id)
        .map((d) => d.id);

      await db.transaction(
        'rw',
        [db.topics, db.dependencies, db.flashcards, db.revisions],
        async () => {
          await db.topics.delete(id);
          if (depIds.length > 0) await db.dependencies.bulkDelete(depIds);
          await db.flashcards.where('topicId').equals(id).delete();
          await db.revisions.where('topicId').equals(id).delete();
        },
      );
      if (selectedTopicId === id) setSelectedTopicId(null);
      await reloadAll();
    },
    [reloadAll, selectedTopicId],
  );

  const reorderTopics = useCallback(async (orderedIds: string[]) => {
    await db.transaction('rw', db.topics, async () => {
      for (let i = 0; i < orderedIds.length; i++) {
        await db.topics.update(orderedIds[i], { position: i + 1 });
      }
    });
    setTopics((await db.topics.toArray()).sort((a, b) => a.position - b.position));
  }, []);

  const addDependency = useCallback(
    async (sourceTopicId: string, targetTopicId: string, relationshipType: RelationshipType) => {
      if (sourceTopicId === targetTopicId) return;
      const existing = await db.dependencies.toArray();
      const dup = existing.find(
        (d) =>
          d.sourceTopicId === sourceTopicId &&
          d.targetTopicId === targetTopicId &&
          d.relationshipType === relationshipType,
      );
      if (dup) return;
      const id = createStableId('dep');
      await db.dependencies.put({ id, sourceTopicId, targetTopicId, relationshipType });
      setDependencies(await db.dependencies.toArray());
    },
    [],
  );

  const removeDependency = useCallback(async (id: string) => {
    await db.dependencies.delete(id);
    setDependencies(await db.dependencies.toArray());
  }, []);

  const recordTopicRevision = useCallback(
    async (topicId: string, response: RevisionResponse, updatedConfidence?: number) => {
      const topic = await db.topics.get(topicId);
      if (!topic) return;

      const sm2 = calculateNextSM2Schedule(
        topic.intervalDays,
        topic.easeFactor,
        topic.successfulRecalls,
        response,
      );
      const nowIso = new Date().toISOString();

      const nextStatus: TopicStatus = sm2.nextStatus;
      const nextConfidence =
        updatedConfidence ??
        (response === 'again'
          ? Math.max(1, topic.confidence - 1)
          : response === 'difficult'
          ? topic.confidence
          : response === 'good'
          ? Math.min(5, Math.max(3, topic.confidence + (topic.confidence < 4 ? 1 : 0)))
          : 5);

      await db.topics.update(topicId, {
        status: nextStatus,
        confidence: nextConfidence,
        lastRevisionAt: nowIso,
        nextRevisionAt: sm2.nextReviewAt,
        intervalDays: sm2.nextIntervalDays,
        easeFactor: sm2.nextEaseFactor,
        successfulRecalls: sm2.nextSuccessfulRecalls,
        completedAt: nextStatus === 'completed' ? topic.completedAt || nowIso : topic.completedAt,
      });

      await db.revisions.put({
        id: createStableId('rev'),
        topicId,
        revisionDate: nowIso,
        response,
        interval: sm2.nextIntervalDays,
        easeFactor: sm2.nextEaseFactor,
      });

      // Award genuine XP for active recall
      const prof = await db.profiles.get('primary');
      if (prof) {
        await db.profiles.update('primary', { xp: (prof.xp || 0) + 20 });
      }

      setTopics((await db.topics.toArray()).sort((a, b) => a.position - b.position));
      setRevisions((await db.revisions.toArray()).sort((a, b) => b.revisionDate.localeCompare(a.revisionDate)));
      await evaluateAchievements();
    },
    [evaluateAchievements],
  );

  const createFlashcard = useCallback(async (topicId: string, question: string, answer: string) => {
    await db.flashcards.put({
      id: createStableId('fc'),
      topicId,
      question,
      answer,
      nextReviewAt: new Date().toISOString(),
      intervalDays: 1,
      easeFactor: 2.5,
      repetitions: 0,
      lastReviewedAt: null,
    });
    setFlashcards(await db.flashcards.toArray());
  }, []);

  const reviewFlashcard = useCallback(async (cardId: string, response: RevisionResponse) => {
    const card = await db.flashcards.get(cardId);
    if (!card) return;
    const patch = calculateFlashcardSM2(card, response);
    await db.flashcards.update(cardId, patch);
    setFlashcards(await db.flashcards.toArray());
  }, []);

  const deleteFlashcard = useCallback(async (cardId: string) => {
    await db.flashcards.delete(cardId);
    setFlashcards(await db.flashcards.toArray());
  }, []);

  const recordStudySession = useCallback(
    async (session: {
      topicId: string | null;
      subjectId: string | null;
      startTime: string;
      endTime: string;
      duration: number;
      mode: 'pomodoro' | 'custom' | 'stopwatch';
      goal: string;
      distractions: Array<{ id: string; note: string; timestamp: string }>;
      reflection: StudySessionReflection;
    }) => {
      const id = createStableId('sess');
      await db.studySessions.put({ id, ...session });

      if (session.topicId) {
        const topic = await db.topics.get(session.topicId);
        if (topic) {
          await db.topics.update(topic.id, {
            actualMinutes: topic.actualMinutes + session.duration,
            lastStudiedAt: session.endTime,
            confidence: session.reflection.confidence || topic.confidence,
            status: topic.status === 'not_started' ? 'learning' : topic.status,
          });
        }
      }

      // Genuine XP proportional to logged minutes (min 5 XP if >= 1 min)
      if (session.duration >= 1) {
        const prof = await db.profiles.get('primary');
        if (prof) {
          const earned = Math.min(120, Math.max(5, Math.round(session.duration * 1.2)));
          await db.profiles.update('primary', { xp: (prof.xp || 0) + earned });
        }
      }

      setStudySessions(
        (await db.studySessions.toArray()).sort((a, b) => b.startTime.localeCompare(a.startTime)),
      );
      setTopics((await db.topics.toArray()).sort((a, b) => a.position - b.position));
      await evaluateAchievements();
    },
    [evaluateAchievements],
  );

  const createStudyTask = useCallback(async (task: Omit<StudyTask, 'id'>) => {
    const id = createStableId('task');
    await db.studyTasks.put({ id, ...task });
    setStudyTasks(await db.studyTasks.toArray());
    return id;
  }, []);

  const updateStudyTask = useCallback(async (id: string, patch: Partial<StudyTask>) => {
    await db.studyTasks.update(id, patch);
    setStudyTasks(await db.studyTasks.toArray());
  }, []);

  const deleteStudyTask = useCallback(async (id: string) => {
    await db.studyTasks.delete(id);
    setStudyTasks(await db.studyTasks.toArray());
  }, []);

  const createExamEvent = useCallback(async (exam: Omit<ExamEvent, 'id'>) => {
    const id = createStableId('exam');
    await db.exams.put({ id, ...exam });
    setExams((await db.exams.toArray()).sort((a, b) => a.date.localeCompare(b.date)));
    return id;
  }, []);

  const deleteExamEvent = useCallback(async (id: string) => {
    await db.exams.delete(id);
    setExams((await db.exams.toArray()).sort((a, b) => a.date.localeCompare(b.date)));
  }, []);

  const createNote = useCallback(
    async (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => {
      const id = createStableId('note');
      const now = new Date().toISOString();
      await db.notes.put({ id, ...note, createdAt: now, updatedAt: now });
      setNotes((await db.notes.toArray()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      return id;
    },
    [],
  );

  const updateNote = useCallback(async (id: string, patch: Partial<Note>) => {
    await db.notes.update(id, { ...patch, updatedAt: new Date().toISOString() });
    setNotes((await db.notes.toArray()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  }, []);

  const deleteNote = useCallback(async (id: string) => {
    await db.notes.delete(id);
    setNotes((await db.notes.toArray()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  }, []);

  const exportJsonBackup = useCallback(async () => {
    const payload = await exportFullBackup();
    return JSON.stringify(payload, null, 2);
  }, []);

  const importJsonBackup = useCallback(
    async (jsonText: string) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        throw new Error('Invalid JSON file. Please select a valid NEXUS STUDY backup.');
      }
      if (!validateBackupPayload(parsed)) {
        throw new Error('Backup schema validation failed. Ensure the file is a valid NEXUS STUDY export.');
      }
      await restoreFromBackup(parsed);
      await reloadAll();
    },
    [reloadAll],
  );

  const resetWorkspace = useCallback(async () => {
    await resetAllDatabaseData();
    await reloadAll();
  }, [reloadAll]);

  const startFocusForTopic = useCallback((topicId: string) => {
    setFocusTopicId(topicId);
    setActiveSection('focus');
  }, []);

  const startRevisionForTopic = useCallback((topicId: string) => {
    setRevisionFocusTopicId(topicId);
    setActiveSection('revision');
  }, []);

  const { currentStreak, longestStreak, todayMinutes } = useMemo(
    () => calculateStudyStreaks(studySessions, revisions),
    [studySessions, revisions],
  );

  const notifications = useMemo(() => {
    if (!profile?.preferences.notificationsEnabled) return [];
    return buildLocalNotifications(
      topics,
      studyTasks,
      exams,
      todayMinutes,
      profile.dailyGoalMinutes || 120,
    );
  }, [profile, topics, studyTasks, exams, todayMinutes]);

  const value: AcademicContextValue = {
    loading,
    error,
    profile,
    academicYears,
    semesters,
    subjects,
    units,
    chapters,
    topics,
    dependencies,
    studySessions,
    revisions,
    studyTasks,
    exams,
    notes,
    flashcards,
    achievements,
    notifications,
    activeSection,
    setActiveSection,
    selectedTopicId,
    setSelectedTopicId,
    selectedSubjectId,
    setSelectedSubjectId,
    focusTopicId,
    startFocusForTopic,
    startRevisionForTopic,
    revisionFocusTopicId,
    recentlyCompletedTopicId,
    currentStreak,
    longestStreak,
    todayMinutes,
    reloadAll,
    loadDemoWorkspace,
    completeOnboardingCustom,
    updatePreferences,
    updateProfileGoals,
    createAcademicYear,
    createSemester,
    createSubject,
    updateSubject,
    deleteSubject,
    createUnit,
    updateUnit,
    deleteUnit,
    createChapter,
    updateChapter,
    deleteChapter,
    createTopic,
    updateTopic,
    deleteTopic,
    reorderTopics,
    importParsedSyllabus,
    addDependency,
    removeDependency,
    recordTopicRevision,
    createFlashcard,
    reviewFlashcard,
    deleteFlashcard,
    recordStudySession,
    createStudyTask,
    updateStudyTask,
    deleteStudyTask,
    createExamEvent,
    deleteExamEvent,
    createNote,
    updateNote,
    deleteNote,
    exportJsonBackup,
    importJsonBackup,
    resetWorkspace,
  };

  return <AcademicContext.Provider value={value}>{children}</AcademicContext.Provider>;
};

export function useAcademic() {
  const ctx = useContext(AcademicContext);
  if (!ctx) throw new Error('useAcademic must be used within AcademicProvider');
  return ctx;
}
