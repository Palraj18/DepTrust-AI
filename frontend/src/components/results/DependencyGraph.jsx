import { useEffect, useMemo, useState } from 'react';
import { LocateFixed, Maximize2, Minimize2, RotateCcw, Search } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { Background, Controls, Position, ReactFlow } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Button } from '@/components/ui/Button';
import { Input, NativeSelect } from '@/components/ui/Input';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { ConceptTooltip } from '@/components/ui/Tooltip';
import { formatDepthDescription, formatGraphSecurityState } from '@/utils/classification';
import { UNKNOWN_VERSION_RECOMMENDED_ACTION } from '@/utils/terminology';
import { cn } from '@/utils/cn';

const fitOptions = { padding: 0.18, maxZoom: 1.15 };

function nodeTone(state) {
  if (state === 'reported_malicious') return 'malicious';
  if (state === 'vulnerable') return 'vuln';
  if (state === 'missing' || state === 'version_missing') return 'absent';
  if (state === 'no_known_matches') return 'exists';
  return 'uncertain';
}

export default function DependencyGraph({ graph, onSelect }) {
  const { resolvedTheme } = useTheme();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [ecosystem, setEcosystem] = useState('all');
  const [depth, setDepth] = useState(32);
  const [limit, setLimit] = useState(80);
  const [selected, setSelected] = useState(null);
  const [collapsed, setCollapsed] = useState([]);
  const [page, setPage] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [flowInstance, setFlowInstance] = useState(null);
  const [hovered, setHovered] = useState(null);

  useEffect(() => {
    if (!fullscreen || typeof window === 'undefined') return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  const visible = useMemo(() => {
    const matches = graph.nodes.filter(
      (n) =>
        n.kind === 'package' &&
        `${n.name} ${n.version || ''} ${n.file}`.toLowerCase().includes(search.toLowerCase()) &&
        (ecosystem === 'all' || n.ecosystem === ecosystem) &&
        (n.depth == null || n.depth <= depth) &&
        (filter === 'all' ||
          (filter === 'direct' && n.depth === 1) ||
          (filter === 'transitive' && n.depth > 1) ||
          (filter === 'ml' && n.ml_state === 'naming_indicator') ||
          (filter === 'missing' && ['missing', 'version_missing'].includes(n.security_state)) ||
          n.security_state === filter)
    );
    const ids = new Set(matches.flatMap((n) => [n.id, ...(n.path || [])]));
    return graph.nodes.filter(
      (n) => ids.has(n.id) && !collapsed.some((id) => n.id !== id && (n.path || []).includes(id))
    );
  }, [graph, search, filter, ecosystem, depth, collapsed]);

  const model = useMemo(() => {
    const rows = {};
    const shown = visible.slice(0, Math.min(limit, 250));
    const ids = new Set(shown.map((n) => n.id));
    const path = new Set(
      (selected?.path || []).map((id, i, list) => (i ? `${list[i - 1]}:${id}` : ''))
    );
    const connectedIds = new Set(selected ? [selected.id, ...(selected.path || [])] : []);
    if (selected) {
      for (const e of graph.edges) {
        if (e.source === selected.id || e.target === selected.id) {
          connectedIds.add(e.source);
          connectedIds.add(e.target);
        }
      }
    }

    return {
      nodes: shown.map((n) => {
        const layer = n.depth ?? 1;
        const row = rows[layer] || 0;
        rows[layer] = row + 1;
        const isDanger = ['vulnerable', 'reported_malicious'].includes(n.security_state);
        const isMissing = ['missing', 'version_missing'].includes(n.security_state);
        const isSafe = n.security_state === 'no_known_matches';
        const isSelectedNode = selected?.id === n.id;
        const isConnected = !selected || connectedIds.has(n.id);

        const accentStripe = isSelectedNode
          ? '#a78bfa'
          : isDanger
          ? '#f43f5e'
          : isMissing
          ? '#f59e0b'
          : isSafe
          ? '#14b8a6'
          : '#8b5cf6';

        return {
          id: n.id,
          type: n.kind === 'project' ? 'input' : 'default',
          sourcePosition: Position.Right,
          targetPosition: Position.Left,
          position: { x: Math.min(layer, 10) * 370, y: row * 144 },
          data: {
            label: (
              <div
                title={`${n.name}@${n.version || (n.kind === 'project' ? 'Not specified' : 'Exact version unknown')} (${formatGraphSecurityState(n)})`}
                className="space-y-1.5 text-left text-xs"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: accentStripe }}
                      aria-hidden="true"
                    />
                    <strong className="block break-all font-mono text-[11px]">{n.name}</strong>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {n.ecosystem && (
                      <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-1 py-0.5 font-mono text-[9px] text-[var(--text-secondary)]">
                        {n.ecosystem}
                      </span>
                    )}
                    {n.depth != null && n.kind === 'package' && (
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--text-muted)]">
                        {n.depth === 1 ? 'direct' : `d${n.depth}`}
                      </span>
                    )}
                  </div>
                </div>
                <span className="block font-mono text-[10px] text-[var(--text-secondary)]">
                  {n.version || (n.kind === 'project' ? 'Not specified' : 'Exact version unknown')}
                </span>
                <span className="block text-[10px] text-[var(--text-muted)]">
                  {formatGraphSecurityState(n)}
                </span>
              </div>
            ),
          },
          style: {
            width: 232,
            background: 'var(--bg-surface)',
            color: 'var(--text-primary)',
            opacity: isConnected ? 1 : 0.36,
            transition: 'opacity 180ms ease, box-shadow 180ms ease',
            borderRadius: '14px',
            border: `1.5px solid ${isSelectedNode ? '#a78bfa' : 'var(--border-strong)'}`,
            borderTop: `3px solid ${accentStripe}`,
            boxShadow: isSelectedNode ? '0 0 0 3px var(--accent-ring)' : 'var(--shadow-card)',
          },
        };
      }),
      edges: graph.edges
        .filter((e) => ids.has(e.source) && ids.has(e.target))
        .map((e, i) => {
          const onSelectedPath =
            path.has(`${e.source}:${e.target}`) ||
            (selected && (e.source === selected.id || e.target === selected.id));
          return {
            id: `edge-${i}`,
            source: e.source,
            target: e.target,
            animated: Boolean(onSelectedPath || (!selected && graph.edges.length <= 10)),
            label: e.relation.replaceAll('_', ' '),
            style: {
              stroke: onSelectedPath ? '#a78bfa' : 'var(--text-muted)',
              strokeWidth: onSelectedPath ? 2.5 : 1.15,
              opacity: !selected || onSelectedPath ? 1 : 0.32,
              strokeDasharray: e.relation === 'source_import' ? '4 4' : undefined,
            },
            labelStyle: { fill: 'var(--text-primary)', fontSize: 10, fontWeight: 500 },
            labelBgStyle: { fill: 'var(--bg-surface)', fillOpacity: 0.94 },
            labelBgPadding: [6, 3],
            labelBgBorderRadius: 6,
          };
        }),
    };
  }, [visible, limit, selected, graph.edges]);

  const choose = (id) => {
    const node = graph.nodes.find((n) => n.id === id);
    setSelected(node);
    onSelect?.(node);
  };

  return (
    <div className="min-w-0 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <label htmlFor="graph-search" className="block text-xs font-medium text-[var(--text-secondary)]">
            Search graph
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              id="graph-search"
              aria-label="Search graph"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Package, version, file..."
              className="pl-8"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="graph-filter" className="block text-xs font-medium text-[var(--text-secondary)]">
            Graph filter
          </label>
          <NativeSelect
            id="graph-filter"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(0);
            }}
          >
            {[
              ['all', 'All dependencies'],
              ['vulnerable', 'Confirmed security issues'],
              ['version_unresolved', 'Exact version unknown'],
              ['missing', 'Missing registry names'],
              ['reported_malicious', 'Reported malicious'],
              ['ml', 'Experimental naming indicator'],
              ['direct', 'Direct dependency (Depth 1)'],
              ['transitive', 'Transitive dependency (Depth 2+)'],
            ].map(([v, text]) => (
              <option key={v} value={v}>
                {text}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="space-y-1">
          <label htmlFor="graph-eco" className="block text-xs font-medium text-[var(--text-secondary)]">
            Ecosystem
          </label>
          <NativeSelect
            id="graph-eco"
            value={ecosystem}
            onChange={(e) => {
              setEcosystem(e.target.value);
              setPage(0);
            }}
          >
            <option value="all">All ecosystems</option>
            <option>npm</option>
            <option>PyPI</option>
          </NativeSelect>
        </div>

        <div className="space-y-1">
          <label htmlFor="graph-depth" className="block text-xs font-medium text-[var(--text-secondary)]">
            Maximum depth
          </label>
          <Input
            id="graph-depth"
            type="number"
            min={0}
            max={32}
            value={depth}
            onChange={(e) => {
              setDepth(Math.max(0, Math.min(32, Number(e.target.value))));
              setPage(0);
            }}
          />
        </div>
      </div>

      {/* Interactive Legend & Fullscreen Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/55 px-4 py-2.5 text-[11px] text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" aria-hidden="true" />
            Vulnerable / Malicious
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" aria-hidden="true" />
            Missing name / version
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-400" aria-hidden="true" />
            Selected path
          </span>
          <span>Dashed edge: source import • Showing up to 250 nodes</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => flowInstance?.fitView?.({ padding: 0.18, maxZoom: 1.15, duration: 280 })}
          >
            <LocateFixed className="h-3.5 w-3.5" />
            Fit view
          </Button>
          {(search || filter !== 'all' || ecosystem !== 'all' || depth !== 32 || selected) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setFilter('all');
                setEcosystem('all');
                setDepth(32);
                setSelected(null);
                setPage(0);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filters
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setFullscreen((f) => !f)}
          >
            {fullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                Exit full screen
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                Expand view
              </>
            )}
          </Button>
        </div>
      </div>

      <div
        className={cn(
          'relative min-w-0 overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] shadow-inner',
          fullscreen ? 'fixed inset-4 z-50 h-auto shadow-2xl' : 'h-[450px]'
        )}
        aria-label="Interactive dependency graph"
      >
        {hovered && (
          <div className="pointer-events-none absolute bottom-3 left-14 z-10 max-w-[280px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md space-y-1">
            <div className="flex items-center justify-between gap-2">
              <strong className="font-mono text-[var(--text-primary)] truncate">{hovered.name}</strong>
              {hovered.ecosystem && (
                <NeutralPill className="font-mono text-[9.5px]">{hovered.ecosystem}</NeutralPill>
              )}
            </div>
            <p className="font-mono text-[10.5px] text-[var(--text-secondary)]">
              {hovered.version || (hovered.kind === 'project' ? 'Not specified' : 'Exact version unknown')} ·{' '}
              {formatDepthDescription(hovered.depth)}
            </p>
            <p className="text-[10.5px] text-[var(--text-muted)]">
              Status: {formatGraphSecurityState(hovered)}
            </p>
          </div>
        )}
        {fullscreen && (
          <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => flowInstance?.fitView?.({ padding: 0.18, maxZoom: 1.15, duration: 280 })}
            >
              <LocateFixed className="h-3.5 w-3.5" />
              Fit view
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setFullscreen(false)}>
              <Minimize2 className="h-3.5 w-3.5" />
              Exit full screen
            </Button>
          </div>
        )}
        <ReactFlow
          nodes={model.nodes}
          edges={model.edges}
          onInit={setFlowInstance}
          fitView
          fitViewOptions={fitOptions}
          nodesDraggable={false}
          nodesConnectable={false}
          onNodeClick={(_, node) => choose(node.id)}
          onNodeMouseEnter={(_, node) => setHovered(graph.nodes.find((n) => n.id === node.id) || null)}
          onNodeMouseLeave={() => setHovered(null)}
          colorMode={resolvedTheme}
          minZoom={0.1}
        >
          <Background gap={22} size={1} />
          <Controls />
        </ReactFlow>
      </div>

      <div className="flex flex-wrap gap-2">
        {limit < Math.min(visible.length, 250) && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setLimit((n) => Math.min(250, n + 80))}
          >
            Expand graph
          </Button>
        )}
        {selected && (
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setCollapsed((old) =>
                old.includes(selected.id)
                  ? old.filter((x) => x !== selected.id)
                  : [...old, selected.id]
              )
            }
          >
            {collapsed.includes(selected.id) ? 'Expand selected branch' : 'Collapse selected branch'}
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={() => setCollapsed([])}>
          Expand all evidenced branches
        </Button>
      </div>

      {selected && (
        <div
          className="surface-card rounded-2xl p-4 text-xs space-y-2"
          role="region"
          aria-label="Graph node details"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="font-mono text-sm text-[var(--text-primary)]">{selected.name}</strong>
              {selected.security_state && (
                <span className="inline-flex items-center gap-1">
                  <Badge tone={nodeTone(selected.security_state)}>
                    {formatGraphSecurityState(selected)}
                  </Badge>
                  {selected.security_state === 'version_unresolved' && (
                    <ConceptTooltip concept="needs_review_version_unknown" />
                  )}
                  {selected.security_state === 'no_known_matches' && (
                    <ConceptTooltip concept="no_matched_advisories" />
                  )}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <NeutralPill>{formatDepthDescription(selected.depth)}</NeutralPill>
                <ConceptTooltip concept="dependency_depth" />
              </span>
            </div>
            <Button variant="outline" size="sm" onClick={() => onSelect?.(selected)}>
              Inspect package evidence
            </Button>
          </div>
          {!selected.version && selected.kind !== 'project' && (
            <p className="text-violet-700 dark:text-violet-300 font-medium">
              Exact version unknown. {UNKNOWN_VERSION_RECOMMENDED_ACTION}
            </p>
          )}
          <p className="break-all font-mono text-[11px] text-[var(--text-muted)]">
            {selected.purl || selected.file}
          </p>
          <p className="break-words text-[var(--text-secondary)]">
            Evidenced path:{' '}
            <span className="font-mono text-[var(--text-primary)]">
              {(selected.path || [])
                .map((id) => graph.nodes.find((n) => n.id === id)?.name)
                .join(' → ') || 'Unknown'}
            </span>
          </p>
        </div>
      )}

      <div className="dt-table-wrap" role="region" aria-label="Dependency graph table" tabIndex={0}>
        <table className="dt-table min-w-[620px]">
          <caption className="px-3.5 py-2.5 text-left font-medium text-[var(--text-secondary)]">
            Searchable inventory table — {visible.length} matching/context components
          </caption>
          <thead>
            <tr>
              <th>Package / project</th>
              <th>
                <span className="inline-flex items-center gap-1">
                  <span>Version</span>
                  <ConceptTooltip concept="exact_version_unknown" />
                </span>
              </th>
              <th>
                <span className="inline-flex items-center gap-1">
                  <span>Depth</span>
                  <ConceptTooltip concept="dependency_depth" />
                </span>
              </th>
              <th>
                <span className="inline-flex items-center gap-1">
                  <span>Observation</span>
                  <ConceptTooltip concept="confirmed_security_issues" />
                </span>
              </th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {visible.slice(page * 100, page * 100 + 100).map((n) => (
              <tr key={n.id}>
                <th className="break-all font-mono font-medium text-[var(--text-primary)]">
                  {n.name}
                </th>
                <td className="font-mono text-[var(--text-secondary)]">
                  {n.version || (n.kind === 'project' ? 'Not specified' : 'Exact version unknown')}
                </td>
                <td className="font-mono">{formatDepthDescription(n.depth)}</td>
                <td>
                  <span className="inline-flex items-center gap-1">
                    <span>{formatGraphSecurityState(n)}</span>
                    {n.security_state === 'version_unresolved' && (
                      <ConceptTooltip concept="needs_review_version_unknown" />
                    )}
                    {n.security_state === 'no_known_matches' && (
                      <ConceptTooltip concept="no_matched_advisories" />
                    )}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="cursor-pointer font-medium text-[var(--accent-primary)] underline"
                    onClick={() => choose(n.id)}
                  >
                    Inspect {n.name}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={!page} onClick={() => setPage((n) => n - 1)}>
          Previous components
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={(page + 1) * 100 >= visible.length}
          onClick={() => setPage((n) => n + 1)}
        >
          Next components
        </Button>
      </div>
    </div>
  );
}
