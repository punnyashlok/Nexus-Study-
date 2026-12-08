import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  FileText,
  Orbit,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAcademic } from '@/src/context/AcademicContext';
import {
  extractRawTextFromFile,
  parseSyllabusText,
  type ParsedSubjectDraft,
} from '@/src/lib/syllabusParser';
import type { AcademicLevel } from '@/src/types/academic';

const SUBJECT_PALETTE = [
  '#3B82F6',
  '#06B6D4',
  '#A78BFA',
  '#10B981',
  '#F59E0B',
  '#EC4899',
];

const ACADEMIC_LEVELS: AcademicLevel[] = [
  'University',
  'Engineering',
  'High School',
  'Competitive Exam',
];

export const OnboardingWizard: React.FC = () => {
  const { completeOnboardingCustom, loadDemoWorkspace } = useAcademic();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [studentName, setStudentName] = useState('');
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel>('University');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(120);
  const [yearName, setYearName] = useState('2026–2027 Academic Year');
  const [semesterName, setSemesterName] = useState('Semester 1');

  const [subjects, setSubjects] = useState<
    Array<{ name: string; code: string; color: string; importance: number }>
  >([
    { name: 'Data Structures & Algorithms', code: 'CS201', color: '#3B82F6', importance: 5 },
    { name: 'Linear Algebra', code: 'MA202', color: '#06B6D4', importance: 4 },
  ]);

  const [newSubName, setNewSubName] = useState('');
  const [newSubCode, setNewSubCode] = useState('');
  const [newSubColor, setNewSubColor] = useState(SUBJECT_PALETTE[2]);

  const [rawSyllabusText, setRawSyllabusText] = useState('');
  const [parsedDraft, setParsedDraft] = useState<ParsedSubjectDraft | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleAddSubject = () => {
    if (!newSubName.trim()) return;
    setSubjects((prev) => [
      ...prev,
      {
        name: newSubName.trim(),
        code: newSubCode.trim() || `CRS${prev.length + 101}`,
        color: newSubColor,
        importance: 4,
      },
    ]);
    setNewSubName('');
    setNewSubCode('');
    setNewSubColor(SUBJECT_PALETTE[(subjects.length + 1) % SUBJECT_PALETTE.length]);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    try {
      const text = await extractRawTextFromFile(file);
      setRawSyllabusText(text);
      const draft = parseSyllabusText(text, file.name.replace(/\.[^.]+$/, ''));
      setParsedDraft(draft);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Unable to parse document.');
    }
  };

  const handleParseText = () => {
    setParseError(null);
    if (!rawSyllabusText.trim()) {
      setParsedDraft(null);
      return;
    }
    setParsedDraft(parseSyllabusText(rawSyllabusText));
  };

  const handleFinish = async () => {
    setSubmitting(true);
    try {
      await completeOnboardingCustom({
        studentName: studentName.trim() || 'Scholar',
        academicLevel,
        yearName,
        semesterName,
        dailyGoalMinutes,
        subjects,
        importedDraft: parsedDraft,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadDemo = async () => {
    setSubmitting(true);
    try {
      await loadDemoWorkspace(studentName.trim() || 'Demo Scholar');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col justify-between p-6 lg:p-12">
      {/* Top Minimal Header */}
      <div className="max-w-3xl w-full mx-auto flex items-center justify-between border-b border-white/[0.06] pb-5">
        <div className="flex items-center gap-2.5">
          <Orbit className="w-4 h-4 text-zinc-100" />
          <span className="font-display text-sm font-semibold tracking-tight text-white">
            NEXUS STUDY
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono text-zinc-500">
          <span className={step === 1 ? 'text-zinc-100' : ''}>01 Profile</span>
          <span>/</span>
          <span className={step === 2 ? 'text-zinc-100' : ''}>02 Curriculum</span>
          <span>/</span>
          <span className={step === 3 ? 'text-zinc-100' : ''}>03 Import</span>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-3xl w-full mx-auto py-10 flex-1 flex flex-col justify-center">
        {step === 1 && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-12">
            <div className="lg:col-span-3 space-y-6">
              <div className="space-y-2">
                <h1 className="text-3xl font-semibold text-white">
                  Set up your study workspace
                </h1>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Map your curriculum, track conceptual prerequisites, and schedule spaced repetition locally in your browser.
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Name</label>
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.08] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
                  />
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Academic track</label>
                  <div className="grid grid-cols-2 gap-2">
                    {ACADEMIC_LEVELS.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setAcademicLevel(lvl)}
                        className={`px-3.5 py-2.5 rounded-lg border text-left text-xs transition-colors ${
                          academicLevel === lvl
                            ? 'border-white/30 bg-white/[0.08] text-white font-medium'
                            : 'border-white/[0.06] bg-transparent text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-2">
                    <span className="text-zinc-400">Daily study target</span>
                    <span className="font-mono text-zinc-200">{dailyGoalMinutes} min</span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={360}
                    step={15}
                    value={dailyGoalMinutes}
                    onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                    className="w-full accent-zinc-200"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 lg:border-l border-white/[0.06] lg:pl-8 flex flex-col justify-between space-y-6">
              <div className="space-y-2.5">
                <div className="text-xs font-mono text-zinc-400">Sample Workspace</div>
                <h2 className="text-base font-medium text-white">
                  Explore with a demo curriculum
                </h2>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Loads 4 computer science and math courses, 16 interconnected topics, flashcards, exam dates, and sample logs.
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={handleLoadDemo}
                className="w-full px-4 py-2.5 rounded-lg border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-zinc-100 text-xs font-medium transition-colors"
              >
                {submitting ? 'Loading...' : 'Load Demo Workspace'}
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-8">
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold text-white">Academic term &amp; subjects</h2>
              <p className="text-sm text-zinc-400">
                Subjects form the primary clusters in your Knowledge Universe.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Academic year</label>
                <input
                  type="text"
                  value={yearName}
                  onChange={(e) => setYearName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-sm text-white focus:outline-none focus:border-white/25"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Semester</label>
                <input
                  type="text"
                  value={semesterName}
                  onChange={(e) => setSemesterName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-sm text-white focus:outline-none focus:border-white/25"
                />
              </div>
            </div>

            <div className="border-t border-white/[0.06] pt-6 space-y-4">
              <div className="text-xs text-zinc-400">Subjects ({subjects.length})</div>
              <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
                {subjects.map((s, idx) => (
                  <div
                    key={`${s.code}_${idx}`}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="text-sm text-white truncate">{s.name}</span>
                      <span className="text-xs font-mono text-zinc-500">{s.code}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubjects((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-zinc-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <input
                  type="text"
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  placeholder="Subject name..."
                  className="flex-1 min-w-[200px] px-3.5 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-white/25"
                />
                <input
                  type="text"
                  value={newSubCode}
                  onChange={(e) => setNewSubCode(e.target.value)}
                  placeholder="Code"
                  className="w-24 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-white"
                />
                <div className="flex items-center gap-1.5">
                  {SUBJECT_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewSubColor(c)}
                      className={`w-4 h-4 rounded-full border ${
                        newSubColor === c ? 'border-white scale-110' : 'border-transparent opacity-60'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleAddSubject}
                  className="px-3.5 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs text-white flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold text-white">
                Import syllabus document (optional)
              </h2>
              <p className="text-sm text-zinc-400">
                Upload PDF, DOCX, or TXT, or paste outline text. Parsed locally in your browser.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="space-y-3">
                <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-dashed border-white/[0.12] hover:border-white/30 cursor-pointer text-xs text-zinc-300 transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose PDF, DOCX, or TXT</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <textarea
                  rows={8}
                  value={rawSyllabusText}
                  onChange={(e) => setRawSyllabusText(e.target.value)}
                  placeholder={`Course: CS302 Operating Systems\nUnit 1: Process Management\n- Process States\n- CPU Scheduling`}
                  className="w-full p-3.5 rounded-lg bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
                />

                <button
                  type="button"
                  onClick={handleParseText}
                  className="px-4 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-xs text-white flex items-center gap-2"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Parse Preview</span>
                </button>
                {parseError && <p className="text-xs text-rose-400">{parseError}</p>}
              </div>

              <div className="border-l border-white/[0.06] pl-6 max-h-72 overflow-y-auto space-y-3">
                <div className="text-xs font-medium text-zinc-300">Extracted preview</div>
                {!parsedDraft || parsedDraft.units.length === 0 ? (
                  <div className="text-xs text-zinc-500 py-8">
                    No document parsed yet. You can continue and add topics later in My Syllabus.
                  </div>
                ) : (
                  <div className="space-y-3 text-xs">
                    <div className="font-medium text-white">
                      {parsedDraft.subjectCode} · {parsedDraft.subjectName}
                    </div>
                    {parsedDraft.units.map((u) => (
                      <div key={u.id} className="space-y-1">
                        <div className="text-zinc-200">{u.name}</div>
                        {u.chapters.map((c) => (
                          <div key={c.id} className="pl-3 space-y-0.5 text-zinc-400">
                            <div>{c.name}</div>
                            {c.topics.map((t) => (
                              <div key={t.id} className="pl-3 text-zinc-500">
                                · {t.title}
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
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="max-w-3xl w-full mx-auto border-t border-white/[0.06] pt-5 flex items-center justify-between">
        <div>
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="px-3 py-2 text-xs text-zinc-400 hover:text-white"
            >
              Back
            </button>
          )}
        </div>

        {step < 3 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
            className="px-5 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold flex items-center gap-2"
          >
            <span>Continue</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={handleFinish}
            className="px-5 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold flex items-center gap-2"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{submitting ? 'Creating...' : 'Create Workspace'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
