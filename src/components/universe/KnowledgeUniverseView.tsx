import React, { Component, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Filter,
  GitBranch,
  Layers,
  Link2,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useAcademic } from '@/src/context/AcademicContext';
import {
  computeCoverage,
  computeDeterministicUniverseLayout,
  getTopicVisualState,
  isTopicMastered,
  TOPIC_STATE_META,
  type EffectiveVisualState,
} from '@/src/lib/academicEngine';
import { KnowledgeUniverse3D, isWebGLAvailable } from '@/src/components/universe/KnowledgeUniverse3D';
import { KnowledgeUniverse2D } from '@/src/components/universe/KnowledgeUniverse2D';
import type { RelationshipType, TopicStatus } from '@/src/types/academic';

class WebGLErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const RELATIONSHIP_OPTIONS: RelationshipType[] = [
  'Prerequisite',
  'Builds on',
  'Related to',
  'Part of',
  'Applied in',
];

export const KnowledgeUniverseView: React.FC = () => {
  const {
    semesters,
    subjects,
    units,
    chapters,
    topics,
    dependencies,
    exams,
    profile,
    selectedTopicId,
    setSelectedTopicId,
    selectedSubjectId,
    setSelectedSubjectId,
    recentlyCompletedTopicId,
    updateTopic,
    addDependency,
    removeDependency,
    startFocusForTopic,
    startRevisionForTopic,
    updatePreferences,
    setActiveSection,
  } = useAcademic();

  const [viewMode, setViewMode] = useState<'3d' | '2d'>(() =>
    isWebGLAvailable() ? '3d' : '2d',
  );
  const [webglLost, setWebglLost] = useState(false);

  const [filterSubjectId, setFilterSubjectId] = useState<string>('all');
  const [filterUnitId, setFilterUnitId] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<EffectiveVisualState | 'all'>('all');
  const [filterMinConfidence, setFilterMinConfidence] = useState<number>(0);
  const [graphSearch, setGraphSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [collapsedChapters, setCollapsedChapters] = useState<Set<string>>(new Set());

  const [cameraFocus, setCameraFocus] = useState<{
    position: [number, number, number];
    target: [number, number, number];
    nonce: number;
  } | null>(null);

  const [hoveredTopicId, setHoveredTopicId] = useState<string | null>(null);

  const [linkTargetId, setLinkTargetId] = useState('');
  const [linkType, setLinkType] = useState<RelationshipType>('Prerequisite');
  const [notesDraft, setNotesDraft] = useState('');

  const layout = useMemo(
    () =>
      computeDeterministicUniverseLayout(
        subjects,
        units,
        chapters,
        topics,
        dependencies,
      ),
    [subjects, units, chapters, topics, dependencies],
  );

  useEffect(() => {
    if (!selectedTopicId) return;
    const pos = layout.topicPositionMap.get(selectedTopicId);
    if (pos) {
      setCameraFocus({
        position: [pos[0] + 6, pos[1] + 5, pos[2] + 9],
        target: pos,
        nonce: Date.now(),
      });
    }
    const topic = topics.find((t) => t.id === selectedTopicId);
    if (topic) setNotesDraft(topic.notes || '');
  }, [selectedTopicId, layout.topicPositionMap, topics]);

  useEffect(() => {
    if (!selectedSubjectId) return;
    const subNode = layout.subjectNodes.find((s) => s.id === selectedSubjectId);
    if (subNode) {
      setCameraFocus({
        position: [subNode.position[0] + 10, subNode.position[1] + 9, subNode.position[2] + 14],
        target: subNode.position,
        nonce: Date.now(),
      });
    }
  }, [selectedSubjectId, layout.subjectNodes]);

  const availableUnits = useMemo(() => {
    if (filterSubjectId === 'all') return units;
    return units.filter((u) => u.subjectId === filterSubjectId);
  }, [units, filterSubjectId]);

  const visibleSubjectNodes = useMemo(() => {
    if (filterSubjectId === 'all') return layout.subjectNodes;
    return layout.subjectNodes.filter((s) => s.id === filterSubjectId);
  }, [layout.subjectNodes, filterSubjectId]);

  const visibleChapterClusters = useMemo(() => {
    return layout.chapterClusters.filter((c) => {
      if (filterSubjectId !== 'all' && c.subjectId !== filterSubjectId) return false;
      if (filterUnitId !== 'all' && c.chapter.unitId !== filterUnitId) return false;
      return true;
    });
  }, [layout.chapterClusters, filterSubjectId, filterUnitId]);

  const visibleTopicNodes = useMemo(() => {
    return layout.topicNodes.filter((n) => {
      if (filterSubjectId !== 'all' && n.topic.subjectId !== filterSubjectId) return false;
      if (filterUnitId !== 'all' && n.topic.unitId !== filterUnitId) return false;
      if (filterStatus !== 'all' && n.visualState !== filterStatus) return false;
      if (filterMinConfidence > 0 && n.topic.confidence < filterMinConfidence) return false;
      if (collapsedChapters.has(n.topic.chapterId)) return false;
      return true;
    });
  }, [
    layout.topicNodes,
    filterSubjectId,
    filterUnitId,
    filterStatus,
    filterMinConfidence,
    collapsedChapters,
  ]);

  const highlightedIds = useMemo(() => {
    const q = graphSearch.trim().toLowerCase();
    if (!q) return new Set<string>();
    return new Set(
      visibleTopicNodes
        .filter(
          (n) =>
            n.topic.title.toLowerCase().includes(q) ||
            n.topic.description.toLowerCase().includes(q),
        )
        .map((n) => n.id),
    );
  }, [graphSearch, visibleTopicNodes]);

  const selectedTopic = useMemo(
    () => topics.find((t) => t.id === selectedTopicId) || null,
    [topics, selectedTopicId],
  );
  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) || null,
    [subjects, selectedSubjectId],
  );

  const toggleChapter = (chapterId: string) => {
    setCollapsedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(chapterId)) next.delete(chapterId);
      else next.add(chapterId);
      return next;
    });
  };

  const resetCamera = () => {
    setSelectedSubjectId(null);
    setCameraFocus({ position: [0, 18, 42], target: [0, 0, 0], nonce: Date.now() });
  };

  const selectedTopicDeps = useMemo(() => {
    if (!selectedTopic) return { incoming: [], outgoing: [] };
    return {
      incoming: dependencies.filter((d) => d.targetTopicId === selectedTopic.id),
      outgoing: dependencies.filter((d) => d.sourceTopicId === selectedTopic.id),
    };
  }, [dependencies, selectedTopic]);

  const topicMap = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const chapterMap = useMemo(() => new Map(chapters.map((c) => [c.id, c])), [chapters]);

  const effectiveViewMode = webglLost ? '2d' : viewMode;

  return (
    <div className="w-full h-full relative overflow-hidden bg-[#070709]">
      {topics.length === 0 && subjects.length === 0 ? (
        <div className="w-full h-full flex items-center justify-center p-8">
          <div className="max-w-md text-center space-y-4">
            <h2 className="text-lg font-medium text-white">Knowledge Universe is Empty</h2>
            <p className="text-sm text-zinc-400">
              Add subjects and topics in My Syllabus or import a syllabus document to generate your 3D concept graph.
            </p>
            <button
              type="button"
              onClick={() => setActiveSection('syllabus')}
              className="px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950"
            >
              Open My Syllabus
            </button>
          </div>
        </div>
      ) : effectiveViewMode === '3d' ? (
        <WebGLErrorBoundary
          fallback={
            <KnowledgeUniverse2D
              layout={layout}
              visibleTopicNodes={visibleTopicNodes}
              visibleChapterClusters={visibleChapterClusters}
              visibleSubjectNodes={visibleSubjectNodes}
              collapsedChapters={collapsedChapters}
              dependencies={dependencies}
              selectedTopicId={selectedTopicId}
              hoveredTopicId={hoveredTopicId}
              highlightedIds={highlightedIds}
              showLabels={profile?.preferences.graphShowLabels ?? true}
              onSelectTopic={(id) => {
                setSelectedSubjectId(null);
                setSelectedTopicId(id);
              }}
              onHoverTopic={setHoveredTopicId}
              onSelectSubject={(id) => {
                setSelectedTopicId(null);
                setSelectedSubjectId(id);
              }}
              onToggleChapter={toggleChapter}
            />
          }
        >
          <KnowledgeUniverse3D
            layout={layout}
            visibleTopicNodes={visibleTopicNodes}
            visibleChapterClusters={visibleChapterClusters}
            visibleSubjectNodes={visibleSubjectNodes}
            collapsedChapters={collapsedChapters}
            dependencies={dependencies}
            selectedTopicId={selectedTopicId}
            hoveredTopicId={hoveredTopicId}
            recentlyCompletedTopicId={recentlyCompletedTopicId}
            highlightedIds={highlightedIds}
            showLabels={profile?.preferences.graphShowLabels ?? true}
            autoRotate={profile?.preferences.graphAutoRotate ?? false}
            cameraFocus={cameraFocus}
            onSelectTopic={(id) => {
              setSelectedSubjectId(null);
              setSelectedTopicId(id);
            }}
            onHoverTopic={setHoveredTopicId}
            onSelectSubject={(id) => {
              setSelectedTopicId(null);
              setSelectedSubjectId(id);
            }}
            onToggleChapter={toggleChapter}
            onWebGLContextLost={() => setWebglLost(true)}
          />
        </WebGLErrorBoundary>
      ) : (
        <KnowledgeUniverse2D
          layout={layout}
          visibleTopicNodes={visibleTopicNodes}
          visibleChapterClusters={visibleChapterClusters}
          visibleSubjectNodes={visibleSubjectNodes}
          collapsedChapters={collapsedChapters}
          dependencies={dependencies}
          selectedTopicId={selectedTopicId}
          hoveredTopicId={hoveredTopicId}
          highlightedIds={highlightedIds}
          showLabels={profile?.preferences.graphShowLabels ?? true}
          onSelectTopic={(id) => {
            setSelectedSubjectId(null);
            setSelectedTopicId(id);
          }}
          onHoverTopic={setHoveredTopicId}
          onSelectSubject={(id) => {
            setSelectedTopicId(null);
            setSelectedSubjectId(id);
          }}
          onToggleChapter={toggleChapter}
        />
      )}

      {/* Top-Left Quiet Telemetry & Filter Toggle */}
      <div className="absolute top-4 left-4 z-20 flex flex-col gap-2 max-w-[calc(100%-2rem)]">
        <div className="flex flex-wrap items-center gap-3 bg-[#0E0E11]/90 border border-white/[0.08] rounded-lg px-3.5 py-1.5">
          <span className="text-xs font-medium text-zinc-100 whitespace-nowrap">
            {semesters[0]?.name || 'Academic Universe'}
          </span>
          <span className="text-zinc-600">·</span>
          <span className="text-[11px] font-mono text-zinc-400 tabular-nums whitespace-nowrap">
            {visibleTopicNodes.length}/{topics.length} nodes · {dependencies.length} links
          </span>
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            className={`ml-1 px-2 py-0.5 rounded text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              filtersOpen
                ? 'bg-white/[0.12] text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Filter className="w-3 h-3" />
            <span>Filter</span>
          </button>
        </div>

        {filtersOpen && (
          <div className="w-80 bg-[#0E0E11]/95 border border-white/[0.08] rounded-lg p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-white">Filter Graph</span>
              <button
                type="button"
                onClick={() => {
                  setFilterSubjectId('all');
                  setFilterUnitId('all');
                  setFilterStatus('all');
                  setFilterMinConfidence(0);
                  setGraphSearch('');
                  setCollapsedChapters(new Set());
                }}
                className="text-[11px] text-zinc-400 hover:text-white"
              >
                Reset
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={graphSearch}
                onChange={(e) => setGraphSearch(e.target.value)}
                placeholder="Highlight topic..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-white/25"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">Subject</label>
                <select
                  value={filterSubjectId}
                  onChange={(e) => {
                    setFilterSubjectId(e.target.value);
                    setFilterUnitId('all');
                  }}
                  className="w-full px-2 py-1.5 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
                >
                  <option value="all">All Subjects</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">Unit</label>
                <select
                  value={filterUnitId}
                  onChange={(e) => setFilterUnitId(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
                >
                  <option value="all">All Units</option>
                  {availableUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">State</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as EffectiveVisualState | 'all')}
                  className="w-full px-2 py-1.5 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
                >
                  <option value="all">All States</option>
                  {Object.entries(TOPIC_STATE_META).map(([key, meta]) => (
                    <option key={key} value={key}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">
                  Min Confidence
                </label>
                <select
                  value={filterMinConfidence}
                  onChange={(e) => setFilterMinConfidence(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-zinc-200"
                >
                  <option value={0}>Any</option>
                  {[1, 2, 3, 4, 5].map((c) => (
                    <option key={c} value={c}>
                      {c}+ / 5
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-[11px]">
              <button
                type="button"
                onClick={() => setCollapsedChapters(new Set(chapters.map((c) => c.id)))}
                className="text-zinc-400 hover:text-white"
              >
                Collapse Chapters
              </button>
              <button
                type="button"
                onClick={() => setCollapsedChapters(new Set())}
                className="text-zinc-200 hover:text-white"
              >
                Expand All
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Bottom Dock */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94vw]">
        <button
          type="button"
          onClick={() => setHudCollapsed((c) => !c)}
          className="px-3 py-0.5 rounded-t-md bg-[#0E0E11]/90 border border-b-0 border-white/[0.08] text-[11px] text-zinc-400 hover:text-white flex items-center gap-1"
        >
          {hudCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>Hide</span>
            </>
          )}
        </button>

        {!hudCollapsed && (
          <div className="bg-[#0E0E11]/92 border border-white/[0.08] rounded-lg px-2.5 py-1.5 flex flex-wrap items-center justify-center gap-1.5 shadow-2xl">
            <div className="flex items-center bg-white/[0.04] rounded-md p-0.5 text-xs">
              <button
                type="button"
                disabled={webglLost}
                onClick={() => setViewMode('3d')}
                className={`px-2.5 py-1 rounded whitespace-nowrap ${
                  effectiveViewMode === '3d'
                    ? 'bg-white/[0.12] text-white font-medium'
                    : 'text-zinc-400 hover:text-white disabled:opacity-40'
                }`}
              >
                3D
              </button>
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                className={`px-2.5 py-1 rounded whitespace-nowrap ${
                  effectiveViewMode === '2d'
                    ? 'bg-white/[0.12] text-white font-medium'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                2D
              </button>
            </div>

            <select
              value={selectedSubjectId || ''}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) {
                  resetCamera();
                } else {
                  setSelectedTopicId(null);
                  setSelectedSubjectId(val);
                }
              }}
              className="px-2.5 py-1 rounded-md bg-white/[0.03] border border-white/[0.06] text-xs text-zinc-200 max-w-[170px]"
              aria-label="Focus subject cluster"
            >
              <option value="">All Clusters</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={resetCamera}
              className="px-2.5 py-1 rounded-md hover:bg-white/[0.06] text-xs text-zinc-300 flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3 text-zinc-400" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={() =>
                updatePreferences({ graphShowLabels: !(profile?.preferences.graphShowLabels ?? true) })
              }
              className="px-2.5 py-1 rounded-md hover:bg-white/[0.06] text-xs text-zinc-300 flex items-center gap-1.5 whitespace-nowrap"
            >
              {profile?.preferences.graphShowLabels ? (
                <Eye className="w-3 h-3 text-zinc-200" />
              ) : (
                <EyeOff className="w-3 h-3 text-zinc-500" />
              )}
              <span>Labels</span>
            </button>

            <button
              type="button"
              onClick={() =>
                updatePreferences({ graphAutoRotate: !(profile?.preferences.graphAutoRotate ?? false) })
              }
              className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 whitespace-nowrap ${
                profile?.preferences.graphAutoRotate
                  ? 'bg-white/[0.12] text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <RefreshCw className="w-3 h-3" />
              <span>Orbit</span>
            </button>

            <button
              type="button"
              onClick={() => setLegendOpen((o) => !o)}
              className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 whitespace-nowrap ${
                legendOpen
                  ? 'bg-white/[0.12] text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>Legend</span>
            </button>
          </div>
        )}

        {legendOpen && !hudCollapsed && (
          <div className="mt-2 bg-[#0E0E11]/95 border border-white/[0.08] rounded-lg px-4 py-2.5 text-[11px] flex flex-wrap items-center gap-x-4 gap-y-1.5 shadow-2xl">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-zinc-500">Nodes:</span>
              {Object.entries(TOPIC_STATE_META).map(([key, meta]) => (
                <span key={key} className="flex items-center gap-1.5 text-zinc-300 whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: meta.color }} />
                  {meta.label}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.06] pt-1.5 w-full text-zinc-400">
              <span className="text-zinc-500">Links:</span>
              <span className="text-zinc-200">Prerequisite</span>
              <span className="text-zinc-400">Builds on</span>
              <span className="text-zinc-500">Related to</span>
              <span className="text-emerald-400">Part of</span>
              <span className="text-amber-400">Applied in</span>
            </div>
          </div>
        )}
      </div>

      {/* Flush Right-Edge Topic Inspector Drawer */}
      {selectedTopic && (
        <aside className="absolute top-0 right-0 bottom-0 w-full max-w-[380px] z-30 bg-[#0B0B0D]/96 border-l border-white/[0.08] flex flex-col overflow-hidden shadow-2xl">
          <div className="px-5 py-4 border-b border-white/[0.06] flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] text-zinc-500 truncate">
                {subjectMap.get(selectedTopic.subjectId)?.name} ·{' '}
                {unitMap.get(selectedTopic.unitId)?.name}
              </div>
              <h3 className="text-base font-semibold text-white mt-0.5 leading-snug">
                {selectedTopic.title}
              </h3>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                {chapterMap.get(selectedTopic.chapterId)?.name}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedTopicId(null)}
              className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06]"
              aria-label="Close topic inspector"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {selectedTopic.description && (
              <p className="text-xs text-zinc-300 leading-relaxed">
                {selectedTopic.description}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => startFocusForTopic(selectedTopic.id)}
                className="px-3 py-2 rounded-md bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950 flex items-center justify-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Start Studying</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  updateTopic(selectedTopic.id, {
                    status: selectedTopic.status === 'completed' ? 'learning' : 'completed',
                  })
                }
                className={`px-3 py-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1.5 ${
                  selectedTopic.status === 'completed'
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                    : 'border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] text-white'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {selectedTopic.status === 'completed' ? 'Completed' : 'Mark Completed'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => startRevisionForTopic(selectedTopic.id)}
                className="px-3 py-2 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-xs text-zinc-300 flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Revise Topic</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('library')}
                className="px-3 py-2 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-xs text-zinc-300 flex items-center justify-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Open Notes</span>
              </button>
            </div>

            <div className="space-y-3 pt-4 border-t border-white/[0.06]">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">Status</span>
                <select
                  value={selectedTopic.status}
                  onChange={(e) =>
                    updateTopic(selectedTopic.id, { status: e.target.value as TopicStatus })
                  }
                  className="px-2.5 py-1 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-white"
                >
                  <option value="not_started">Not Started</option>
                  <option value="learning">Learning</option>
                  <option value="completed">Completed</option>
                  <option value="needs_revision">Needs Revision</option>
                </select>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">Confidence</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => updateTopic(selectedTopic.id, { confidence: c })}
                      className={`w-6 h-6 rounded text-xs font-mono transition-colors ${
                        selectedTopic.confidence >= c
                          ? 'bg-zinc-100 text-zinc-950 font-semibold'
                          : 'bg-white/[0.04] text-zinc-500 hover:text-zinc-200'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">Mastery</span>
                <span
                  className={`font-medium ${
                    TOPIC_STATE_META[getTopicVisualState(selectedTopic)].textClass
                  }`}
                >
                  {isTopicMastered(selectedTopic)
                    ? 'Mastered (Verified)'
                    : TOPIC_STATE_META[getTopicVisualState(selectedTopic)].label}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-y-3 gap-x-4 pt-4 border-t border-white/[0.06] text-xs">
              <div>
                <div className="text-[11px] text-zinc-500">Estimated</div>
                <div className="font-mono text-zinc-200 mt-0.5">
                  {selectedTopic.estimatedMinutes} min
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-500">Actual Studied</div>
                <div className="font-mono text-zinc-200 mt-0.5">
                  {selectedTopic.actualMinutes} min
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-500">Last Studied</div>
                <div className="font-mono text-zinc-300 mt-0.5">
                  {selectedTopic.lastStudiedAt
                    ? selectedTopic.lastStudiedAt.slice(0, 10)
                    : 'Never'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-500">Next Revision</div>
                <div className="font-mono text-amber-300 mt-0.5">
                  {selectedTopic.nextRevisionAt
                    ? selectedTopic.nextRevisionAt.slice(0, 10)
                    : 'Not scheduled'}
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-white/[0.06]">
              <div className="text-xs font-medium text-white flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-zinc-400" />
                <span>Concept Links</span>
              </div>

              {selectedTopicDeps.incoming.length === 0 &&
              selectedTopicDeps.outgoing.length === 0 ? (
                <div className="text-[11px] text-zinc-500">
                  No conceptual links defined yet.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.05] border-y border-white/[0.05]">
                  {selectedTopicDeps.incoming.map((dep) => {
                    const src = topicMap.get(dep.sourceTopicId);
                    if (!src) return null;
                    return (
                      <div
                        key={dep.id}
                        className="py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedTopicId(src.id)}
                          className="text-left text-zinc-200 hover:text-white hover:underline truncate flex-1"
                        >
                          {src.title}
                        </button>
                        <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                          {dep.relationshipType} →
                        </span>
                        <button
                          type="button"
                          onClick={() => removeDependency(dep.id)}
                          className="text-zinc-600 hover:text-rose-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                  {selectedTopicDeps.outgoing.map((dep) => {
                    const dst = topicMap.get(dep.targetTopicId);
                    if (!dst) return null;
                    return (
                      <div
                        key={dep.id}
                        className="py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                          {dep.relationshipType}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedTopicId(dst.id)}
                          className="text-left text-zinc-200 hover:text-white hover:underline truncate flex-1"
                        >
                          → {dst.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeDependency(dep.id)}
                          className="text-zinc-600 hover:text-rose-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex gap-1.5 pt-1">
                <select
                  value={linkType}
                  onChange={(e) => setLinkType(e.target.value as RelationshipType)}
                  className="px-2 py-1.5 rounded-md bg-[#141418] border border-white/[0.08] text-[11px] text-zinc-200"
                >
                  {RELATIONSHIP_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <select
                  value={linkTargetId}
                  onChange={(e) => setLinkTargetId(e.target.value)}
                  className="flex-1 min-w-0 px-2 py-1.5 rounded-md bg-[#141418] border border-white/[0.08] text-[11px] text-zinc-200"
                >
                  <option value="">Link concept...</option>
                  {topics
                    .filter((t) => t.id !== selectedTopic.id)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!linkTargetId}
                  onClick={async () => {
                    if (!linkTargetId) return;
                    await addDependency(selectedTopic.id, linkTargetId, linkType);
                    setLinkTargetId('');
                  }}
                  className="px-2.5 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.15] disabled:opacity-40 text-xs text-white"
                  aria-label="Add dependency"
                >
                  <Link2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-4 border-t border-white/[0.06]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-white">Notes</span>
                <button
                  type="button"
                  onClick={() => updateTopic(selectedTopic.id, { notes: notesDraft })}
                  className="text-[11px] text-zinc-400 hover:text-white"
                >
                  Save
                </button>
              </div>
              <textarea
                rows={4}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                onBlur={() => {
                  if (notesDraft !== selectedTopic.notes) {
                    void updateTopic(selectedTopic.id, { notes: notesDraft });
                  }
                }}
                placeholder="Write key formulas, proofs, or reminders..."
                className="w-full p-2.5 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
              />
            </div>
          </div>
        </aside>
      )}

      {/* Flush Right-Edge Subject Explorer Drawer */}
      {selectedSubject && !selectedTopic && (
        <aside className="absolute top-0 right-0 bottom-0 w-full max-w-[380px] z-30 bg-[#0B0B0D]/96 border-l border-white/[0.08] flex flex-col overflow-hidden shadow-2xl">
          {(() => {
            const subTopics = topics.filter((t) => t.subjectId === selectedSubject.id);
            const cov = computeCoverage(subTopics);
            const subUnits = units.filter((u) => u.subjectId === selectedSubject.id);
            const subExams = exams.filter((e) => e.subjectId === selectedSubject.id);
            return (
              <>
                <div className="px-5 py-4 border-b border-white/[0.06] flex items-start justify-between gap-3">
                  <div>
                    <div
                      className="text-[11px] font-mono"
                      style={{ color: selectedSubject.color }}
                    >
                      {selectedSubject.code} · Subject Explorer
                    </div>
                    <h3 className="text-base font-semibold text-white mt-0.5">
                      {selectedSubject.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSubjectId(null)}
                    className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-6">
                  {selectedSubject.description && (
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      {selectedSubject.description}
                    </p>
                  )}

                  <div className="grid grid-cols-3 divide-x divide-white/[0.06] border-y border-white/[0.06] py-3 text-center">
                    <div>
                      <div className="text-base font-mono font-semibold text-white">
                        {cov.percentage}%
                      </div>
                      <div className="text-[10px] text-zinc-500">Coverage</div>
                    </div>
                    <div>
                      <div className="text-base font-mono font-semibold text-zinc-200">
                        {cov.completedTopics}/{cov.totalTopics}
                      </div>
                      <div className="text-[10px] text-zinc-500">Topics</div>
                    </div>
                    <div>
                      <div className="text-base font-mono font-semibold text-violet-300">
                        {cov.masteredTopics}
                      </div>
                      <div className="text-[10px] text-zinc-500">Mastered</div>
                    </div>
                  </div>

                  {subExams.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-medium text-zinc-300">Upcoming Exams</div>
                      <div className="divide-y divide-white/[0.05]">
                        {subExams.map((ex) => (
                          <div
                            key={ex.id}
                            className="py-2 text-xs flex justify-between"
                          >
                            <span className="text-zinc-200 truncate">{ex.title}</span>
                            <span className="font-mono text-amber-300 shrink-0">{ex.date}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-4">
                    <div className="text-xs font-medium text-white flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Units &amp; Concepts</span>
                    </div>
                    {subUnits.map((u) => {
                      const uTopics = subTopics.filter((t) => t.unitId === u.id);
                      const uCov = computeCoverage(uTopics);
                      const uChapters = chapters.filter((c) => c.unitId === u.id);
                      return (
                        <div key={u.id} className="space-y-2 border-t border-white/[0.06] pt-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-zinc-200">{u.name}</span>
                            <span className="font-mono text-zinc-500">{uCov.percentage}%</span>
                          </div>
                          {uChapters.map((ch) => (
                            <div key={ch.id} className="space-y-1 pl-2">
                              <div className="text-[11px] text-zinc-500">{ch.name}</div>
                              {uTopics
                                .filter((t) => t.chapterId === ch.id)
                                .map((t) => (
                                  <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedSubjectId(null);
                                      setSelectedTopicId(t.id);
                                    }}
                                    className="w-full text-left px-2 py-1 rounded hover:bg-white/[0.04] text-xs text-zinc-300 flex items-center justify-between gap-2"
                                  >
                                    <span className="truncate">{t.title}</span>
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{
                                        backgroundColor:
                                          TOPIC_STATE_META[getTopicVisualState(t)].color,
                                      }}
                                    />
                                  </button>
                                ))}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            );
          })()}
        </aside>
      )}
    </div>
  );
};
