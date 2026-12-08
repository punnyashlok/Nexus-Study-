import type {
  AppNotification,
  Chapter,
  ExamEvent,
  Flashcard,
  Revision,
  RevisionResponse,
  StudySession,
  StudyTask,
  Subject,
  Topic,
  TopicDependency,
  Unit,
} from '@/src/types/academic';

export function isTopicMastered(topic: Topic): boolean {
  return (
    topic.status === 'completed' &&
    topic.confidence >= 4 &&
    topic.successfulRecalls >= 2
  );
}

export type EffectiveVisualState =
  | 'not_started'
  | 'learning'
  | 'completed'
  | 'needs_revision'
  | 'low_confidence'
  | 'mastered';

export function getTopicVisualState(topic: Topic): EffectiveVisualState {
  if (isTopicMastered(topic)) return 'mastered';
  if (topic.status === 'needs_revision') return 'needs_revision';
  if (topic.nextRevisionAt && new Date(topic.nextRevisionAt).getTime() <= Date.now() && topic.status === 'completed') {
    return 'needs_revision';
  }
  if (topic.confidence <= 2 && topic.status !== 'not_started') return 'low_confidence';
  return topic.status;
}

export const TOPIC_STATE_META: Record<
  EffectiveVisualState,
  { label: string; color: string; dotClass: string; textClass: string }
> = {
  not_started: {
    label: 'Not Started',
    color: '#64748B',
    dotClass: 'bg-slate-500',
    textClass: 'text-slate-400',
  },
  learning: {
    label: 'Learning',
    color: '#3B82F6',
    dotClass: 'bg-blue-500',
    textClass: 'text-blue-400',
  },
  completed: {
    label: 'Completed',
    color: '#10B981',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-400',
  },
  needs_revision: {
    label: 'Revision Required',
    color: '#F59E0B',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-400',
  },
  low_confidence: {
    label: 'Low Confidence',
    color: '#EF4444',
    dotClass: 'bg-rose-500',
    textClass: 'text-rose-400',
  },
  mastered: {
    label: 'Mastered',
    color: '#A78BFA',
    dotClass: 'bg-violet-400',
    textClass: 'text-violet-300',
  },
};

// SM-2 Spaced Repetition Schedule Calculator
export function calculateNextSM2Schedule(
  currentInterval: number,
  currentEase: number,
  successfulRecalls: number,
  response: RevisionResponse,
): {
  nextIntervalDays: number;
  nextEaseFactor: number;
  nextSuccessfulRecalls: number;
  nextStatus: Topic['status'];
  nextReviewAt: string;
} {
  const qualityMap: Record<RevisionResponse, number> = {
    again: 1,
    difficult: 3,
    good: 4,
    easy: 5,
  };
  const q = qualityMap[response];

  let nextEase = currentEase + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (nextEase < 1.3) nextEase = 1.3;

  let nextInterval = 1;
  let nextRecalls = successfulRecalls;
  let nextStatus: Topic['status'] = 'completed';

  if (response === 'again') {
    nextInterval = 1;
    nextRecalls = 0;
    nextStatus = 'needs_revision';
  } else if (response === 'difficult') {
    nextInterval = Math.max(1, Math.round((currentInterval || 1) * 1.2));
    nextRecalls = Math.max(1, successfulRecalls);
    nextStatus = 'needs_revision';
  } else {
    nextRecalls = successfulRecalls + 1;
    if (nextRecalls === 1) {
      nextInterval = response === 'easy' ? 4 : 2;
    } else if (nextRecalls === 2) {
      nextInterval = response === 'easy' ? 8 : 6;
    } else {
      const multiplier = response === 'easy' ? nextEase * 1.2 : nextEase;
      nextInterval = Math.max(2, Math.round((currentInterval || 4) * multiplier));
    }
    nextStatus = 'completed';
  }

  const nextDate = new Date();
  nextDate.setDate(nextDate.getDate() + nextInterval);
  nextDate.setHours(9, 0, 0, 0);

  return {
    nextIntervalDays: nextInterval,
    nextEaseFactor: Number(nextEase.toFixed(2)),
    nextSuccessfulRecalls: nextRecalls,
    nextStatus,
    nextReviewAt: nextDate.toISOString(),
  };
}

export function calculateFlashcardSM2(
  card: Flashcard,
  response: RevisionResponse,
): Pick<Flashcard, 'intervalDays' | 'easeFactor' | 'repetitions' | 'nextReviewAt' | 'lastReviewedAt'> {
  const res = calculateNextSM2Schedule(
    card.intervalDays,
    card.easeFactor,
    card.repetitions,
    response,
  );
  return {
    intervalDays: res.nextIntervalDays,
    easeFactor: res.nextEaseFactor,
    repetitions: res.nextSuccessfulRecalls,
    nextReviewAt: res.nextReviewAt,
    lastReviewedAt: new Date().toISOString(),
  };
}

// Coverage Calculations
export interface CoverageSummary {
  totalTopics: number;
  completedTopics: number;
  masteredTopics: number;
  learningTopics: number;
  revisionTopics: number;
  notStartedTopics: number;
  percentage: number;
  weightedPercentage: number;
  estimatedRemainingMinutes: number;
  averageConfidence: number;
}

export function computeCoverage(topics: Topic[]): CoverageSummary {
  const totalTopics = topics.length;
  if (totalTopics === 0) {
    return {
      totalTopics: 0,
      completedTopics: 0,
      masteredTopics: 0,
      learningTopics: 0,
      revisionTopics: 0,
      notStartedTopics: 0,
      percentage: 0,
      weightedPercentage: 0,
      estimatedRemainingMinutes: 0,
      averageConfidence: 0,
    };
  }

  let completedTopics = 0;
  let masteredTopics = 0;
  let learningTopics = 0;
  let revisionTopics = 0;
  let notStartedTopics = 0;
  let totalWeight = 0;
  let completedWeight = 0;
  let remainingMinutes = 0;
  let confidenceSum = 0;

  for (const t of topics) {
    const weight = Math.max(1, t.examWeightage || t.importance || 1);
    totalWeight += weight;
    confidenceSum += t.confidence;

    if (isTopicMastered(t)) masteredTopics += 1;
    if (t.status === 'completed') {
      completedTopics += 1;
      completedWeight += weight;
    } else if (t.status === 'learning') {
      learningTopics += 1;
      completedWeight += weight * 0.35;
      remainingMinutes += Math.max(10, t.estimatedMinutes - t.actualMinutes);
    } else if (t.status === 'needs_revision') {
      revisionTopics += 1;
      completedWeight += weight * 0.6;
      remainingMinutes += Math.max(15, Math.round(t.estimatedMinutes * 0.4));
    } else {
      notStartedTopics += 1;
      remainingMinutes += t.estimatedMinutes;
    }
  }

  return {
    totalTopics,
    completedTopics,
    masteredTopics,
    learningTopics,
    revisionTopics,
    notStartedTopics,
    percentage: Math.round((completedTopics / totalTopics) * 100),
    weightedPercentage: totalWeight > 0 ? Math.round((completedWeight / totalWeight) * 100) : 0,
    estimatedRemainingMinutes: remainingMinutes,
    averageConfidence: Number((confidenceSum / totalTopics).toFixed(2)),
  };
}

// Local Study Recommendation Engine ("What Should I Study Next?")
export interface StudyRecommendation {
  topic: Topic;
  subject: Subject | undefined;
  score: number;
  reasons: string[];
}

export function generateStudyRecommendations(
  topics: Topic[],
  subjects: Subject[],
  dependencies: TopicDependency[],
  exams: ExamEvent[],
  limit = 4,
): StudyRecommendation[] {
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const now = Date.now();

  // Nearest exam per subject
  const nearestExamDaysBySubject = new Map<string, number>();
  for (const exam of exams) {
    const days = Math.ceil((new Date(exam.date).getTime() - now) / (1000 * 60 * 60 * 24));
    if (days >= 0) {
      const prev = nearestExamDaysBySubject.get(exam.subjectId);
      if (prev === undefined || days < prev) {
        nearestExamDaysBySubject.set(exam.subjectId, days);
      }
    }
  }

  const scored: StudyRecommendation[] = [];

  for (const topic of topics) {
    if (isTopicMastered(topic)) continue; // Already mastered

    const prereqEdges = dependencies.filter(
      (d) => d.targetTopicId === topic.id && d.relationshipType === 'Prerequisite',
    );
    const unresolvedPrereqs = prereqEdges.filter((d) => {
      const src = topicMap.get(d.sourceTopicId);
      return src && src.status !== 'completed';
    });

    const dependentsCount = dependencies.filter(
      (d) => d.sourceTopicId === topic.id && (d.relationshipType === 'Prerequisite' || d.relationshipType === 'Builds on'),
    ).length;

    let score = 0;
    const reasons: string[] = [];

    // Prerequisite readiness
    if (prereqEdges.length > 0 && unresolvedPrereqs.length === 0) {
      score += 28;
      reasons.push('All prerequisite topics are completed.');
    } else if (unresolvedPrereqs.length > 0) {
      score -= unresolvedPrereqs.length * 18;
      reasons.push(`${unresolvedPrereqs.length} prerequisite topic(s) remain incomplete.`);
    }

    // Overdue revision urgency
    if (topic.status === 'needs_revision') {
      score += 34;
      reasons.push('Flagged as requiring active revision.');
    }
    if (topic.nextRevisionAt) {
      const overdueDays = Math.floor((now - new Date(topic.nextRevisionAt).getTime()) / (1000 * 60 * 60 * 24));
      if (overdueDays >= 0) {
        score += 26 + Math.min(20, overdueDays * 4);
        reasons.push(
          overdueDays === 0
            ? 'Spaced repetition review is scheduled for today.'
            : `Spaced repetition review is overdue by ${overdueDays} day(s).`,
        );
      }
    }

    // Confidence deficit
    if (topic.confidence <= 2) {
      score += 24;
      reasons.push(`Confidence is currently low (${topic.confidence}/5).`);
    } else if (topic.confidence === 3 && topic.status !== 'completed') {
      score += 10;
    }

    // Importance & downstream unlock
    if (topic.importance >= 4) {
      score += topic.importance * 5;
      reasons.push(`High curriculum importance (${topic.importance}/5).`);
    }
    if (dependentsCount > 0) {
      score += dependentsCount * 8;
      reasons.push(`Unlocks ${dependentsCount} downstream concept(s).`);
    }

    // Upcoming exam proximity
    const examDays = nearestExamDaysBySubject.get(topic.subjectId);
    if (examDays !== undefined && examDays <= 21) {
      score += Math.max(8, 30 - examDays);
      reasons.push(`Upcoming subject examination in ${examDays} day(s).`);
    }

    // In-progress momentum
    if (topic.status === 'learning') {
      score += 14;
      reasons.push('Currently in progress—completing builds momentum.');
    } else if (topic.status === 'not_started' && unresolvedPrereqs.length === 0) {
      score += 10;
    }

    // Recency decay
    if (topic.lastStudiedAt) {
      const daysSince = Math.floor((now - new Date(topic.lastStudiedAt).getTime()) / (1000 * 60 * 60 * 24));
      if (daysSince >= 7) {
        score += 12;
        reasons.push(`Not studied or revised in ${daysSince} days.`);
      }
    }

    if (reasons.length === 0) {
      reasons.push('Balanced next concept in your active syllabus sequence.');
    }

    scored.push({
      topic,
      subject: subjectMap.get(topic.subjectId),
      score,
      reasons: reasons.slice(0, 4),
    });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

// Streak Calculation from actual study sessions & revisions
export function calculateStudyStreaks(
  sessions: StudySession[],
  revisions: Revision[],
): { currentStreak: number; longestStreak: number; activeDates: Set<string>; todayMinutes: number } {
  const activeDates = new Set<string>();
  const todayStr = new Date().toISOString().slice(0, 10);
  let todayMinutes = 0;

  for (const s of sessions) {
    const day = s.startTime.slice(0, 10);
    activeDates.add(day);
    if (day === todayStr) {
      todayMinutes += s.duration;
    }
  }
  for (const r of revisions) {
    activeDates.add(r.revisionDate.slice(0, 10));
  }

  let currentStreak = 0;
  const cursor = new Date();
  // Check today; if no activity today yet, check starting from yesterday so streak isn't prematurely broken mid-day
  if (!activeDates.has(cursor.toISOString().slice(0, 10))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDates.has(cursor.toISOString().slice(0, 10))) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const sortedDays = Array.from(activeDates).sort();
  let longestStreak = 0;
  let running = 0;
  for (let i = 0; i < sortedDays.length; i++) {
    if (i === 0) {
      running = 1;
    } else {
      const prev = new Date(sortedDays[i - 1]).getTime();
      const curr = new Date(sortedDays[i]).getTime();
      const diff = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
      running = diff === 1 ? running + 1 : 1;
    }
    if (running > longestStreak) longestStreak = running;
  }

  return { currentStreak, longestStreak, activeDates, todayMinutes };
}

// Examination Readiness Indicator (transparent deterministic formula)
export interface ReadinessReport {
  overallReadiness: number; // 0-100
  completionComponent: number;
  confidenceComponent: number;
  revisionHealthComponent: number;
  timeBufferComponent: number;
  explanation: string;
}

export function calculateExamReadiness(
  topics: Topic[],
  exams: ExamEvent[],
): ReadinessReport {
  if (topics.length === 0) {
    return {
      overallReadiness: 0,
      completionComponent: 0,
      confidenceComponent: 0,
      revisionHealthComponent: 0,
      timeBufferComponent: 0,
      explanation: 'Add syllabus topics to compute curriculum readiness.',
    };
  }

  const coverage = computeCoverage(topics);
  const completionComponent = coverage.weightedPercentage;
  const confidenceComponent = Math.round(((coverage.averageConfidence - 1) / 4) * 100);

  const now = Date.now();
  const completedOrRevision = topics.filter((t) => t.status === 'completed' || t.status === 'needs_revision');
  const overdueCount = topics.filter(
    (t) =>
      t.status === 'needs_revision' ||
      (t.nextRevisionAt && new Date(t.nextRevisionAt).getTime() < now),
  ).length;
  const revisionHealthComponent =
    completedOrRevision.length === 0
      ? 50
      : Math.max(0, Math.round(100 - (overdueCount / Math.max(1, topics.length)) * 140));

  let timeBufferComponent = 75;
  const upcomingExams = exams
    .map((e) => Math.ceil((new Date(e.date).getTime() - now) / (1000 * 60 * 60 * 24)))
    .filter((d) => d >= 0)
    .sort((a, b) => a - b);

  if (upcomingExams.length > 0) {
    const nearestDays = Math.max(1, upcomingExams[0]);
    const remainingHours = coverage.estimatedRemainingMinutes / 60;
    const requiredHoursPerDay = remainingHours / nearestDays;
    timeBufferComponent = Math.max(10, Math.min(100, Math.round(100 - requiredHoursPerDay * 14)));
  }

  const overallReadiness = Math.round(
    completionComponent * 0.4 +
      confidenceComponent * 0.25 +
      revisionHealthComponent * 0.2 +
      timeBufferComponent * 0.15,
  );

  return {
    overallReadiness: Math.max(0, Math.min(100, overallReadiness)),
    completionComponent,
    confidenceComponent,
    revisionHealthComponent,
    timeBufferComponent,
    explanation:
      'Calculated as 40% weight-adjusted syllabus completion + 25% normalized topic confidence + 20% spaced-repetition currency + 15% remaining study-hour buffer before nearest exam. This is a preparation telemetry indicator, not an exam score prediction.',
  };
}

// Deterministic 3D & 2D Graph Positioning Engine
export function hashStringDeterministic(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export interface GraphSubjectNode {
  id: string;
  subject: Subject;
  position: [number, number, number];
  position2D: [number, number];
  radius: number;
}

export interface GraphChapterCluster {
  id: string;
  chapter: Chapter;
  subjectId: string;
  position: [number, number, number];
  position2D: [number, number];
}

export interface GraphTopicNode {
  id: string;
  topic: Topic;
  subjectColor: string;
  visualState: EffectiveVisualState;
  position: [number, number, number];
  position2D: [number, number];
}

export interface UniverseLayout {
  subjectNodes: GraphSubjectNode[];
  chapterClusters: GraphChapterCluster[];
  topicNodes: GraphTopicNode[];
  topicPositionMap: Map<string, [number, number, number]>;
  topicPosition2DMap: Map<string, [number, number]>;
}

export function computeDeterministicUniverseLayout(
  subjects: Subject[],
  units: Unit[],
  chapters: Chapter[],
  topics: Topic[],
  dependencies: TopicDependency[],
): UniverseLayout {
  const sortedSubjects = [...subjects].sort((a, b) => a.id.localeCompare(b.id));
  const subjectNodes: GraphSubjectNode[] = [];
  const subjectCenterMap = new Map<string, [number, number, number]>();
  const subjectCenter2DMap = new Map<string, [number, number]>();

  const subjectCount = Math.max(1, sortedSubjects.length);
  const universeRadius = subjectCount === 1 ? 0 : Math.min(26, 13 + subjectCount * 2.2);

  sortedSubjects.forEach((subject, idx) => {
    const angle = (idx / subjectCount) * Math.PI * 2 - Math.PI / 2;
    const hVal = hashStringDeterministic(subject.id);
    const elevation = subjectCount === 1 ? 0 : (hVal - 0.5) * 6;
    const pos: [number, number, number] = [
      Math.cos(angle) * universeRadius,
      elevation,
      Math.sin(angle) * universeRadius,
    ];
    const pos2D: [number, number] = [
      Math.cos(angle) * (universeRadius * 14),
      Math.sin(angle) * (universeRadius * 14),
    ];
    subjectNodes.push({ id: subject.id, subject, position: pos, position2D: pos2D, radius: 1.5 });
    subjectCenterMap.set(subject.id, pos);
    subjectCenter2DMap.set(subject.id, pos2D);
  });

  const chapterClusters: GraphChapterCluster[] = [];
  const chapterCenterMap = new Map<string, [number, number, number]>();
  const chapterCenter2DMap = new Map<string, [number, number]>();

  for (const subject of sortedSubjects) {
    const subCenter = subjectCenterMap.get(subject.id) || [0, 0, 0];
    const subCenter2D = subjectCenter2DMap.get(subject.id) || [0, 0];
    const subChapters = chapters
      .filter((c) => c.subjectId === subject.id)
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
    const chCount = Math.max(1, subChapters.length);
    const chOrbit = chCount === 1 ? 0 : 6.2;

    subChapters.forEach((chapter, cIdx) => {
      const angle = (cIdx / chCount) * Math.PI * 2 + 0.4;
      const yOff = (hashStringDeterministic(chapter.id) - 0.5) * 3.8;
      const pos: [number, number, number] = [
        subCenter[0] + Math.cos(angle) * chOrbit,
        subCenter[1] + yOff,
        subCenter[2] + Math.sin(angle) * chOrbit,
      ];
      const pos2D: [number, number] = [
        subCenter2D[0] + Math.cos(angle) * 95,
        subCenter2D[1] + Math.sin(angle) * 95,
      ];
      chapterClusters.push({ id: chapter.id, chapter, subjectId: subject.id, position: pos, position2D: pos2D });
      chapterCenterMap.set(chapter.id, pos);
      chapterCenter2DMap.set(chapter.id, pos2D);
    });
  }

  // Initial deterministic positions around chapter centers
  const subjectColorMap = new Map(subjects.map((s) => [s.id, s.color]));
  const topicPos = new Map<string, [number, number, number]>();
  const topicPos2D = new Map<string, [number, number]>();

  const sortedTopics = [...topics].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const topicsByChapter = new Map<string, Topic[]>();
  for (const t of sortedTopics) {
    const key = t.chapterId || t.unitId || t.subjectId;
    const list = topicsByChapter.get(key) || [];
    list.push(t);
    topicsByChapter.set(key, list);
  }

  for (const [key, group] of topicsByChapter.entries()) {
    const center =
      chapterCenterMap.get(key) ||
      subjectCenterMap.get(group[0].subjectId) || [0, 0, 0];
    const center2D =
      chapterCenter2DMap.get(key) ||
      subjectCenter2DMap.get(group[0].subjectId) || [0, 0];

    group.forEach((topic, i) => {
      const goldenAngle = i * 2.39996323 + hashStringDeterministic(topic.id) * 0.5;
      const r = 2.1 + Math.sqrt(i + 0.5) * 1.45;
      const y = (hashStringDeterministic(topic.id + '_y') - 0.5) * 3.2;
      topicPos.set(topic.id, [
        center[0] + Math.cos(goldenAngle) * r,
        center[1] + y,
        center[2] + Math.sin(goldenAngle) * r,
      ]);
      const r2 = 28 + Math.sqrt(i + 0.5) * 24;
      topicPos2D.set(topic.id, [
        center2D[0] + Math.cos(goldenAngle) * r2,
        center2D[1] + Math.sin(goldenAngle) * r2,
      ]);
    });
  }

  // Deterministic spring-repulsion relaxation (25 fixed iterations, no randomness)
  const ids = sortedTopics.map((t) => t.id);
  for (let iter = 0; iter < 25; iter++) {
    // Repulsion between nearby nodes
    for (let i = 0; i < ids.length; i++) {
      const a = topicPos.get(ids[i])!;
      for (let j = i + 1; j < ids.length; j++) {
        const b = topicPos.get(ids[j])!;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const dz = b[2] - a[2];
        const distSq = dx * dx + dy * dy + dz * dz + 0.01;
        if (distSq < 9.5) {
          const dist = Math.sqrt(distSq);
          const force = (3.1 - dist) * 0.08;
          const nx = (dx / dist) * force;
          const ny = (dy / dist) * force;
          const nz = (dz / dist) * force;
          a[0] -= nx;
          a[1] -= ny;
          a[2] -= nz;
          b[0] += nx;
          b[1] += ny;
          b[2] += nz;
        }
      }
    }

    // Gentle attraction along actual dependencies
    for (const dep of dependencies) {
      const a = topicPos.get(dep.sourceTopicId);
      const b = topicPos.get(dep.targetTopicId);
      if (!a || !b) continue;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const dz = b[2] - a[2];
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.01;
      const targetDist = 4.5;
      if (dist > targetDist) {
        const pull = (dist - targetDist) * 0.015;
        const nx = (dx / dist) * pull;
        const ny = (dy / dist) * pull;
        const nz = (dz / dist) * pull;
        a[0] += nx;
        a[1] += ny;
        a[2] += nz;
        b[0] -= nx;
        b[1] -= ny;
        b[2] -= nz;
      }
    }
  }

  // Also 2D relaxation so 2D nodes never overlap
  for (let iter = 0; iter < 20; iter++) {
    for (let i = 0; i < ids.length; i++) {
      const a = topicPos2D.get(ids[i])!;
      for (let j = i + 1; j < ids.length; j++) {
        const b = topicPos2D.get(ids[j])!;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const distSq = dx * dx + dy * dy + 0.01;
        if (distSq < 2600) {
          const dist = Math.sqrt(distSq);
          const force = (52 - dist) * 0.12;
          const nx = (dx / dist) * force;
          const ny = (dy / dist) * force;
          a[0] -= nx;
          a[1] -= ny;
          b[0] += nx;
          b[1] += ny;
        }
      }
    }
  }

  const topicNodes: GraphTopicNode[] = sortedTopics.map((topic) => ({
    id: topic.id,
    topic,
    subjectColor: subjectColorMap.get(topic.subjectId) || '#3B82F6',
    visualState: getTopicVisualState(topic),
    position: topicPos.get(topic.id) || [0, 0, 0],
    position2D: topicPos2D.get(topic.id) || [0, 0],
  }));

  void units; // units remain part of hierarchy metadata

  return {
    subjectNodes,
    chapterClusters,
    topicNodes,
    topicPositionMap: topicPos,
    topicPosition2DMap: topicPos2D,
  };
}

// Local Notifications Generator from actual academic state
export function buildLocalNotifications(
  topics: Topic[],
  tasks: StudyTask[],
  exams: ExamEvent[],
  todayMinutes: number,
  dailyGoalMinutes: number,
): AppNotification[] {
  const list: AppNotification[] = [];
  const now = Date.now();
  const todayStr = new Date().toISOString().slice(0, 10);

  const overdueTopics = topics.filter(
    (t) =>
      t.status === 'needs_revision' ||
      (t.nextRevisionAt && new Date(t.nextRevisionAt).getTime() <= now),
  );
  if (overdueTopics.length > 0) {
    list.push({
      id: 'notif_revisions_due',
      title: `${overdueTopics.length} topic(s) due for revision`,
      message: `Priority review: ${overdueTopics
        .slice(0, 2)
        .map((t) => t.title)
        .join(', ')}.`,
      category: 'revision',
      severity: 'warning',
      actionSection: 'revision',
      topicId: overdueTopics[0].id,
      createdAt: new Date().toISOString(),
      read: false,
    });
  }

  const missedTasks = tasks.filter((t) => t.status === 'missed');
  if (missedTasks.length > 0) {
    list.push({
      id: 'notif_missed_tasks',
      title: `${missedTasks.length} missed study task(s)`,
      message: `Reschedule "${missedTasks[0].title}" in Study Planner.`,
      category: 'task',
      severity: 'warning',
      actionSection: 'planner',
      createdAt: new Date().toISOString(),
      read: false,
    });
  }

  const todayTasks = tasks.filter(
    (t) => t.scheduledDate === todayStr && t.status === 'pending',
  );
  if (todayTasks.length > 0) {
    list.push({
      id: 'notif_today_tasks',
      title: `${todayTasks.length} planned session(s) today`,
      message: `Next scheduled: ${todayTasks[0].title}.`,
      category: 'task',
      severity: 'info',
      actionSection: 'planner',
      createdAt: new Date().toISOString(),
      read: false,
    });
  }

  for (const exam of exams) {
    const days = Math.ceil((new Date(exam.date).getTime() - now) / (1000 * 60 * 60 * 24));
    if (days >= 0 && days <= 14) {
      list.push({
        id: `notif_exam_${exam.id}`,
        title: `${exam.title} in ${days} day(s)`,
        message: `Scheduled ${exam.date} at ${exam.startTime}.`,
        category: 'exam',
        severity: days <= 5 ? 'urgent' : 'info',
        actionSection: 'analytics',
        createdAt: new Date().toISOString(),
        read: false,
      });
    }
  }

  if (todayMinutes < dailyGoalMinutes) {
    const remaining = dailyGoalMinutes - todayMinutes;
    list.push({
      id: 'notif_daily_goal',
      title: `${remaining} min remaining for daily goal`,
      message: `${todayMinutes}/${dailyGoalMinutes} minutes logged today.`,
      category: 'goal',
      severity: 'info',
      actionSection: 'focus',
      createdAt: new Date().toISOString(),
      read: false,
    });
  }

  return list;
}
