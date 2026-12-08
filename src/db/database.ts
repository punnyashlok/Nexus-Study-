import Dexie, { type Table } from 'dexie';
import type {
  AcademicYear,
  Achievement,
  Chapter,
  ExamEvent,
  Flashcard,
  NexusBackupPayload,
  Note,
  Revision,
  Semester,
  StudySession,
  StudyTask,
  Subject,
  Topic,
  TopicDependency,
  Unit,
  WorkspaceProfile,
} from '@/src/types/academic';

export const CURRENT_SCHEMA_VERSION = 1;

class NexusDatabase extends Dexie {
  profiles!: Table<WorkspaceProfile, string>;
  academicYears!: Table<AcademicYear, string>;
  semesters!: Table<Semester, string>;
  subjects!: Table<Subject, string>;
  units!: Table<Unit, string>;
  chapters!: Table<Chapter, string>;
  topics!: Table<Topic, string>;
  dependencies!: Table<TopicDependency, string>;
  studySessions!: Table<StudySession, string>;
  revisions!: Table<Revision, string>;
  studyTasks!: Table<StudyTask, string>;
  exams!: Table<ExamEvent, string>;
  notes!: Table<Note, string>;
  flashcards!: Table<Flashcard, string>;
  achievements!: Table<Achievement, string>;

  constructor() {
    super('nexus_study_db');
    this.version(1).stores({
      profiles: 'id',
      academicYears: 'id',
      semesters: 'id, academicYearId',
      subjects: 'id, semesterId',
      units: 'id, subjectId, position',
      chapters: 'id, unitId, subjectId, position',
      topics: 'id, unitId, chapterId, subjectId, status, nextRevisionAt',
      dependencies: 'id, sourceTopicId, targetTopicId, relationshipType',
      studySessions: 'id, topicId, subjectId, startTime',
      revisions: 'id, topicId, revisionDate',
      studyTasks: 'id, topicId, subjectId, scheduledDate, status',
      exams: 'id, subjectId, date',
      notes: 'id, topicId, subjectId, kind, updatedAt',
      flashcards: 'id, topicId, nextReviewAt',
      achievements: 'id, category, earnedAt',
    });
  }
}

export const db = new NexusDatabase();

export function createStableId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function exportFullBackup(): Promise<NexusBackupPayload> {
  const [
    profiles,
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
  ] = await Promise.all([
    db.profiles.toArray(),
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

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    appName: 'NEXUS STUDY',
    data: {
      profiles,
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
    },
  };
}

export function validateBackupPayload(raw: unknown): raw is NexusBackupPayload {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (obj.appName !== 'NEXUS STUDY') return false;
  if (typeof obj.schemaVersion !== 'number') return false;
  if (!obj.data || typeof obj.data !== 'object') return false;
  const data = obj.data as Record<string, unknown>;
  const requiredArrays = [
    'profiles',
    'academicYears',
    'semesters',
    'subjects',
    'units',
    'chapters',
    'topics',
    'dependencies',
    'studySessions',
    'revisions',
    'studyTasks',
    'exams',
    'notes',
    'flashcards',
    'achievements',
  ];
  return requiredArrays.every((key) => Array.isArray(data[key]));
}

export async function restoreFromBackup(payload: NexusBackupPayload): Promise<void> {
  const d = payload.data;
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
        db.profiles.bulkPut(d.profiles),
        db.academicYears.bulkPut(d.academicYears),
        db.semesters.bulkPut(d.semesters),
        db.subjects.bulkPut(d.subjects),
        db.units.bulkPut(d.units),
        db.chapters.bulkPut(d.chapters),
        db.topics.bulkPut(d.topics),
        db.dependencies.bulkPut(d.dependencies),
        db.studySessions.bulkPut(d.studySessions),
        db.revisions.bulkPut(d.revisions),
        db.studyTasks.bulkPut(d.studyTasks),
        db.exams.bulkPut(d.exams),
        db.notes.bulkPut(d.notes),
        db.flashcards.bulkPut(d.flashcards),
        db.achievements.bulkPut(d.achievements),
      ]);
    },
  );
}

export async function resetAllDatabaseData(): Promise<void> {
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
    },
  );
}
