import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { GitBranch, Play, Search } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { trackEvent } from '../lib/telemetry';
import type { WorkflowDefinitionDTO, WorkflowNodeDTO } from '../types/contracts';

interface WorkflowsPageProps {
  workflows: WorkflowDefinitionDTO[];
  onLaunchWorkflow?: (workflowId: string) => void;
}

interface DagEdge {
  from: string;
  to: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Group DAG nodes into topological execution columns so parallel branches
 * appear side-by-side visually instead of flattened into a vertical list.
 */
function buildTopologicalLayers(nodes: WorkflowNodeDTO[]): WorkflowNodeDTO[][] {
  const byId = new Map(nodes.map((n) => [n.nodeId, n]));
  const depthMemo = new Map<string, number>();

  const getDepth = (nodeId: string, visiting = new Set<string>()): number => {
    if (depthMemo.has(nodeId)) return depthMemo.get(nodeId)!;
    if (visiting.has(nodeId)) return 0;
    visiting.add(nodeId);
    const node = byId.get(nodeId);
    if (!node || node.dependencies.length === 0) {
      depthMemo.set(nodeId, 0);
      return 0;
    }
    const maxParent = Math.max(
      ...node.dependencies
        .filter((dep) => byId.has(dep))
        .map((dep) => getDepth(dep, visiting)),
      -1,
    );
    const depth = maxParent + 1;
    depthMemo.set(nodeId, depth);
    return depth;
  };

  const layers = new Map<number, WorkflowNodeDTO[]>();
  for (const node of nodes) {
    const d = getDepth(node.nodeId);
    const bucket = layers.get(d) ?? [];
    bucket.push(node);
    layers.set(d, bucket);
  }

  return Array.from(layers.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, list]) => list);
}

const NODE_TYPE_STYLE: Record<
  string,
  { text: string; accent: string; ring: string }
> = {
  AGENT: {
    text: 'text-[#2563EB]',
    accent: 'bg-[#2563EB]',
    ring: 'border-[#2563EB]/60',
  },
  HUMAN: {
    text: 'text-amber-700',
    accent: 'bg-amber-500',
    ring: 'border-amber-500/60',
  },
  TOOL: {
    text: 'text-emerald-700',
    accent: 'bg-emerald-500',
    ring: 'border-emerald-500/60',
  },
  FUNCTION: {
    text: 'text-slate-600',
    accent: 'bg-slate-400',
    ring: 'border-slate-500/50',
  },
  VALIDATION: {
    text: 'text-indigo-700',
    accent: 'bg-indigo-500',
    ring: 'border-indigo-500/60',
  },
};

export function WorkflowsPage({ workflows, onLaunchWorkflow }: WorkflowsPageProps) {
  const { locale, t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKey, setSelectedKey] = useState<string>(() =>
    workflows[0] ? `${workflows[0].workflowId}@${workflows[0].version}` : '',
  );
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [edges, setEdges] = useState<DagEdge[]>([]);
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return workflows;
    return workflows.filter(
      (wf) =>
        wf.name.toLowerCase().includes(q) ||
        wf.workflowId.toLowerCase().includes(q) ||
        wf.description.toLowerCase().includes(q),
    );
  }, [workflows, searchQuery]);

  useEffect(() => {
    if (!selectedKey && workflows[0]) {
      setSelectedKey(`${workflows[0].workflowId}@${workflows[0].version}`);
    }
  }, [workflows, selectedKey]);

  const selectedWorkflow =
    filtered.find((wf) => `${wf.workflowId}@${wf.version}` === selectedKey) ??
    filtered[0] ??
    null;

  const layers = useMemo(
    () => (selectedWorkflow ? buildTopologicalLayers(selectedWorkflow.nodes) : []),
    [selectedWorkflow],
  );

  useEffect(() => {
    setActiveNodeId(selectedWorkflow?.nodes[0]?.nodeId ?? null);
    setHoveredNodeId(null);
  }, [selectedWorkflow?.workflowId, selectedWorkflow?.version]);

  const activeNode =
    selectedWorkflow?.nodes.find((n) => n.nodeId === activeNodeId) ??
    selectedWorkflow?.nodes[0] ??
    null;

  const focusNodeId = hoveredNodeId ?? activeNode?.nodeId ?? null;

  // Derive upstream parent & downstream child sets for instant lineage spotlighting
  const { upstreamSet, downstreamSet } = useMemo(() => {
    const upstream = new Set<string>();
    const downstream = new Set<string>();
    if (!selectedWorkflow || !focusNodeId) {
      return { upstreamSet: upstream, downstreamSet: downstream };
    }
    const target = selectedWorkflow.nodes.find((n) => n.nodeId === focusNodeId);
    if (target) {
      for (const dep of target.dependencies) upstream.add(dep);
    }
    for (const node of selectedWorkflow.nodes) {
      if (node.dependencies.includes(focusNodeId)) {
        downstream.add(node.nodeId);
      }
    }
    return { upstreamSet: upstream, downstreamSet: downstream };
  }, [selectedWorkflow, focusNodeId]);

  const measureEdges = useCallback(() => {
    const stageEl = stageRef.current;
    if (!stageEl || !selectedWorkflow) {
      setEdges([]);
      return;
    }
    const stageRect = stageEl.getBoundingClientRect();
    const nextEdges: DagEdge[] = [];

    for (const node of selectedWorkflow.nodes) {
      const toEl = nodeRefs.current.get(node.nodeId);
      if (!toEl) continue;
      const toRect = toEl.getBoundingClientRect();
      const x2 = toRect.left - stageRect.left;
      const y2 = toRect.top - stageRect.top + toRect.height / 2;

      for (const depId of node.dependencies) {
        const fromEl = nodeRefs.current.get(depId);
        if (!fromEl) continue;
        const fromRect = fromEl.getBoundingClientRect();
        const x1 = fromRect.right - stageRect.left;
        const y1 = fromRect.top - stageRect.top + fromRect.height / 2;
        nextEdges.push({ from: depId, to: node.nodeId, x1, y1, x2, y2 });
      }
    }

    setCanvasSize({
      w: Math.ceil(stageEl.scrollWidth),
      h: Math.ceil(stageEl.scrollHeight),
    });
    setEdges(nextEdges);
  }, [selectedWorkflow]);

  useLayoutEffect(() => {
    measureEdges();
    const raf = window.requestAnimationFrame(measureEdges);
    const stageEl = stageRef.current;
    if (!stageEl || typeof ResizeObserver === 'undefined') {
      return () => window.cancelAnimationFrame(raf);
    }
    const observer = new ResizeObserver(() => measureEdges());
    observer.observe(stageEl);
    window.addEventListener('resize', measureEdges);
    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', measureEdges);
    };
  }, [measureEdges, layers]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 lg:py-8 space-y-8 animate-enter">
        {/* Editorial Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-mono tabular-nums text-slate-500">
              {workflows.length}{' '}
              {locale === 'zh' ? '套不可变版本化流程' : 'versioned workflows'}
            </div>
            <h1 className="font-display text-3xl lg:text-[36px] font-bold tracking-tight text-slate-950 leading-[1.12]">
              {t.nav.workflows}
            </h1>
            <p className="text-[15px] text-slate-600 leading-relaxed">
              {t.governance.workflowsDesc}
            </p>
          </div>

          <div className="relative w-full md:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.governance.searchWorkflows}
              className="w-full pl-9 pr-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg focus:outline-none focus:border-[#2563EB] focus:bg-white transition-fast"
            />
          </div>
        </header>

        {/* Horizontal Workflow Catalog Selector Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {filtered.map((wf) => {
            const wfKey = `${wf.workflowId}@${wf.version}`;
            const isSelected =
              selectedWorkflow &&
              `${selectedWorkflow.workflowId}@${selectedWorkflow.version}` === wfKey;
            return (
              <button
                key={wfKey}
                type="button"
                onClick={() => {
                  setSelectedKey(wfKey);
                  trackEvent('governance.workflows.inspect', 'governance', {
                    workflowId: wf.workflowId,
                  });
                }}
                className={`relative overflow-hidden text-left rounded-xl p-4 flex flex-col justify-between gap-4 transition-fast min-w-0 border ${
                  isSelected
                    ? 'bg-white border-[#2563EB]/50 shadow-[0_2px_12px_-2px_rgba(37,99,235,0.18)]'
                    : 'bg-white/75 border-slate-900/[0.08] hover:bg-white hover:border-slate-900/[0.16]'
                }`}
              >
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-0 right-0 h-[2px] bg-[#2563EB]"
                  />
                )}
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className={isSelected ? 'text-[#2563EB] font-medium' : 'text-slate-400'}>
                      v{wf.version}
                    </span>
                    <span className="tabular-nums text-slate-400">
                      {wf.nodes.length} {t.governance.nodesLabel}
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold text-slate-950 line-clamp-1">
                    {wf.name}
                  </h2>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {wf.description}
                  </p>
                </div>

                <div className="text-[11px] font-mono text-slate-400 truncate">
                  {wf.runCount ?? 0} {t.governance.runsLabel}
                </div>
              </button>
            );
          })}
        </div>

        {/* Visual Branching DAG Topology Canvas with Real SVG Bezier Edges */}
        {!selectedWorkflow ? (
          <div className="py-16 text-center rounded-2xl border border-dashed border-slate-900/[0.14] text-sm text-slate-500">
            {t.governance.workflowEmpty}
          </div>
        ) : (
          <section className="space-y-5 animate-enter" key={selectedKey}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900">
                  <GitBranch className="w-4 h-4 text-[#2563EB]" />
                  <span>{t.ui.dagTitle}</span>
                  <span className="font-mono font-normal text-slate-400">
                    {selectedWorkflow.workflowId}@{selectedWorkflow.version}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
                  <span>{t.ui.dagHint}</span>
                  <span className="hidden sm:inline-flex items-center gap-3 font-mono">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-[2px] rounded-full bg-[#2563EB]" />
                      {locale === 'zh' ? '上游依赖' : 'upstream'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-[2px] rounded-full bg-teal-600" />
                      {locale === 'zh' ? '下游节点' : 'downstream'}
                    </span>
                  </span>
                </div>
              </div>

              {onLaunchWorkflow && (
                <button
                  type="button"
                  onClick={() => {
                    trackEvent('governance.workflows.launch', 'workflow', {
                      workflowId: selectedWorkflow.workflowId,
                    });
                    onLaunchWorkflow(selectedWorkflow.workflowId);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] active:scale-[0.98] transition-fast whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{t.actions.launchThisWorkflow}</span>
                </button>
              )}
            </div>

            {/* Interactive Topological Columns + Live SVG Connector Overlay */}
            <div className="dag-canvas border border-slate-900/[0.08] rounded-2xl overflow-x-auto shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
              <div
                ref={stageRef}
                className="relative p-7 lg:p-10 min-w-max"
                onMouseLeave={() => setHoveredNodeId(null)}
              >
                {/* SVG Cubic Bézier Edges Layer */}
                {canvasSize.w > 0 && (
                  <svg
                    width={canvasSize.w}
                    height={canvasSize.h}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-0"
                  >
                    <defs>
                      <marker
                        id="dag-arrow-muted"
                        viewBox="0 0 8 8"
                        refX="7"
                        refY="4"
                        markerWidth="6"
                        markerHeight="6"
                        orient="auto"
                      >
                        <path d="M 0 1 L 7 4 L 0 7 z" fill="rgba(100,116,139,0.45)" />
                      </marker>
                      <marker
                        id="dag-arrow-upstream"
                        viewBox="0 0 8 8"
                        refX="7"
                        refY="4"
                        markerWidth="6"
                        markerHeight="6"
                        orient="auto"
                      >
                        <path d="M 0 1 L 7 4 L 0 7 z" fill="#2563EB" />
                      </marker>
                      <marker
                        id="dag-arrow-downstream"
                        viewBox="0 0 8 8"
                        refX="7"
                        refY="4"
                        markerWidth="6"
                        markerHeight="6"
                        orient="auto"
                      >
                        <path d="M 0 1 L 7 4 L 0 7 z" fill="#0D9488" />
                      </marker>
                    </defs>

                    {edges.map((edge) => {
                      const dx = Math.max(40, (edge.x2 - edge.x1) * 0.55);
                      const d = `M ${edge.x1} ${edge.y1} C ${edge.x1 + dx} ${edge.y1}, ${edge.x2 - dx} ${edge.y2}, ${edge.x2 - 2} ${edge.y2}`;
                      const isUpstreamEdge = focusNodeId !== null && edge.to === focusNodeId;
                      const isDownstreamEdge = focusNodeId !== null && edge.from === focusNodeId;
                      const stroke = isUpstreamEdge
                        ? '#2563EB'
                        : isDownstreamEdge
                          ? '#0D9488'
                          : 'rgba(100, 116, 139, 0.28)';
                      const strokeWidth = isUpstreamEdge || isDownstreamEdge ? 2 : 1.25;
                      const opacity =
                        focusNodeId === null || isUpstreamEdge || isDownstreamEdge ? 1 : 0.35;
                      const markerEnd = isUpstreamEdge
                        ? 'url(#dag-arrow-upstream)'
                        : isDownstreamEdge
                          ? 'url(#dag-arrow-downstream)'
                          : 'url(#dag-arrow-muted)';

                      return (
                        <path
                          key={`${edge.from}->${edge.to}`}
                          d={d}
                          fill="none"
                          stroke={stroke}
                          strokeWidth={strokeWidth}
                          opacity={opacity}
                          markerEnd={markerEnd}
                          style={{
                            transition: 'stroke 180ms ease, opacity 180ms ease, stroke-width 180ms ease',
                          }}
                        />
                      );
                    })}
                  </svg>
                )}

                {/* Topological Node Columns */}
                <div className="relative z-10 flex items-stretch gap-14 min-w-max">
                  {layers.map((layerNodes, layerIdx) => (
                    <div key={layerIdx} className="flex flex-col justify-center gap-4">
                      <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between gap-2 px-1">
                        <span>
                          {t.ui.stepLabel} {String(layerIdx + 1).padStart(2, '0')}
                        </span>
                        {layerNodes.length > 1 && (
                          <span className="text-[#2563EB] font-medium">
                            {t.ui.parallelBadge}
                          </span>
                        )}
                      </div>

                      {layerNodes.map((node) => {
                        const isNodeActive = activeNode?.nodeId === node.nodeId;
                        const isFocused = focusNodeId === node.nodeId;
                        const isUpstream = upstreamSet.has(node.nodeId);
                        const isDownstream = downstreamSet.has(node.nodeId);
                        const dimmed =
                          focusNodeId !== null && !isFocused && !isUpstream && !isDownstream;
                        const typeStyle =
                          NODE_TYPE_STYLE[node.nodeType] ?? NODE_TYPE_STYLE.FUNCTION;

                        return (
                          <button
                            key={node.nodeId}
                            ref={(el) => {
                              if (el) {
                                nodeRefs.current.set(node.nodeId, el);
                              } else {
                                nodeRefs.current.delete(node.nodeId);
                              }
                            }}
                            type="button"
                            onMouseEnter={() => setHoveredNodeId(node.nodeId)}
                            onClick={() => setActiveNodeId(node.nodeId)}
                            className={`relative w-[228px] text-left rounded-xl p-4 transition-fast border overflow-hidden ${
                              isFocused
                                ? `bg-white ${typeStyle.ring} shadow-[0_6px_22px_-6px_rgba(37,99,235,0.25)] -translate-y-0.5`
                                : isUpstream
                                  ? 'bg-white border-[#2563EB]/35 shadow-xs'
                                  : isDownstream
                                    ? 'bg-white border-teal-500/40 shadow-xs'
                                    : isNodeActive
                                      ? 'bg-white border-slate-900/[0.16] shadow-xs'
                                      : 'bg-white/92 border-slate-900/[0.09] hover:bg-white hover:border-slate-900/[0.2]'
                            } ${dimmed ? 'opacity-50' : 'opacity-100'}`}
                          >
                            <span
                              aria-hidden="true"
                              className={`absolute top-0 left-0 right-0 h-[2px] ${typeStyle.accent} ${
                                isFocused ? 'opacity-100' : 'opacity-45'
                              } transition-fast`}
                            />
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span
                                className={`text-[10px] font-mono font-semibold ${typeStyle.text}`}
                              >
                                {node.nodeType}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400 truncate">
                                {node.nodeId}
                              </span>
                            </div>
                            <div className="text-sm font-semibold text-slate-950 leading-snug">
                              {node.stageTitle}
                            </div>
                            {node.outputArtifactType && (
                              <div className="mt-2.5 pt-2 border-t border-slate-900/[0.06] text-[11px] font-mono text-slate-500 truncate">
                                → {node.outputArtifactType}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Selected Node Contract Inspector */}
            {activeNode && (
              <div className="surface-card rounded-2xl p-6 space-y-4 animate-enter">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-900/[0.07]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-display text-lg font-semibold text-slate-950">
                        {activeNode.stageTitle}
                      </h3>
                      <span
                        className={`text-xs font-mono font-medium ${
                          (NODE_TYPE_STYLE[activeNode.nodeType] ?? NODE_TYPE_STYLE.FUNCTION).text
                        }`}
                      >
                        {activeNode.nodeType}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
                      {activeNode.stageDescription}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-slate-400">
                    {activeNode.nodeId}
                  </span>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
                  <div>
                    <dt className="text-slate-400 mb-1">Capability</dt>
                    <dd className="font-mono text-[#2563EB] break-all">
                      {activeNode.capabilityId ?? '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 mb-1">
                      {t.governance.dependenciesLabel}
                    </dt>
                    <dd className="font-mono text-slate-800">
                      {activeNode.dependencies.length > 0
                        ? activeNode.dependencies.join(', ')
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 mb-1">Emitted Schema</dt>
                    <dd className="font-mono text-slate-800">
                      {activeNode.outputArtifactType ?? '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 mb-1">
                      {t.governance.failurePolicyLabel}
                    </dt>
                    <dd className="font-mono text-slate-800">
                      {activeNode.failurePolicy ?? 'STOP'}
                    </dd>
                  </div>
                </dl>

                {activeNode.inputMapping &&
                  Object.keys(activeNode.inputMapping).length > 0 && (
                    <div className="pt-3 border-t border-slate-900/[0.06]">
                      <div className="text-xs text-slate-400 mb-1.5">
                        {t.governance.inputMappingLabel}
                      </div>
                      <div className="flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-xs text-slate-700">
                        {Object.entries(activeNode.inputMapping).map(([k, v]) => (
                          <span key={k}>
                            {k} <span className="text-slate-400">&lt;-</span> {v}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
