import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  TOPIC_STATE_META,
  type GraphChapterCluster,
  type GraphSubjectNode,
  type GraphTopicNode,
  type UniverseLayout,
} from '@/src/lib/academicEngine';
import type { RelationshipType, TopicDependency } from '@/src/types/academic';

const IS_SOFTWARE_GL = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

export function isWebGLAvailable(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

const RELATIONSHIP_COLORS: Record<RelationshipType, string> = {
  Prerequisite: '#E4E4E7',
  'Builds on': '#A1A1AA',
  'Related to': '#52525B',
  'Part of': '#34D399',
  'Applied in': '#FBBF24',
};

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

interface CameraFocusRequest {
  position: [number, number, number];
  target: [number, number, number];
  nonce: number;
}

interface SceneContentProps {
  layout: UniverseLayout;
  visibleTopicNodes: GraphTopicNode[];
  visibleChapterClusters: GraphChapterCluster[];
  visibleSubjectNodes: GraphSubjectNode[];
  collapsedChapters: Set<string>;
  dependencies: TopicDependency[];
  selectedTopicId: string | null;
  hoveredTopicId: string | null;
  recentlyCompletedTopicId: string | null;
  highlightedIds: Set<string>;
  showLabels: boolean;
  autoRotate: boolean;
  cameraFocus: CameraFocusRequest | null;
  onSelectTopic: (id: string) => void;
  onHoverTopic: (id: string | null) => void;
  onSelectSubject: (id: string) => void;
  onToggleChapter: (chapterId: string) => void;
}

const AmbientStarfield: React.FC = () => {
  const geometry = useMemo(() => {
    const count = 320;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = i * 2.39996323;
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const r = 58 + (i % 17) * 2.4;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.7;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <points geometry={geometry}>
      <pointsMaterial
        color="#52525B"
        size={0.18}
        sizeAttenuation
        transparent
        opacity={0.4}
        depthWrite={false}
      />
    </points>
  );
};

const SubjectAssembly: React.FC<{
  node: GraphSubjectNode;
  onSelect: (id: string) => void;
  showLabel: boolean;
}> = ({ node, onSelect, showLabel }) => {
  const ringRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (ringRef.current && !IS_SOFTWARE_GL) {
      ringRef.current.rotation.z += delta * 0.2;
    }
    if (coreRef.current && !IS_SOFTWARE_GL) {
      coreRef.current.rotation.y += delta * 0.14;
    }
  });

  return (
    <group position={node.position}>
      <mesh
        ref={coreRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(node.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'default';
        }}
      >
        <icosahedronGeometry args={[0.88, 0]} />
        <meshStandardMaterial
          color={node.subject.color}
          emissive={node.subject.color}
          emissiveIntensity={0.28}
          roughness={0.32}
          metalness={0.5}
        />
      </mesh>

      <mesh ref={ringRef} rotation={[Math.PI / 2.6, 0.2, 0]}>
        <torusGeometry args={[1.5, 0.024, 10, 48]} />
        <meshStandardMaterial
          color={node.subject.color}
          roughness={0.4}
          metalness={0.7}
          transparent
          opacity={0.65}
        />
      </mesh>

      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.05, 2.09, 48]} />
        <meshBasicMaterial
          color={node.subject.color}
          transparent
          opacity={0.18}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {showLabel && (
        <Html position={[0, 1.85, 0]} center distanceFactor={28} style={{ pointerEvents: 'none' }}>
          <div className="px-2 py-0.5 rounded bg-[#111114]/92 border border-white/[0.1] text-[11px] font-display font-medium text-zinc-100 whitespace-nowrap shadow-md">
            <span className="font-mono text-[10px] mr-1.5" style={{ color: node.subject.color }}>
              {node.subject.code}
            </span>
            {node.subject.name}
          </div>
        </Html>
      )}
    </group>
  );
};

const SceneContent: React.FC<SceneContentProps> = ({
  layout,
  visibleTopicNodes,
  visibleChapterClusters,
  visibleSubjectNodes,
  collapsedChapters,
  dependencies,
  selectedTopicId,
  hoveredTopicId,
  recentlyCompletedTopicId,
  highlightedIds,
  showLabels,
  autoRotate,
  cameraFocus,
  onSelectTopic,
  onHoverTopic,
  onSelectSubject,
  onToggleChapter,
}) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const instancedRef = useRef<THREE.InstancedMesh>(null);
  const pulseMeshRef = useRef<THREE.Mesh>(null);
  const { camera } = useThree();

  const transitionActive = useRef(false);
  const targetCamPos = useRef(new THREE.Vector3(0, 18, 42));
  const targetLookAt = useRef(new THREE.Vector3(0, 0, 0));

  useEffect(() => {
    if (!cameraFocus) return;
    targetCamPos.current.set(...cameraFocus.position);
    targetLookAt.current.set(...cameraFocus.target);
    transitionActive.current = true;
  }, [cameraFocus]);

  useEffect(() => {
    const mesh = instancedRef.current;
    if (!mesh) return;

    visibleTopicNodes.forEach((node, idx) => {
      const isSelected = node.id === selectedTopicId;
      const isHovered = node.id === hoveredTopicId;
      const isHighlighted = highlightedIds.size === 0 || highlightedIds.has(node.id);

      const scaleBase = 0.4 + (node.topic.importance || 3) * 0.055;
      const scale = isSelected
        ? scaleBase * 1.45
        : isHovered
        ? scaleBase * 1.25
        : isHighlighted
        ? scaleBase
        : scaleBase * 0.72;

      _dummy.position.set(...node.position);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(idx, _dummy.matrix);

      const hex = TOPIC_STATE_META[node.visualState].color;
      _color.set(hex);
      if (!isHighlighted) {
        _color.multiplyScalar(0.3);
      }
      mesh.setColorAt(idx, _color);
    });

    mesh.count = visibleTopicNodes.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [visibleTopicNodes, selectedTopicId, hoveredTopicId, highlightedIds]);

  const { dependencyLinesGeo, hierarchyLinesGeo, activeEdges } = useMemo(() => {
    const visibleTopicMap = new Map(visibleTopicNodes.map((n) => [n.id, n]));
    const chapterMap = new Map(layout.chapterClusters.map((c) => [c.id, c]));
    const subjectMap = new Map(layout.subjectNodes.map((s) => [s.id, s]));

    const depPositions: number[] = [];
    const depColors: number[] = [];
    const activeEdgePairs: Array<{ from: [number, number, number]; to: [number, number, number]; color: string }> = [];

    for (const dep of dependencies) {
      const src = visibleTopicMap.get(dep.sourceTopicId);
      const dst = visibleTopicMap.get(dep.targetTopicId);
      if (!src || !dst) continue;

      depPositions.push(...src.position, ...dst.position);
      const isRelatedToSelected =
        selectedTopicId &&
        (dep.sourceTopicId === selectedTopicId || dep.targetTopicId === selectedTopicId);

      const colHex = RELATIONSHIP_COLORS[dep.relationshipType] || '#52525B';
      _color.set(colHex);
      if (selectedTopicId && !isRelatedToSelected) {
        _color.multiplyScalar(0.25);
      }
      depColors.push(_color.r, _color.g, _color.b, _color.r, _color.g, _color.b);

      if (isRelatedToSelected) {
        activeEdgePairs.push({ from: src.position, to: dst.position, color: colHex });
      }
    }

    const depGeo = new THREE.BufferGeometry();
    depGeo.setAttribute('position', new THREE.Float32BufferAttribute(depPositions, 3));
    depGeo.setAttribute('color', new THREE.Float32BufferAttribute(depColors, 3));

    const hierPositions: number[] = [];
    const hierColors: number[] = [];

    for (const ch of visibleChapterClusters) {
      const sub = subjectMap.get(ch.subjectId);
      if (sub) {
        hierPositions.push(...sub.position, ...ch.position);
        _color.set('#3F3F46');
        hierColors.push(_color.r, _color.g, _color.b, _color.r, _color.g, _color.b);
      }
    }

    for (const top of visibleTopicNodes) {
      const ch = chapterMap.get(top.topic.chapterId);
      if (ch) {
        hierPositions.push(...ch.position, ...top.position);
        _color.set('#27272A');
        hierColors.push(_color.r, _color.g, _color.b, _color.r, _color.g, _color.b);
      }
    }

    const hierGeo = new THREE.BufferGeometry();
    hierGeo.setAttribute('position', new THREE.Float32BufferAttribute(hierPositions, 3));
    hierGeo.setAttribute('color', new THREE.Float32BufferAttribute(hierColors, 3));

    return {
      dependencyLinesGeo: depGeo,
      hierarchyLinesGeo: hierGeo,
      activeEdges: activeEdgePairs,
    };
  }, [visibleTopicNodes, visibleChapterClusters, layout, dependencies, selectedTopicId]);

  useEffect(() => {
    return () => {
      dependencyLinesGeo.dispose();
      hierarchyLinesGeo.dispose();
    };
  }, [dependencyLinesGeo, hierarchyLinesGeo]);

  const pulseRef = useRef<THREE.InstancedMesh>(null);
  const celebrationRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    if (transitionActive.current && controlsRef.current) {
      const step = 1 - Math.exp(-5.5 * delta);
      camera.position.lerp(targetCamPos.current, step);
      controlsRef.current.target.lerp(targetLookAt.current, step);
      controlsRef.current.update();

      if (
        camera.position.distanceTo(targetCamPos.current) < 0.08 &&
        controlsRef.current.target.distanceTo(targetLookAt.current) < 0.08
      ) {
        transitionActive.current = false;
      }
    }

    if (pulseRef.current && activeEdges.length > 0 && !IS_SOFTWARE_GL) {
      const t = (state.clock.elapsedTime * 0.5) % 1;
      activeEdges.forEach((edge, i) => {
        if (i >= 32) return;
        _vecA.set(...edge.from);
        _vecB.set(...edge.to);
        _dummy.position.lerpVectors(_vecA, _vecB, t);
        _dummy.scale.setScalar(0.16);
        _dummy.updateMatrix();
        pulseRef.current!.setMatrixAt(i, _dummy.matrix);
        _color.set(edge.color);
        pulseRef.current!.setColorAt(i, _color);
      });
      pulseRef.current.count = Math.min(32, activeEdges.length);
      pulseRef.current.instanceMatrix.needsUpdate = true;
      if (pulseRef.current.instanceColor) pulseRef.current.instanceColor.needsUpdate = true;
    }

    if (pulseMeshRef.current && !IS_SOFTWARE_GL) {
      const s = 1 + Math.sin(state.clock.elapsedTime * 3) * 0.07;
      pulseMeshRef.current.scale.setScalar(s);
    }

    if (celebrationRef.current) {
      const phase = (state.clock.elapsedTime * 1.4) % 1;
      celebrationRef.current.scale.setScalar(1 + phase * 2.1);
      const mat = celebrationRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - phase) * 0.85;
    }
  });

  const selectedNode = useMemo(
    () => visibleTopicNodes.find((n) => n.id === selectedTopicId) || null,
    [visibleTopicNodes, selectedTopicId],
  );
  const hoveredNode = useMemo(
    () => visibleTopicNodes.find((n) => n.id === hoveredTopicId) || null,
    [visibleTopicNodes, hoveredTopicId],
  );
  const celebratedNode = useMemo(
    () => visibleTopicNodes.find((n) => n.id === recentlyCompletedTopicId) || null,
    [visibleTopicNodes, recentlyCompletedTopicId],
  );

  const handleInstancedClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (typeof e.instanceId === 'number' && visibleTopicNodes[e.instanceId]) {
      onSelectTopic(visibleTopicNodes[e.instanceId].id);
    }
  };

  const handleInstancedMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (typeof e.instanceId === 'number' && visibleTopicNodes[e.instanceId]) {
      document.body.style.cursor = 'pointer';
      onHoverTopic(visibleTopicNodes[e.instanceId].id);
    }
  };

  return (
    <>
      <color attach="background" args={['#070709']} />
      <fogExp2 attach="fog" args={['#070709', 0.008]} />

      <hemisphereLight args={['#E4E4E7', '#09090B', 0.65]} />
      <directionalLight position={[22, 34, 18]} intensity={1.3} color="#FAFAFA" />
      <directionalLight position={[-20, -14, -22]} intensity={0.4} color="#A1A1AA" />

      <AmbientStarfield />

      <gridHelper args={[90, 32, '#1C1C21', '#111114']} position={[0, -10, 0]} />

      <lineSegments geometry={hierarchyLinesGeo}>
        <lineBasicMaterial vertexColors transparent opacity={0.4} depthWrite={false} />
      </lineSegments>

      <lineSegments geometry={dependencyLinesGeo}>
        <lineBasicMaterial vertexColors transparent opacity={0.8} depthWrite={false} />
      </lineSegments>

      {activeEdges.length > 0 && !IS_SOFTWARE_GL && (
        <instancedMesh ref={pulseRef} args={[undefined, undefined, 32]} frustumCulled={false}>
          <sphereGeometry args={[0.75, 10, 10]} />
          <meshBasicMaterial toneMapped={false} />
        </instancedMesh>
      )}

      {visibleSubjectNodes.map((subNode) => (
        <SubjectAssembly
          key={subNode.id}
          node={subNode}
          onSelect={onSelectSubject}
          showLabel={showLabels}
        />
      ))}

      {visibleChapterClusters.map((ch) => {
        const isCollapsed = collapsedChapters.has(ch.id);
        return (
          <group key={ch.id} position={ch.position}>
            <mesh
              onClick={(e) => {
                e.stopPropagation();
                onToggleChapter(ch.id);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'default';
              }}
            >
              <octahedronGeometry args={[isCollapsed ? 0.55 : 0.3, 0]} />
              <meshStandardMaterial
                color={isCollapsed ? '#E4E4E7' : '#52525B'}
                roughness={0.35}
                metalness={0.6}
              />
            </mesh>
            {isCollapsed && showLabels && (
              <Html position={[0, 0.9, 0]} center distanceFactor={28} style={{ pointerEvents: 'none' }}>
                <div className="px-2 py-0.5 rounded bg-[#111114]/92 border border-white/[0.15] text-[10px] text-zinc-200 whitespace-nowrap">
                  {ch.chapter.name} (Collapsed)
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {visibleTopicNodes.length > 0 && (
        <instancedMesh
          ref={instancedRef}
          args={[undefined, undefined, Math.max(1, visibleTopicNodes.length)]}
          onClick={handleInstancedClick}
          onPointerMove={handleInstancedMove}
          onPointerOut={() => {
            document.body.style.cursor = 'default';
            onHoverTopic(null);
          }}
          frustumCulled={false}
        >
          <sphereGeometry args={[1, 20, 20]} />
          <meshStandardMaterial roughness={0.28} metalness={0.28} />
        </instancedMesh>
      )}

      {selectedNode && (
        <group position={selectedNode.position}>
          <mesh ref={pulseMeshRef} rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.88, 1.02, 32]} />
            <meshBasicMaterial
              color="#F4F4F5"
              side={THREE.DoubleSide}
              transparent
              opacity={0.9}
              depthWrite={false}
            />
          </mesh>
          <Html position={[0, 1.05, 0]} center distanceFactor={24} style={{ pointerEvents: 'none' }}>
            <div className="px-2.5 py-1 rounded bg-[#111114]/95 border border-white/25 text-xs font-medium text-white whitespace-nowrap shadow-lg">
              {selectedNode.topic.title}
            </div>
          </Html>
        </group>
      )}

      {hoveredNode && hoveredNode.id !== selectedTopicId && (
        <Html
          position={[
            hoveredNode.position[0],
            hoveredNode.position[1] + 0.95,
            hoveredNode.position[2],
          ]}
          center
          distanceFactor={24}
          style={{ pointerEvents: 'none' }}
        >
          <div className="px-2.5 py-1 rounded bg-[#111114]/95 border border-white/[0.14] text-[11px] text-zinc-100 whitespace-nowrap shadow-md">
            <span>{hoveredNode.topic.title}</span>
            <span className="ml-1.5 text-zinc-400 font-mono">
              · {TOPIC_STATE_META[hoveredNode.visualState].label}
            </span>
          </div>
        </Html>
      )}

      {celebratedNode && (
        <mesh
          ref={celebrationRef}
          position={celebratedNode.position}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.9, 1.15, 32]} />
          <meshBasicMaterial
            color="#10B981"
            side={THREE.DoubleSide}
            transparent
            opacity={0.85}
            depthWrite={false}
          />
        </mesh>
      )}

      {showLabels &&
        highlightedIds.size > 0 &&
        highlightedIds.size <= 8 &&
        visibleTopicNodes
          .filter((n) => highlightedIds.has(n.id) && n.id !== selectedTopicId && n.id !== hoveredTopicId)
          .map((n) => (
            <Html
              key={`lbl_${n.id}`}
              position={[n.position[0], n.position[1] + 0.8, n.position[2]]}
              center
              distanceFactor={26}
              style={{ pointerEvents: 'none' }}
            >
              <div className="px-2 py-0.5 rounded bg-[#111114]/92 border border-white/[0.2] text-[10px] text-zinc-200 whitespace-nowrap">
                {n.topic.title}
              </div>
            </Html>
          ))}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping={!IS_SOFTWARE_GL}
        dampingFactor={0.06}
        autoRotate={autoRotate && !IS_SOFTWARE_GL}
        autoRotateSpeed={0.4}
        minDistance={5}
        maxDistance={95}
        onStart={() => {
          transitionActive.current = false;
        }}
      />
    </>
  );
};

interface KnowledgeUniverse3DProps extends SceneContentProps {
  onWebGLContextLost: () => void;
}

export const KnowledgeUniverse3D: React.FC<KnowledgeUniverse3DProps> = ({
  onWebGLContextLost,
  ...sceneProps
}) => {
  return (
    <Canvas
      dpr={IS_SOFTWARE_GL ? 1 : [1, 2]}
      gl={{
        antialias: !IS_SOFTWARE_GL,
        powerPreference: 'high-performance',
      }}
      camera={{ position: [0, 18, 42], fov: 50, near: 0.1, far: 250 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.domElement.addEventListener('webglcontextlost', (ev) => {
          ev.preventDefault();
          onWebGLContextLost();
        });
      }}
      className="w-full h-full block"
    >
      <SceneContent {...sceneProps} />
    </Canvas>
  );
};
