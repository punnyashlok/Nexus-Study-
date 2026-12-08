import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Plus,
  RefreshCw,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { useAcademic } from '@/src/context/AcademicContext';
import { isTopicMastered } from '@/src/lib/academicEngine';
import type { RevisionResponse } from '@/src/types/academic';

type RevisionTab = 'queue' | 'flashcards' | 'history';

export const RevisionCentreView: React.FC = () => {
  const {
    subjects,
    topics,
    revisions,
    flashcards,
    revisionFocusTopicId,
    recordTopicRevision,
    createFlashcard,
    reviewFlashcard,
    deleteFlashcard,
  } = useAcademic();

  const [tab, setTab] = useState<RevisionTab>('queue');
  const [activeRecallTopicId, setActiveRecallTopicId] = useState<string | null>(
    revisionFocusTopicId,
  );
  const [showAnswer, setShowAnswer] = useState(false);
  const [activeCardIndex, setActiveCardIndex] = useState(0);

  const [showCardModal, setShowCardModal] = useState(false);
  const [cardTopicId, setCardTopicId] = useState(topics[0]?.id || '');
  const [cardQuestion, setCardQuestion] = useState('');
  const [cardAnswer, setCardAnswer] = useState('');
  const [cardFilterDueOnly, setCardFilterDueOnly] = useState(true);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const topicMap = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);

  const now = Date.now();

  const dueOrOverdueTopics = useMemo(() => {
    return topics
      .filter(
        (t) =>
          t.status === 'needs_revision' ||
          (t.nextRevisionAt && new Date(t.nextRevisionAt).getTime() <= now),
      )
      .sort((a, b) => {
        const aTime = a.nextRevisionAt ? new Date(a.nextRevisionAt).getTime() : 0;
        const bTime = b.nextRevisionAt ? new Date(b.nextRevisionAt).getTime() : 0;
        return aTime - bTime;
      });
  }, [topics, now]);

  const forgottenTopics = useMemo(() => {
    return topics.filter((t) => {
      const overdueDays = t.nextRevisionAt
        ? (now - new Date(t.nextRevisionAt).getTime()) / (1000 * 60 * 60 * 24)
        : 0;
      return (
        (t.status === 'completed' || t.status === 'needs_revision') &&
        (overdueDays >= 3 || t.confidence <= 2)
      );
    });
  }, [topics, now]);

  const upcomingTopics = useMemo(() => {
    return topics
      .filter(
        (t) =>
          t.status !== 'needs_revision' &&
          t.nextRevisionAt &&
          new Date(t.nextRevisionAt).getTime() > now,
      )
      .sort(
        (a, b) =>
          new Date(a.nextRevisionAt!).getTime() - new Date(b.nextRevisionAt!).getTime(),
      );
  }, [topics, now]);

  const activeRecallTopic = useMemo(
    () =>
      topics.find((t) => t.id === activeRecallTopicId) ||
      dueOrOverdueTopics[0] ||
      null,
    [topics, activeRecallTopicId, dueOrOverdueTopics],
  );

  const visibleFlashcards = useMemo(() => {
    if (!cardFilterDueOnly) return flashcards;
    return flashcards.filter((c) => new Date(c.nextReviewAt).getTime() <= now);
  }, [flashcards, cardFilterDueOnly, now]);

  const currentFlashcard =
    visibleFlashcards[activeCardIndex % Math.max(1, visibleFlashcards.length)] || null;

  const dueFlashcardsCount = useMemo(
    () => flashcards.filter((c) => new Date(c.nextReviewAt).getTime() <= now).length,
    [flashcards, now],
  );

  const recallEffectiveness = useMemo(() => {
    if (revisions.length === 0) return 0;
    const success = revisions.filter((r) => r.response === 'good' || r.response === 'easy').length;
    return Math.round((success / revisions.length) * 100);
  }, [revisions]);

  const handleTopicReview = async (topicId: string, response: RevisionResponse) => {
    await recordTopicRevision(topicId, response);
    setActiveRecallTopicId(null);
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-6 lg:px-10 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-white">
              Revision &amp; Knowledge Retention
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              SM-2 spaced repetition engine, active recall flashcards, and memory decay detection.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setCardTopicId(topics[0]?.id || '');
              setShowCardModal(true);
            }}
            className="px-3.5 py-2 rounded-md bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950 flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Flashcard</span>
          </button>
        </div>

        {/* Unboxed Telemetry Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-white/[0.06] divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06]">
          <div className="py-4 lg:pr-6">
            <div className="text-xs text-zinc-500">Due / Overdue Topics</div>
            <div className="text-2xl font-mono font-medium text-amber-300 mt-1 tabular-nums">
              {dueOrOverdueTopics.length}
            </div>
          </div>
          <div className="py-4 lg:px-6">
            <div className="text-xs text-zinc-500">Due Flashcards</div>
            <div className="text-2xl font-mono font-medium text-zinc-100 mt-1 tabular-nums">
              {dueFlashcardsCount}
            </div>
          </div>
          <div className="py-4 lg:px-6">
            <div className="text-xs text-zinc-500">Retention Effectiveness</div>
            <div className="text-2xl font-mono font-medium text-emerald-400 mt-1 tabular-nums">
              {recallEffectiveness}%
            </div>
          </div>
          <div className="py-4 lg:pl-6">
            <div className="text-xs text-zinc-500">Mastered Topics</div>
            <div className="text-2xl font-mono font-medium text-zinc-100 mt-1 tabular-nums">
              {topics.filter(isTopicMastered).length}
            </div>
          </div>
        </div>

        {/* Minimal Underline Tabs */}
        <div className="flex items-center gap-6 border-b border-white/[0.06] text-[13px]">
          <button
            type="button"
            onClick={() => setTab('queue')}
            className={`pb-2.5 -mb-px transition-colors ${
              tab === 'queue'
                ? 'border-b-2 border-white text-white font-medium'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            SM-2 Queue ({dueOrOverdueTopics.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('flashcards')}
            className={`pb-2.5 -mb-px transition-colors ${
              tab === 'flashcards'
                ? 'border-b-2 border-white text-white font-medium'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Flashcards ({flashcards.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`pb-2.5 -mb-px transition-colors ${
              tab === 'history'
                ? 'border-b-2 border-white text-white font-medium'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            History ({revisions.length})
          </button>
        </div>

        {/* TAB 1: SM-2 TOPIC REVISION QUEUE */}
        {tab === 'queue' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Active Recall Area */}
            <div className="lg:col-span-2 space-y-8">
              {activeRecallTopic ? (
                <div className="space-y-6">
                  <div className="flex items-start justify-between gap-4 pb-5 border-b border-white/[0.06]">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{
                            backgroundColor:
                              subjectMap.get(activeRecallTopic.subjectId)?.color || '#A1A1AA',
                          }}
                        />
                        <span>
                          {subjectMap.get(activeRecallTopic.subjectId)?.code} ·{' '}
                          {subjectMap.get(activeRecallTopic.subjectId)?.name}
                        </span>
                      </div>
                      <h2 className="text-xl font-semibold text-white mt-1.5">
                        {activeRecallTopic.title}
                      </h2>
                    </div>
                    <div className="text-right text-[11px] font-mono text-zinc-500 tabular-nums">
                      <div>Interval {activeRecallTopic.intervalDays}d</div>
                      <div>Ease {activeRecallTopic.easeFactor}</div>
                    </div>
                  </div>

                  <div className="py-2 space-y-3">
                    <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                      Active Recall Prompt
                    </div>
                    <p className="text-sm text-zinc-300 leading-relaxed">
                      Recall the core definitions, invariants, derivations, and applications of{' '}
                      <span className="text-white font-medium">{activeRecallTopic.title}</span>{' '}
                      before revealing your stored notes.
                    </p>
                    {activeRecallTopic.notes && (
                      <details className="pt-2">
                        <summary className="text-xs text-zinc-300 hover:text-white cursor-pointer select-none">
                          Reveal Topic Notes &amp; Key Points
                        </summary>
                        <div className="mt-3 pl-3 border-l border-white/[0.1] text-xs text-zinc-400 whitespace-pre-wrap leading-relaxed">
                          {activeRecallTopic.notes}
                        </div>
                      </details>
                    )}
                  </div>

                  <div className="pt-4 border-t border-white/[0.06] space-y-3">
                    <div className="text-xs text-zinc-500">
                      Rate recall quality to schedule next SM-2 interval:
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleTopicReview(activeRecallTopic.id, 'again')}
                        className="px-3 py-2.5 rounded-md border border-rose-500/25 bg-rose-500/[0.06] hover:bg-rose-500/[0.12] text-xs font-medium text-rose-300 transition-colors"
                      >
                        Again (1d)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTopicReview(activeRecallTopic.id, 'difficult')}
                        className="px-3 py-2.5 rounded-md border border-amber-500/25 bg-amber-500/[0.06] hover:bg-amber-500/[0.12] text-xs font-medium text-amber-300 transition-colors"
                      >
                        Difficult
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTopicReview(activeRecallTopic.id, 'good')}
                        className="px-3 py-2.5 rounded-md border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-zinc-100 transition-colors"
                      >
                        Good
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTopicReview(activeRecallTopic.id, 'easy')}
                        className="px-3 py-2.5 rounded-md border border-emerald-500/25 bg-emerald-500/[0.06] hover:bg-emerald-500/[0.12] text-xs font-medium text-emerald-300 transition-colors"
                      >
                        Easy
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-12 border border-dashed border-white/[0.08] rounded-md text-center space-y-2">
                  <RefreshCw className="w-5 h-5 text-emerald-400 mx-auto" />
                  <div className="text-sm font-medium text-white">Revision Queue Clear</div>
                  <p className="text-xs text-zinc-500 max-w-md mx-auto">
                    No topics are overdue right now. Select any upcoming topic on the right to run a manual active recall check.
                  </p>
                </div>
              )}

              {/* Memory Decay Section */}
              {forgottenTopics.length > 0 && (
                <div className="pt-6 border-t border-white/[0.06] space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Memory Decay Detected ({forgottenTopics.length})</span>
                  </div>
                  <div className="divide-y divide-white/[0.05]">
                    {forgottenTopics.map((t) => (
                      <div
                        key={t.id}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="text-zinc-200 font-medium truncate">{t.title}</div>
                          <div className="text-[11px] font-mono text-zinc-500">
                            Confidence {t.confidence}/5 · Due{' '}
                            {t.nextRevisionAt ? t.nextRevisionAt.slice(0, 10) : 'Now'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveRecallTopicId(t.id)}
                          className="px-2.5 py-1 rounded-md border border-white/[0.08] hover:bg-white/[0.05] text-zinc-300 shrink-0"
                        >
                          Review
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Queue Column */}
            <div className="lg:border-l lg:border-white/[0.06] lg:pl-7 space-y-8">
              <div className="space-y-3">
                <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                  Due Queue ({dueOrOverdueTopics.length})
                </div>
                {dueOrOverdueTopics.length === 0 ? (
                  <div className="text-xs text-zinc-600">Nothing overdue.</div>
                ) : (
                  <div className="divide-y divide-white/[0.05] max-h-64 overflow-y-auto">
                    {dueOrOverdueTopics.map((t) => {
                      const active = activeRecallTopic?.id === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setActiveRecallTopicId(t.id)}
                          className={`w-full text-left py-2.5 px-2 -mx-2 rounded transition-colors text-xs ${
                            active
                              ? 'bg-white/[0.06] text-white'
                              : 'text-zinc-300 hover:bg-white/[0.03]'
                          }`}
                        >
                          <div className="font-medium truncate">{t.title}</div>
                          <div className="text-[11px] font-mono text-zinc-500 mt-0.5 tabular-nums">
                            Conf {t.confidence}/5 · Recalls {t.successfulRecalls}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-6 border-t border-white/[0.06] space-y-3">
                <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                  Upcoming Scheduled ({upcomingTopics.length})
                </div>
                {upcomingTopics.length === 0 ? (
                  <div className="text-xs text-zinc-600">No upcoming scheduled reviews.</div>
                ) : (
                  <div className="divide-y divide-white/[0.05] max-h-64 overflow-y-auto">
                    {upcomingTopics.slice(0, 10).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveRecallTopicId(t.id)}
                        className="w-full text-left py-2.5 px-2 -mx-2 rounded hover:bg-white/[0.03] text-xs flex items-center justify-between gap-2 transition-colors"
                      >
                        <span className="text-zinc-300 truncate">{t.title}</span>
                        <span className="font-mono text-[11px] text-zinc-500 shrink-0 tabular-nums">
                          {t.nextRevisionAt?.slice(0, 10)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: FLASHCARDS */}
        {tab === 'flashcards' && (
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setCardFilterDueOnly(true);
                    setActiveCardIndex(0);
                  }}
                  className={`px-3 py-1.5 rounded-md border transition-colors ${
                    cardFilterDueOnly
                      ? 'border-white/20 bg-white/[0.08] text-white'
                      : 'border-white/[0.06] text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  Due Only ({dueFlashcardsCount})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCardFilterDueOnly(false);
                    setActiveCardIndex(0);
                  }}
                  className={`px-3 py-1.5 rounded-md border transition-colors ${
                    !cardFilterDueOnly
                      ? 'border-white/20 bg-white/[0.08] text-white'
                      : 'border-white/[0.06] text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  All Cards ({flashcards.length})
                </button>
              </div>
            </div>

            {currentFlashcard ? (
              <div className="max-w-2xl border border-white/[0.08] bg-[#0D0D10] rounded-lg p-6 space-y-5">
                <div className="flex items-center justify-between text-xs text-zinc-500">
                  <span>
                    {topicMap.get(currentFlashcard.topicId)?.title || 'General'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {(activeCardIndex % visibleFlashcards.length) + 1} / {visibleFlashcards.length}
                  </span>
                </div>

                <div className="min-h-[130px] py-2 flex flex-col justify-center space-y-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-zinc-500 mb-1.5">
                      Question
                    </div>
                    <div className="text-base font-medium text-white leading-relaxed">
                      {currentFlashcard.question}
                    </div>
                  </div>

                  {showAnswer && (
                    <div className="pt-4 border-t border-white/[0.06] space-y-1.5">
                      <div className="text-[11px] uppercase tracking-wider text-emerald-400">
                        Answer
                      </div>
                      <div className="text-sm text-zinc-300 leading-relaxed">
                        {currentFlashcard.answer}
                      </div>
                    </div>
                  )}
                </div>

                {!showAnswer ? (
                  <button
                    type="button"
                    onClick={() => setShowAnswer(true)}
                    className="w-full py-2.5 rounded-md border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-zinc-100 flex items-center justify-center gap-2 transition-colors"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Reveal Answer</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {(['again', 'difficult', 'good', 'easy'] as RevisionResponse[]).map((resp) => (
                      <button
                        key={resp}
                        type="button"
                        onClick={async () => {
                          await reviewFlashcard(currentFlashcard.id, resp);
                          setShowAnswer(false);
                          setActiveCardIndex((i) => i + 1);
                        }}
                        className="py-2 rounded-md border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-xs font-medium text-zinc-200 capitalize transition-colors"
                      >
                        {resp}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-10 border border-dashed border-white/[0.08] rounded-md text-center text-xs text-zinc-500">
                No flashcards due in this filter. Create custom Q&amp;A cards or switch to All Cards.
              </div>
            )}

            {/* Flashcards List */}
            {flashcards.length > 0 && (
              <div className="pt-4 border-t border-white/[0.06]">
                <div className="text-[11px] uppercase tracking-wider text-zinc-500 mb-3">
                  Deck Inventory ({flashcards.length})
                </div>
                <div className="divide-y divide-white/[0.05]">
                  {flashcards.map((c) => (
                    <div
                      key={c.id}
                      className="py-3 flex items-center justify-between gap-4 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="text-zinc-200 font-medium truncate">{c.question}</div>
                        <div className="text-[11px] text-zinc-500 font-mono mt-0.5">
                          {topicMap.get(c.topicId)?.title || 'Topic'} · Next{' '}
                          {c.nextReviewAt.slice(0, 10)} · Ease {c.easeFactor}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteFlashcard(c.id)}
                        className="p-1.5 text-zinc-600 hover:text-rose-400 transition-colors"
                        title="Delete flashcard"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: REVISION HISTORY */}
        {tab === 'history' && (
          <div className="divide-y divide-white/[0.06]">
            {revisions.length === 0 ? (
              <div className="py-12 text-center text-xs text-zinc-500">
                No completed revisions recorded yet.
              </div>
            ) : (
              revisions.map((r) => (
                <div
                  key={r.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="text-zinc-200 font-medium">
                      {topicMap.get(r.topicId)?.title || r.topicId}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
                      {r.revisionDate.slice(0, 16).replace('T', ' ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-5 font-mono text-[11px] tabular-nums">
                    <span
                      className={`capitalize ${
                        r.response === 'again'
                          ? 'text-rose-400'
                          : r.response === 'difficult'
                          ? 'text-amber-300'
                          : r.response === 'easy'
                          ? 'text-emerald-400'
                          : 'text-zinc-200'
                      }`}
                    >
                      {r.response}
                    </span>
                    <span className="text-zinc-400">Interval {r.interval}d</span>
                    <span className="text-zinc-500">Ease {r.easeFactor}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Create Flashcard Modal */}
      {showCardModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111114] border border-white/[0.1] rounded-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Create Active-Recall Flashcard</h3>
              <button
                type="button"
                onClick={() => setShowCardModal(false)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <select
                value={cardTopicId}
                onChange={(e) => setCardTopicId(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none focus:border-white/25"
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#111114]">
                    {t.title}
                  </option>
                ))}
              </select>
              <textarea
                rows={3}
                value={cardQuestion}
                onChange={(e) => setCardQuestion(e.target.value)}
                placeholder="Question or prompt..."
                className="w-full p-3 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
              />
              <textarea
                rows={3}
                value={cardAnswer}
                onChange={(e) => setCardAnswer(e.target.value)}
                placeholder="Concise answer / key proof..."
                className="w-full p-3 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCardModal(false)}
                className="px-3.5 py-2 text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!cardTopicId || !cardQuestion.trim() || !cardAnswer.trim()) return;
                  await createFlashcard(cardTopicId, cardQuestion.trim(), cardAnswer.trim());
                  setCardQuestion('');
                  setCardAnswer('');
                  setShowCardModal(false);
                }}
                className="px-4 py-2 rounded-md bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950"
              >
                Save Flashcard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
