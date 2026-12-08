import React, { useMemo, useRef, useState } from 'react';
import {
  TOPIC_STATE_META,
  type GraphChapterCluster,
  type GraphSubjectNode,
  type GraphTopicNode,
  type UniverseLayout,
} from '@/src/lib/academicEngine';
import type { RelationshipType, TopicDependency } from '@/src/types/academic';

const RELATIONSHIP_COLORS: Record<RelationshipType, string> = {
  Prerequisite: '#E4E4E7',
  'Builds on': '#A1A1AA',
  'Related to': '#52525B',
  'Part of': '#34D399',
  'Applied in': '#FBBF24',
};

interface KnowledgeUniverse2DProps {
  layout: UniverseLayout;
  visibleTopicNodes: GraphTopicNode[];
  visibleChapterClusters: GraphChapterCluster[];
  visibleSubjectNodes: GraphSubjectNode[];
  collapsedChapters: Set<string>;
  dependencies: TopicDependency[];
  selectedTopicId: string | null;
  hoveredTopicId: string | null;
  highlightedIds: Set<string>;
  showLabels: boolean;
  onSelectTopic: (id: string) => void;
  onHoverTopic: (id: string | null) => void;
  onSelectSubject: (id: string) => void;
  onToggleChapter: (chapterId: string) => void;
}

export const KnowledgeUniverse2D: React.FC<KnowledgeUniverse2DProps> = ({
  layout,
  visibleTopicNodes,
  visibleChapterClusters,
  visibleSubjectNodes,
  collapsedChapters,
  dependencies,
  selectedTopicId,
  hoveredTopicId,
  highlightedIds,
  showLabels,
  onSelectTopic,
  onHoverTopic,
  onSelectSubject,
  onToggleChapter,
}) => {
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const dragging = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const topicMap = useMemo(
    () => new Map(visibleTopicNodes.map((n) => [n.id, n])),
    [visibleTopicNodes],
  );
  const subjectMap = useMemo(
    () => new Map(layout.subjectNodes.map((s) => [s.id, s])),
    [layout.subjectNodes],
  );
  const chapterMap = useMemo(
    () => new Map(layout.chapterClusters.map((c) => [c.id, c])),
    [layout.chapterClusters],
  );

  return (
    <div
      className="w-full h-full bg-[#070709] relative overflow-hidden select-none cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        dragging.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!dragging.current.active) return;
        const dx = e.clientX - dragging.current.lastX;
        const dy = e.clientY - dragging.current.lastY;
        dragging.current.lastX = e.clientX;
        dragging.current.lastY = e.clientY;
        setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
      }}
      onPointerUp={() => {
        dragging.current.active = false;
      }}
      onWheel={(e) => {
        const factor = e.deltaY > 0 ? 0.92 : 1.08;
        setZoom((z) => Math.max(0.35, Math.min(2.6, Number((z * factor).toFixed(3)))));
      }}
    >
      <svg className="w-full h-full" viewBox="-520 -360 1040 720">
        <defs>
          <marker
            id="arrow-head"
            viewBox="0 0 10 10"
            refX="14"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#71717A" />
          </marker>
        </defs>

        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {[140, 260, 380].map((r) => (
            <circle
              key={r}
              cx={0}
              cy={0}
              r={r}
              fill="none"
              stroke="rgba(255,255,255,0.045)"
              strokeDasharray="4 6"
            />
          ))}

          {visibleChapterClusters.map((ch) => {
            const sub = subjectMap.get(ch.subjectId);
            if (!sub) return null;
            return (
              <line
                key={`hc_${ch.id}`}
                x1={sub.position2D[0]}
                y1={sub.position2D[1]}
                x2={ch.position2D[0]}
                y2={ch.position2D[1]}
                stroke="#3F3F46"
                strokeOpacity={0.45}
                strokeWidth={1}
              />
            );
          })}

          {visibleTopicNodes.map((t) => {
            const ch = chapterMap.get(t.topic.chapterId);
            if (!ch) return null;
            return (
              <line
                key={`ht_${t.id}`}
                x1={ch.position2D[0]}
                y1={ch.position2D[1]}
                x2={t.position2D[0]}
                y2={t.position2D[1]}
                stroke="#27272A"
                strokeOpacity={0.65}
                strokeWidth={1}
              />
            );
          })}

          {dependencies.map((dep) => {
            const src = topicMap.get(dep.sourceTopicId);
            const dst = topicMap.get(dep.targetTopicId);
            if (!src || !dst) return null;
            const active =
              selectedTopicId &&
              (dep.sourceTopicId === selectedTopicId || dep.targetTopicId === selectedTopicId);
            const color = RELATIONSHIP_COLORS[dep.relationshipType] || '#52525B';
            const midX = (src.position2D[0] + dst.position2D[0]) / 2;
            const midY = (src.position2D[1] + dst.position2D[1]) / 2;
            return (
              <g key={dep.id}>
                <line
                  x1={src.position2D[0]}
                  y1={src.position2D[1]}
                  x2={dst.position2D[0]}
                  y2={dst.position2D[1]}
                  stroke={color}
                  strokeOpacity={selectedTopicId ? (active ? 0.95 : 0.14) : 0.45}
                  strokeWidth={active ? 1.6 : 1}
                  markerEnd="url(#arrow-head)"
                />
                {active && (
                  <text
                    x={midX}
                    y={midY - 4}
                    textAnchor="middle"
                    fill={color}
                    fontSize={9}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {dep.relationshipType}
                  </text>
                )}
              </g>
            );
          })}

          {visibleSubjectNodes.map((sub) => (
            <g
              key={sub.id}
              transform={`translate(${sub.position2D[0]}, ${sub.position2D[1]})`}
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onSelectSubject(sub.id);
              }}
            >
              <circle
                r={22}
                fill="none"
                stroke={sub.subject.color}
                strokeOpacity={0.35}
                strokeWidth={1.2}
              />
              <circle r={11} fill={sub.subject.color} fillOpacity={0.85} />
              <text
                y={-28}
                textAnchor="middle"
                fill="#F4F4F5"
                fontSize={11}
                fontWeight={600}
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {sub.subject.code} · {sub.subject.name}
              </text>
            </g>
          ))}

          {visibleChapterClusters.map((ch) => {
            const collapsed = collapsedChapters.has(ch.id);
            return (
              <g
                key={ch.id}
                transform={`translate(${ch.position2D[0]}, ${ch.position2D[1]})`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleChapter(ch.id);
                }}
              >
                <rect
                  x={-4.5}
                  y={-4.5}
                  width={9}
                  height={9}
                  transform="rotate(45)"
                  fill={collapsed ? '#E4E4E7' : '#3F3F46'}
                  stroke="#71717A"
                  strokeWidth={0.8}
                />
                {collapsed && (
                  <text y={18} textAnchor="middle" fill="#E4E4E7" fontSize={9}>
                    {ch.chapter.name} (Collapsed)
                  </text>
                )}
              </g>
            );
          })}

          {visibleTopicNodes.map((node) => {
            const isSelected = node.id === selectedTopicId;
            const isHovered = node.id === hoveredTopicId;
            const dimmed = highlightedIds.size > 0 && !highlightedIds.has(node.id);
            const stateMeta = TOPIC_STATE_META[node.visualState];
            const r = 5.5 + (node.topic.importance || 3) * 0.85;

            return (
              <g
                key={node.id}
                transform={`translate(${node.position2D[0]}, ${node.position2D[1]})`}
                className="cursor-pointer"
                opacity={dimmed ? 0.25 : 1}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectTopic(node.id);
                }}
                onPointerEnter={() => onHoverTopic(node.id)}
                onPointerLeave={() => onHoverTopic(null)}
              >
                {(isSelected || isHovered) && (
                  <circle r={r + 5} fill="none" stroke="#F4F4F5" strokeWidth={1.4} />
                )}
                <circle r={r} fill={stateMeta.color} stroke="#070709" strokeWidth={1.2} />
                {(showLabels || isSelected || isHovered) && (
                  <text
                    y={r + 13}
                    textAnchor="middle"
                    fill={isSelected ? '#FFFFFF' : '#D4D4D8'}
                    fontSize={isSelected ? 11 : 9.5}
                    fontWeight={isSelected ? 600 : 400}
                  >
                    {node.topic.title}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      <div className="absolute top-4 right-4 flex items-center gap-1 bg-[#111114]/95 border border-white/[0.08] rounded-md p-1 text-xs">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(2.6, Number((z * 1.18).toFixed(2))))}
          className="px-2 py-1 rounded hover:bg-white/[0.06] text-zinc-200 font-mono"
        >
          +
        </button>
        <span className="px-1.5 font-mono text-[11px] text-zinc-400">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.35, Number((z * 0.85).toFixed(2))))}
          className="px-2 py-1 rounded hover:bg-white/[0.06] text-zinc-200 font-mono"
        >
          -
        </button>
        <button
          type="button"
          onClick={() => {
            setPan({ x: 0, y: 0 });
            setZoom(1);
          }}
          className="px-2 py-1 rounded hover:bg-white/[0.06] text-zinc-300"
        >
          Center
        </button>
      </div>
    </div>
  );
};
