import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Edit3,
  FileText,
  FolderPlus,
  GitBranch,
  Orbit,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAcademic } from '@/src/context/AcademicContext';
import {
  computeCoverage,
  getTopicVisualState,
  TOPIC_STATE_META,
} from '@/src/lib/academicEngine';
import {
  extractRawTextFromFile,
  parseSyllabusText,
  type ParsedSubjectDraft,
} from '@/src/lib/syllabusParser';
import type { RelationshipType, Topic, TopicStatus } from '@/src/types/academic';

const SUBJECT_COLORS = [
  '#3B82F6',
  '#06B6D4',
  '#A78BFA',
  '#10B981',
  '#F59E0B',
  '#EC4899',
];

export const SyllabusManagerView: React.FC = () => {
  const {
    academicYears,
    semesters,
    subjects,
    units,
    chapters,
    topics,
    dependencies,
    createAcademicYear,
    createSemester,
    createSubject,
    deleteSubject,
    createUnit,
    deleteUnit,
    createChapter,
    deleteChapter,
    createTopic,
    updateTopic,
    deleteTopic,
    reorderTopics,
    importParsedSyllabus,
    addDependency,
    removeDependency,
    setSelectedTopicId,
    setActiveSection,
  } = useAcademic();

  const [selectedSemId, setSelectedSemId] = useState<string>(
    () => semesters[0]?.id || '',
  );
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(
    () => new Set(subjects.map((s) => s.id)),
  );
  const [expandedUnits, setExpandedUnits] = useState<Set<string>>(
    () => new Set(units.map((u) => u.id)),
  );

  const [showYearModal, setShowYearModal] = useState(false);
  const [yearNameInput, setYearNameInput] = useState('');
  const [semNameInput, setSemNameInput] = useState('');

  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subColor, setSubColor] = useState(SUBJECT_COLORS[0]);
  const [subImportance, setSubImportance] = useState(4);

  const [addingUnitForSub, setAddingUnitForSub] = useState<string | null>(null);
  const [newUnitName, setNewUnitName] = useState('');
  const [addingChapterForUnit, setAddingChapterForUnit] = useState<string | null>(null);
  const [newChapterName, setNewChapterName] = useState('');
  const [addingTopicForChapter, setAddingTopicForChapter] = useState<string | null>(null);
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicEst, setNewTopicEst] = useState(45);
  const [newTopicImp, setNewTopicImp] = useState(3);
  const [newTopicWeight] = useState(5);

  const [editingTopic, setEditingTopic] = useState<Topic | null>(null);
  const [depTargetId, setDepTargetId] = useState('');
  const [depType, setDepType] = useState<RelationshipType>('Prerequisite');

  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [importDraft, setImportDraft] = useState<ParsedSubjectDraft | null>(null);
  const [importColor, setImportColor] = useState(SUBJECT_COLORS[1]);
  const [importError, setImportError] = useState<string | null>(null);
  const [importingBusy, setImportingBusy] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'subject' | 'unit' | 'chapter' | 'topic';
    id: string;
    label: string;
  } | null>(null);

  const activeSemesterId = selectedSemId || semesters[0]?.id || '';
  const visibleSubjects = useMemo(() => {
    if (!activeSemesterId) return subjects;
    return subjects.filter((s) => s.semesterId === activeSemesterId);
  }, [subjects, activeSemesterId]);

  const overallCoverage = useMemo(() => computeCoverage(topics), [topics]);
  const semesterTopics = useMemo(() => {
    const subIds = new Set(visibleSubjects.map((s) => s.id));
    return topics.filter((t) => subIds.has(t.subjectId));
  }, [topics, visibleSubjects]);
  const semesterCoverage = useMemo(() => computeCoverage(semesterTopics), [semesterTopics]);

  const toggleSet = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await extractRawTextFromFile(file);
      setImportText(text);
      setImportDraft(parseSyllabusText(text, file.name.replace(/\.[^.]+$/, '')));
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to read document.');
    }
  };

  const handleMoveTopic = async (chapterId: string, topicId: string, dir: -1 | 1) => {
    const chTopics = topics
      .filter((t) => t.chapterId === chapterId)
      .sort((a, b) => a.position - b.position);
    const idx = chTopics.findIndex((t) => t.id === topicId);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= chTopics.length) return;
    const ids = chTopics.map((t) => t.id);
    [ids[idx], ids[swapIdx]] = [ids[swapIdx], ids[idx]];
    await reorderTopics(ids);
  };

  const executeConfirmDelete = async () => {
    if (!confirmDelete) return;
    if (confirmDelete.kind === 'subject') await deleteSubject(confirmDelete.id);
    if (confirmDelete.kind === 'unit') await deleteUnit(confirmDelete.id);
    if (confirmDelete.kind === 'chapter') await deleteChapter(confirmDelete.id);
    if (confirmDelete.kind === 'topic') await deleteTopic(confirmDelete.id);
    setConfirmDelete(null);
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-6 lg:px-10 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-white">My Syllabus</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Academic years, semesters, subjects, units, chapters, and concept topics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowYearModal(true)}
              className="px-3 py-1.5 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-xs text-zinc-300 whitespace-nowrap"
            >
              + Term
            </button>
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="px-3 py-1.5 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-xs text-zinc-200 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-zinc-400" />
              <span>Import Syllabus</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSubjectForm(true)}
              className="px-3.5 py-1.5 rounded-md bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Subject</span>
            </button>
          </div>
        </div>

        {/* Unboxed KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-white/[0.06] divide-y sm:divide-y-0 sm:divide-x divide-white/[0.06] py-5">
          <div className="pr-4 py-1">
            <div className="text-xs text-zinc-500">Overall Coverage</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-mono font-semibold text-white">
                {overallCoverage.percentage}%
              </span>
              <span className="text-xs font-mono text-zinc-500">
                {overallCoverage.completedTopics}/{overallCoverage.totalTopics}
              </span>
            </div>
          </div>

          <div className="sm:px-6 py-1">
            <div className="text-xs text-zinc-500">Active Semester</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-mono font-semibold text-zinc-100">
                {semesterCoverage.percentage}%
              </span>
              <span className="text-xs font-mono text-zinc-500">
                weighted {semesterCoverage.weightedPercentage}%
              </span>
            </div>
          </div>

          <div className="sm:px-6 py-1">
            <div className="text-xs text-zinc-500">Verified Mastery</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-mono font-semibold text-violet-300">
                {overallCoverage.masteredTopics}
              </span>
              <span className="text-xs text-zinc-500">topics</span>
            </div>
          </div>

          <div className="sm:pl-6 py-1">
            <div className="text-xs text-zinc-500">Remaining Workload</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-mono font-semibold text-zinc-100">
                {(overallCoverage.estimatedRemainingMinutes / 60).toFixed(1)}h
              </span>
              <span className="text-xs font-mono text-zinc-500">
                conf {overallCoverage.averageConfidence}/5
              </span>
            </div>
          </div>
        </div>

        {/* Semester Tabs */}
        {semesters.length > 0 && (
          <div className="flex flex-wrap items-center gap-4 border-b border-white/[0.06] pb-3 text-xs">
            <span className="text-zinc-500">Term:</span>
            {semesters.map((sem) => {
              const yr = academicYears.find((y) => y.id === sem.academicYearId);
              const active = activeSemesterId === sem.id;
              return (
                <button
                  key={sem.id}
                  type="button"
                  onClick={() => setSelectedSemId(sem.id)}
                  className={`pb-1 transition-colors whitespace-nowrap ${
                    active
                      ? 'text-white font-medium border-b border-white'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {yr ? `${yr.name} · ` : ''}
                  {sem.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Inline Subject Creation */}
        {showSubjectForm && (
          <div className="border-b border-white/[0.08] pb-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-white">New Subject</h3>
              <button
                type="button"
                onClick={() => setShowSubjectForm(false)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="Subject name (e.g. Quantum Mechanics)"
                className="md:col-span-2 px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white"
              />
              <input
                type="text"
                value={subCode}
                onChange={(e) => setSubCode(e.target.value)}
                placeholder="Code (PH301)"
                className="px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white"
              />
              <select
                value={subImportance}
                onChange={(e) => setSubImportance(Number(e.target.value))}
                className="px-3 py-2 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
              >
                {[1, 2, 3, 4, 5].map((i) => (
                  <option key={i} value={i}>
                    Importance {i}/5
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500">Accent:</span>
                {SUBJECT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSubColor(c)}
                    className={`w-4 h-4 rounded-full border ${
                      subColor === c ? 'border-white scale-110' : 'border-transparent opacity-60'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!subName.trim()) return;
                  let targetSem = activeSemesterId;
                  if (!targetSem) {
                    const ayId = await createAcademicYear('2026–2027', '2026-09-01', '2027-05-30');
                    targetSem = await createSemester(ayId, 'Semester 1');
                  }
                  const newId = await createSubject({
                    semesterId: targetSem,
                    name: subName.trim(),
                    code: subCode.trim() || 'CRS',
                    color: subColor,
                    description: '',
                    importance: subImportance,
                  });
                  setExpandedSubjects((prev) => new Set(prev).add(newId));
                  setSubName('');
                  setSubCode('');
                  setShowSubjectForm(false);
                }}
                className="px-4 py-1.5 rounded-md bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950"
              >
                Save Subject
              </button>
            </div>
          </div>
        )}

        {/* Unboxed Hierarchical Tree */}
        {visibleSubjects.length === 0 ? (
          <div className="py-16 text-center space-y-2 border-b border-white/[0.06]">
            <div className="text-sm font-medium text-white">No subjects in this semester</div>
            <p className="text-xs text-zinc-500">
              Create a subject or import a syllabus document to build your curriculum.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.07]">
            {visibleSubjects.map((subject) => {
              const subTopics = topics.filter((t) => t.subjectId === subject.id);
              const subCov = computeCoverage(subTopics);
              const subUnits = units.filter((u) => u.subjectId === subject.id);
              const isExpanded = expandedSubjects.has(subject.id);

              return (
                <section key={subject.id} className="py-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => toggleSet(setExpandedSubjects, subject.id)}
                      className="flex items-center gap-3 text-left min-w-0"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                      )}
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: subject.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          <span className="font-mono text-xs text-zinc-500 mr-2">
                            {subject.code}
                          </span>
                          {subject.name}
                        </div>
                        <div className="text-[11px] text-zinc-500 font-mono">
                          {subCov.completedTopics}/{subCov.totalTopics} topics · {subCov.percentage}% · Importance {subject.importance}/5
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setAddingUnitForSub(subject.id);
                          setExpandedSubjects((prev) => new Set(prev).add(subject.id));
                        }}
                        className="text-xs text-zinc-400 hover:text-white flex items-center gap-1"
                      >
                        <FolderPlus className="w-3.5 h-3.5" />
                        <span>Add Unit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            kind: 'subject',
                            id: subject.id,
                            label: subject.name,
                          })
                        }
                        className="p-1 text-zinc-600 hover:text-rose-400"
                        aria-label={`Delete ${subject.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pl-6 space-y-4">
                      {addingUnitForSub === subject.id && (
                        <div className="flex items-center gap-2 border-b border-white/[0.08] pb-2">
                          <input
                            type="text"
                            value={newUnitName}
                            onChange={(e) => setNewUnitName(e.target.value)}
                            placeholder="Unit name (e.g. Unit 3 · Dynamic Programming)"
                            className="flex-1 bg-transparent text-xs text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (!newUnitName.trim()) return;
                              const uId = await createUnit(subject.id, newUnitName.trim());
                              setExpandedUnits((prev) => new Set(prev).add(uId));
                              setNewUnitName('');
                              setAddingUnitForSub(null);
                            }}
                            className="px-3 py-1 rounded bg-zinc-100 text-xs font-medium text-zinc-950"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddingUnitForSub(null)}
                            className="p-1 text-zinc-500 hover:text-white"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {subUnits.length === 0 ? (
                        <div className="text-xs text-zinc-500">
                          No units yet. Add a unit to organize chapters and topics.
                        </div>
                      ) : (
                        subUnits.map((unit) => {
                          const uTopics = subTopics.filter((t) => t.unitId === unit.id);
                          const uCov = computeCoverage(uTopics);
                          const uChapters = chapters.filter((c) => c.unitId === unit.id);
                          const uExpanded = expandedUnits.has(unit.id);

                          return (
                            <div key={unit.id} className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2 py-1">
                                <button
                                  type="button"
                                  onClick={() => toggleSet(setExpandedUnits, unit.id)}
                                  className="flex items-center gap-2 text-left"
                                >
                                  {uExpanded ? (
                                    <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
                                  )}
                                  <span className="text-xs font-medium text-zinc-200">
                                    {unit.name}
                                  </span>
                                  <span className="text-[11px] font-mono text-zinc-500">
                                    · {uCov.percentage}% ({uCov.completedTopics}/{uCov.totalTopics})
                                  </span>
                                </button>
                                <div className="flex items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAddingChapterForUnit(unit.id);
                                      setExpandedUnits((prev) => new Set(prev).add(unit.id));
                                    }}
                                    className="text-[11px] text-zinc-400 hover:text-white"
                                  >
                                    + Chapter
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDelete({
                                        kind: 'unit',
                                        id: unit.id,
                                        label: unit.name,
                                      })
                                    }
                                    className="p-1 text-zinc-600 hover:text-rose-400"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>

                              {uExpanded && (
                                <div className="pl-5 space-y-3 border-l border-white/[0.06]">
                                  {addingChapterForUnit === unit.id && (
                                    <div className="flex items-center gap-2 border-b border-white/[0.08] pb-2">
                                      <input
                                        type="text"
                                        value={newChapterName}
                                        onChange={(e) => setNewChapterName(e.target.value)}
                                        placeholder="Chapter heading..."
                                        className="flex-1 bg-transparent text-xs text-white focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          if (!newChapterName.trim()) return;
                                          await createChapter(unit.id, subject.id, newChapterName.trim());
                                          setNewChapterName('');
                                          setAddingChapterForUnit(null);
                                        }}
                                        className="px-2.5 py-1 rounded bg-zinc-100 text-xs font-medium text-zinc-950"
                                      >
                                        Add
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setAddingChapterForUnit(null)}
                                        className="p-1 text-zinc-500"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  )}

                                  {uChapters.map((chapter) => {
                                    const chTopics = uTopics
                                      .filter((t) => t.chapterId === chapter.id)
                                      .sort((a, b) => a.position - b.position);

                                    return (
                                      <div key={chapter.id} className="space-y-1.5">
                                        <div className="flex items-center justify-between text-xs text-zinc-400">
                                          <span className="font-medium text-zinc-300">{chapter.name}</span>
                                          <div className="flex items-center gap-2.5">
                                            <button
                                              type="button"
                                              onClick={() => setAddingTopicForChapter(chapter.id)}
                                              className="text-[11px] text-zinc-400 hover:text-white"
                                            >
                                              + Topic
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setConfirmDelete({
                                                  kind: 'chapter',
                                                  id: chapter.id,
                                                  label: chapter.name,
                                                })
                                              }
                                              className="text-zinc-600 hover:text-rose-400"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </button>
                                          </div>
                                        </div>

                                        {addingTopicForChapter === chapter.id && (
                                          <div className="grid grid-cols-1 md:grid-cols-6 gap-2 py-2 border-y border-white/[0.06]">
                                            <input
                                              type="text"
                                              value={newTopicTitle}
                                              onChange={(e) => setNewTopicTitle(e.target.value)}
                                              placeholder="Topic title..."
                                              className="md:col-span-3 px-2.5 py-1.5 rounded bg-white/[0.03] border border-white/[0.08] text-xs text-white"
                                            />
                                            <input
                                              type="number"
                                              min={10}
                                              max={480}
                                              value={newTopicEst}
                                              onChange={(e) => setNewTopicEst(Number(e.target.value))}
                                              className="px-2.5 py-1.5 rounded bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white"
                                              title="Estimated minutes"
                                            />
                                            <select
                                              value={newTopicImp}
                                              onChange={(e) => setNewTopicImp(Number(e.target.value))}
                                              className="px-2 py-1.5 rounded bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
                                            >
                                              {[1, 2, 3, 4, 5].map((i) => (
                                                <option key={i} value={i}>
                                                  Imp {i}
                                                </option>
                                              ))}
                                            </select>
                                            <div className="flex items-center gap-1.5">
                                              <button
                                                type="button"
                                                onClick={async () => {
                                                  if (!newTopicTitle.trim()) return;
                                                  await createTopic({
                                                    subjectId: subject.id,
                                                    unitId: unit.id,
                                                    chapterId: chapter.id,
                                                    title: newTopicTitle.trim(),
                                                    estimatedMinutes: newTopicEst,
                                                    importance: newTopicImp,
                                                    examWeightage: newTopicWeight,
                                                  });
                                                  setNewTopicTitle('');
                                                  setAddingTopicForChapter(null);
                                                }}
                                                className="flex-1 px-2.5 py-1.5 rounded bg-zinc-100 text-xs font-medium text-zinc-950"
                                              >
                                                Add
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setAddingTopicForChapter(null)}
                                                className="p-1.5 text-zinc-500"
                                              >
                                                <X className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          </div>
                                        )}

                                        <div className="divide-y divide-white/[0.04]">
                                          {chTopics.map((topic, tIdx) => {
                                            const vState = getTopicVisualState(topic);
                                            const meta = TOPIC_STATE_META[vState];
                                            return (
                                              <div
                                                key={topic.id}
                                                className="py-2 px-2 -mx-2 rounded-md flex flex-wrap items-center justify-between gap-3 hover:bg-white/[0.025] transition-colors"
                                              >
                                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                                  <span
                                                    className="w-2 h-2 rounded-full shrink-0"
                                                    style={{ backgroundColor: meta.color }}
                                                  />
                                                  <div className="min-w-0">
                                                    <div className="text-xs font-medium text-zinc-100 truncate">
                                                      {topic.title}
                                                    </div>
                                                    <div className="text-[11px] font-mono text-zinc-500">
                                                      {meta.label} · Conf {topic.confidence}/5 · {topic.actualMinutes}/{topic.estimatedMinutes}m · Weight {topic.examWeightage}%
                                                    </div>
                                                  </div>
                                                </div>

                                                <div className="flex items-center gap-1.5 shrink-0">
                                                  <select
                                                    value={topic.status}
                                                    onChange={(e) =>
                                                      updateTopic(topic.id, {
                                                        status: e.target.value as TopicStatus,
                                                      })
                                                    }
                                                    className="px-2 py-1 rounded bg-[#141418] border border-white/[0.08] text-[11px] text-zinc-200"
                                                  >
                                                    <option value="not_started">Not Started</option>
                                                    <option value="learning">Learning</option>
                                                    <option value="completed">Completed</option>
                                                    <option value="needs_revision">Needs Revision</option>
                                                  </select>

                                                  <button
                                                    type="button"
                                                    disabled={tIdx === 0}
                                                    onClick={() => handleMoveTopic(chapter.id, topic.id, -1)}
                                                    className="p-1 text-zinc-500 hover:text-white disabled:opacity-20"
                                                  >
                                                    <ArrowUp className="w-3.5 h-3.5" />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    disabled={tIdx === chTopics.length - 1}
                                                    onClick={() => handleMoveTopic(chapter.id, topic.id, 1)}
                                                    className="p-1 text-zinc-500 hover:text-white disabled:opacity-20"
                                                  >
                                                    <ArrowDown className="w-3.5 h-3.5" />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => setEditingTopic(topic)}
                                                    className="p-1 text-zinc-500 hover:text-white"
                                                  >
                                                    <Edit3 className="w-3.5 h-3.5" />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      setSelectedTopicId(topic.id);
                                                      setActiveSection('universe');
                                                    }}
                                                    className="p-1 text-zinc-500 hover:text-white"
                                                    title="Locate in Universe"
                                                  >
                                                    <Orbit className="w-3.5 h-3.5" />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setConfirmDelete({
                                                        kind: 'topic',
                                                        id: topic.id,
                                                        label: topic.title,
                                                      })
                                                    }
                                                    className="p-1 text-zinc-600 hover:text-rose-400"
                                                  >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                  </button>
                                                </div>
                                              </div>
                                            );
                                          })}
                                          {chTopics.length === 0 && (
                                            <div className="py-1.5 text-[11px] text-zinc-600">
                                              No topics in this chapter.
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Academic Year & Semester Modal */}
      {showYearModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111114] border border-white/[0.1] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Add Academic Term</h3>
              <button type="button" onClick={() => setShowYearModal(false)} className="text-zinc-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Academic Year</label>
                <input
                  type="text"
                  value={yearNameInput}
                  onChange={(e) => setYearNameInput(e.target.value)}
                  placeholder="e.g. 2027–2028 Academic Year"
                  className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Semester Name</label>
                <input
                  type="text"
                  value={semNameInput}
                  onChange={(e) => setSemNameInput(e.target.value)}
                  placeholder="e.g. Semester 4 · Spring"
                  className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowYearModal(false)}
                className="px-3.5 py-2 text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!semNameInput.trim()) return;
                  let ayId = academicYears[0]?.id;
                  if (yearNameInput.trim() || !ayId) {
                    ayId = await createAcademicYear(
                      yearNameInput.trim() || '2026–2027 Academic Year',
                      '2026-09-01',
                      '2027-05-30',
                    );
                  }
                  const sId = await createSemester(ayId, semNameInput.trim());
                  setSelectedSemId(sId);
                  setYearNameInput('');
                  setSemNameInput('');
                  setShowYearModal(false);
                }}
                className="px-4 py-2 rounded-md bg-zinc-100 text-xs font-semibold text-zinc-950"
              >
                Create Term
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Topic Edit Modal */}
      {editingTopic && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#111114] border border-white/[0.1] rounded-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Edit Topic Details</h3>
              <button type="button" onClick={() => setEditingTopic(null)} className="text-zinc-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Topic Title</label>
                <input
                  type="text"
                  value={editingTopic.title}
                  onChange={(e) => setEditingTopic({ ...editingTopic, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editingTopic.description}
                  onChange={(e) =>
                    setEditingTopic({ ...editingTopic, description: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Est. Minutes</label>
                  <input
                    type="number"
                    min={5}
                    value={editingTopic.estimatedMinutes}
                    onChange={(e) =>
                      setEditingTopic({
                        ...editingTopic,
                        estimatedMinutes: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Importance (1–5)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={editingTopic.importance}
                    onChange={(e) =>
                      setEditingTopic({
                        ...editingTopic,
                        importance: Math.min(5, Math.max(1, Number(e.target.value))),
                      })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Exam Weight %</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={editingTopic.examWeightage}
                    onChange={(e) =>
                      setEditingTopic({
                        ...editingTopic,
                        examWeightage: Math.min(100, Math.max(1, Number(e.target.value))),
                      })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.06] space-y-2">
                <div className="text-xs font-medium text-white flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Concept Relationships</span>
                </div>
                <div className="divide-y divide-white/[0.05]">
                  {dependencies
                    .filter(
                      (d) =>
                        d.sourceTopicId === editingTopic.id ||
                        d.targetTopicId === editingTopic.id,
                    )
                    .map((dep) => {
                      const otherId =
                        dep.sourceTopicId === editingTopic.id
                          ? dep.targetTopicId
                          : dep.sourceTopicId;
                      const other = topics.find((t) => t.id === otherId);
                      return (
                        <div
                          key={dep.id}
                          className="flex items-center justify-between py-1.5 text-xs"
                        >
                          <span className="text-zinc-300 truncate">
                            {dep.sourceTopicId === editingTopic.id ? 'Outgoing' : 'Incoming'} ·{' '}
                            {dep.relationshipType} · {other?.title || otherId}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeDependency(dep.id)}
                            className="text-zinc-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                </div>
                <div className="flex gap-2">
                  <select
                    value={depType}
                    onChange={(e) => setDepType(e.target.value as RelationshipType)}
                    className="px-2 py-1.5 rounded bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
                  >
                    <option value="Prerequisite">Prerequisite</option>
                    <option value="Builds on">Builds on</option>
                    <option value="Related to">Related to</option>
                    <option value="Part of">Part of</option>
                    <option value="Applied in">Applied in</option>
                  </select>
                  <select
                    value={depTargetId}
                    onChange={(e) => setDepTargetId(e.target.value)}
                    className="flex-1 px-2 py-1.5 rounded bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
                  >
                    <option value="">Select linked topic...</option>
                    {topics
                      .filter((t) => t.id !== editingTopic.id)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!depTargetId}
                    onClick={async () => {
                      if (!depTargetId) return;
                      await addDependency(editingTopic.id, depTargetId, depType);
                      setDepTargetId('');
                    }}
                    className="px-3 py-1.5 rounded bg-white/[0.08] hover:bg-white/[0.15] text-xs text-white disabled:opacity-40"
                  >
                    Link
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => setEditingTopic(null)}
                className="px-3.5 py-2 text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await updateTopic(editingTopic.id, {
                    title: editingTopic.title,
                    description: editingTopic.description,
                    estimatedMinutes: editingTopic.estimatedMinutes,
                    importance: editingTopic.importance,
                    examWeightage: editingTopic.examWeightage,
                  });
                  setEditingTopic(null);
                }}
                className="px-4 py-2 rounded-md bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Syllabus Importer Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl bg-[#111114] border border-white/[0.1] rounded-lg flex flex-col max-h-[90vh] overflow-hidden">
            <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Local Syllabus Importer
                </h3>
                <p className="text-xs text-zinc-400">
                  Extracts subjects, units, chapters, and topics locally from PDF, DOCX, TXT, or pasted text.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-md border border-dashed border-white/[0.12] hover:border-white/30 cursor-pointer text-xs text-zinc-300">
                  <Upload className="w-4 h-4 text-zinc-400" />
                  <span>Select PDF, DOCX, or TXT File</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>

                <textarea
                  rows={12}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={`Course: EE304 Signals & Systems\nUnit 1: Continuous-Time Signals\nChapter 1: Signal Properties\n- Impulse and Step Signals\n- Linear Time-Invariant Systems`}
                  className="w-full p-3 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-zinc-200 focus:outline-none focus:border-white/25"
                />

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setImportError(null);
                      if (!importText.trim()) {
                        setImportError('Paste or upload syllabus content first.');
                        return;
                      }
                      setImportDraft(parseSyllabusText(importText));
                    }}
                    className="px-4 py-2 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Parse Text</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    {SUBJECT_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setImportColor(c)}
                        className={`w-4 h-4 rounded-full border ${
                          importColor === c ? 'border-white scale-110' : 'border-transparent opacity-60'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                {importError && <p className="text-xs text-rose-400">{importError}</p>}
              </div>

              <div className="border-l border-white/[0.06] pl-6 overflow-y-auto max-h-[420px] space-y-4">
                <div className="text-xs font-semibold text-white">Review Extracted Hierarchy</div>
                {!importDraft ? (
                  <div className="text-xs text-zinc-500 py-14">
                    Upload a document or click "Parse Text" to inspect and edit extracted items before saving.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={importDraft.subjectCode}
                        onChange={(e) =>
                          setImportDraft({ ...importDraft, subjectCode: e.target.value })
                        }
                        className="px-2.5 py-1.5 rounded bg-white/[0.04] border border-white/[0.08] text-xs font-mono text-zinc-200"
                        placeholder="Code"
                      />
                      <input
                        type="text"
                        value={importDraft.subjectName}
                        onChange={(e) =>
                          setImportDraft({ ...importDraft, subjectName: e.target.value })
                        }
                        className="col-span-2 px-2.5 py-1.5 rounded bg-white/[0.04] border border-white/[0.08] text-xs font-medium text-white"
                        placeholder="Subject Name"
                      />
                    </div>

                    {importDraft.units.map((u, uIdx) => (
                      <div key={u.id} className="border-t border-white/[0.06] pt-2.5 space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={u.name}
                            onChange={(e) => {
                              const next = { ...importDraft };
                              next.units[uIdx].name = e.target.value;
                              setImportDraft(next);
                            }}
                            className="flex-1 bg-transparent text-xs font-medium text-zinc-100 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setImportDraft({
                                ...importDraft,
                                units: importDraft.units.filter((_, i) => i !== uIdx),
                              });
                            }}
                            className="text-zinc-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {u.chapters.map((c, cIdx) => (
                          <div key={c.id} className="pl-3 space-y-1.5 border-l border-white/[0.06]">
                            <input
                              type="text"
                              value={c.name}
                              onChange={(e) => {
                                const next = { ...importDraft };
                                next.units[uIdx].chapters[cIdx].name = e.target.value;
                                setImportDraft(next);
                              }}
                              className="w-full bg-transparent text-[11px] font-medium text-zinc-400 focus:outline-none"
                            />
                            {c.topics.map((t, tIdx) => (
                              <div key={t.id} className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={t.title}
                                  onChange={(e) => {
                                    const next = { ...importDraft };
                                    next.units[uIdx].chapters[cIdx].topics[tIdx].title =
                                      e.target.value;
                                    setImportDraft(next);
                                  }}
                                  className="flex-1 px-2 py-1 rounded bg-white/[0.03] border border-white/[0.06] text-[11px] text-zinc-200"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = { ...importDraft };
                                    next.units[uIdx].chapters[cIdx].topics = c.topics.filter(
                                      (_, i) => i !== tIdx,
                                    );
                                    setImportDraft(next);
                                  }}
                                  className="text-zinc-600 hover:text-rose-400"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-white/[0.06] flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!importDraft || importDraft.units.length === 0 || importingBusy}
                onClick={async () => {
                  if (!importDraft) return;
                  setImportingBusy(true);
                  try {
                    let targetSem = activeSemesterId;
                    if (!targetSem) {
                      const ayId = await createAcademicYear(
                        '2026–2027',
                        '2026-09-01',
                        '2027-05-30',
                      );
                      targetSem = await createSemester(ayId, 'Semester 1');
                    }
                    const newSubId = await importParsedSyllabus(
                      targetSem,
                      importDraft,
                      importColor,
                    );
                    setExpandedSubjects((prev) => new Set(prev).add(newSubId));
                    setShowImportModal(false);
                    setImportText('');
                    setImportDraft(null);
                  } finally {
                    setImportingBusy(false);
                  }
                }}
                className="px-5 py-2 rounded-md bg-zinc-100 hover:bg-white disabled:opacity-40 text-zinc-950 text-xs font-semibold flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{importingBusy ? 'Saving...' : 'Save to Syllabus'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#111114] border border-white/[0.1] rounded-lg p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">Confirm Deletion</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Delete <span className="text-white font-medium">{confirmDelete.label}</span>? Nested items and connected knowledge graph links will also be removed.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-3.5 py-2 text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmDelete}
                className="px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-500 text-xs font-medium text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
