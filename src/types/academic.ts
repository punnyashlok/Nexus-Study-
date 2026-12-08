export type TopicStatus = 'not_started' | 'learning' | 'completed' | 'needs_revision';

export type RelationshipType =
  | 'Prerequisite'
  | 'Builds on'
  | 'Related to'
  | 'Part of'
  | 'Applied in';

export type RevisionResponse = 'again' | 'difficult' | 'good' | 'easy';

export type AcademicLevel =
  | 'University'
  | 'Engineering'
  | 'High School'
  | 'Competitive Exam';

export type NavSection =
  | 'universe'
  | 'syllabus'
  | 'planner'
  | 'revision'
  | 'focus'
  | 'analytics'
  | 'library'
  | 'achievements'
  | 'settings';

export interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}

export interface Semester {
  id: string;
  academicYearId: string;
  name: string;
}

export interface Subject {
  id: string;
  semesterId: string;
  name: string;
  code: string;
  color: string;
  description: string;
  importance: number; // 1-5
}

export interface Unit {
  id: string;
  subjectId: string;
  name: string;
  position: number;
}

export interface Chapter {
  id: string;
  unitId: string;
  subjectId: string;
  name: string;
  position: number;
}

export interface Topic {
  id: string;
  unitId: string;
  chapterId: string;
  subjectId: string;
  title: string;
  description: string;
  status: TopicStatus;
  confidence: number; // 1-5
  estimatedMinutes: number;
  actualMinutes: number;
  importance: number; // 1-5
  examWeightage: number; // 1-100 relative %
  completedAt: string | null;
  lastStudiedAt: string | null;
  lastRevisionAt: string | null;
  nextRevisionAt: string | null;
  successfulRecalls: number;
  easeFactor: number;
  intervalDays: number;
  notes: string;
  position: number;
}

export interface TopicDependency {
  id: string;
  sourceTopicId: string;
  targetTopicId: string;
  relationshipType: RelationshipType;
}

export interface StudySessionReflection {
  studied: string;
  understood: string;
  unclear: string;
  confidence: number;
}

export interface StudySession {
  id: string;
  topicId: string | null;
  subjectId: string | null;
  startTime: string;
  endTime: string;
  duration: number; // minutes
  mode: 'pomodoro' | 'custom' | 'stopwatch';
  goal: string;
  distractions: Array<{ id: string; note: string; timestamp: string }>;
  reflection: StudySessionReflection;
}

export interface Revision {
  id: string;
  topicId: string;
  revisionDate: string;
  response: RevisionResponse;
  interval: number;
  easeFactor: number;
}

export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'missed';

export interface StudyTask {
  id: string;
  topicId: string | null;
  subjectId: string | null;
  title: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm or ''
  estimatedDuration: number; // minutes
  actualDuration: number;
  priority: TaskPriority;
  status: TaskStatus;
  taskType: 'study' | 'revision' | 'exam' | 'assignment';
}

export interface ExamEvent {
  id: string;
  subjectId: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  durationMinutes: number;
  venue: string;
  notes: string;
}

export type NoteKind = 'note' | 'journal' | 'doubt' | 'bookmark' | 'revision_note';

export interface Note {
  id: string;
  topicId: string | null;
  subjectId: string | null;
  title: string;
  content: string;
  kind: NoteKind;
  referenceUrl: string;
  attachmentName: string;
  attachmentDataUrl: string;
  resolved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Flashcard {
  id: string;
  topicId: string;
  question: string;
  answer: string;
  nextReviewAt: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  lastReviewedAt: string | null;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  category: 'milestone' | 'mastery' | 'revision' | 'focus' | 'consistency';
  xp: number;
  earnedAt: string | null;
}

export interface UserPreferences {
  theme: 'obsidian' | 'midnight' | 'slate';
  graphAutoRotate: boolean;
  graphShowLabels: boolean;
  graphEdgeDensity: 'all' | 'prerequisites' | 'focused';
  pomodoroFocusMin: number;
  pomodoroBreakMin: number;
  notificationsEnabled: boolean;
  browserNotifications: boolean;
  remindRevisions: boolean;
  remindPlannedTasks: boolean;
  remindExams: boolean;
  remindDailyGoal: boolean;
}

export interface WorkspaceProfile {
  id: 'primary';
  studentName: string;
  academicLevel: AcademicLevel;
  onboardingCompleted: boolean;
  isDemoWorkspace: boolean;
  dailyGoalMinutes: number;
  weeklyGoalMinutes: number;
  xp: number;
  schemaVersion: number;
  preferences: UserPreferences;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  category: 'revision' | 'task' | 'exam' | 'goal' | 'achievement';
  severity: 'info' | 'warning' | 'urgent';
  actionSection?: NavSection;
  topicId?: string;
  createdAt: string;
  read: boolean;
}

export interface NexusBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  appName: 'NEXUS STUDY';
  data: {
    profiles: WorkspaceProfile[];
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
  };
}
