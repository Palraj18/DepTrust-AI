import { lazy, Suspense, useMemo, useState } from 'react';
import { ArrowUpRight, Cpu, Radio } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/utils/cn';

const LazyScene3D = lazy(() => import('./HeroDependencyScene3D'));

const HERO_NETWORK_NODES = [
  {
    id: 'lodash',
    label: 'lodash@4.17.20',
    shortLabel: 'lodash@4.17.20',
    ecosystem: 'npm',
    statusLabel: 'Vulnerable (Red)',
    tone: 'vuln',
    colorHex: 0xf43f5e,
    pos: [-1.88, -0.1, -0.98],
    svgPos: { x: 96, y: 66 },
    stageTrace: 'Exact Pin → OSV Matched (4)',
    summary: 'Package exists on npm, but exact version 4.17.20 matches 4 known security advisories in OSV.',
    action: 'Upgrade past source-supplied fixed boundaries (e.g. 4.17.21 / 4.18.0).',
  },
  {
    id: 'requests',
    label: 'requests==2.19.1',
    shortLabel: 'requests==2.19.1',
    ecosystem: 'PyPI',
    statusLabel: 'Vulnerable (Red)',
    tone: 'vuln',
    colorHex: 0xf43f5e,
    pos: [1.88, -0.1, -0.98],
    svgPos: { x: 424, y: 66 },
    stageTrace: 'Exact Pin → OSV Matched (5)',
    summary: 'Package exists on PyPI, but exact version 2.19.1 matches 5 OSV security advisories.',
    action: 'Avoid installing 2.19.1 and inspect the fixed version boundary before updating.',
  },
  {
    id: 'hallucinated',
    label: 'ai-fast-utils@1.0.0',
    shortLabel: 'ai-fast-utils',
    ecosystem: 'npm',
    statusLabel: 'Missing / Caution (Amber)',
    tone: 'absent',
    colorHex: 0xf59e0b,
    pos: [-2.06, -0.06, 0.14],
    svgPos: { x: 76, y: 135 },
    stageTrace: 'Corroborated 404 → Absent',
    summary: 'Not found in the public npm registry after corroborated checks with fresh control probe.',
    action: 'Do not run install blindly—check for typos or AI-hallucinated package names.',
  },
  {
    id: 'react',
    label: 'react@^18.0.0',
    shortLabel: 'react@^18.0.0',
    ecosystem: 'npm',
    statusLabel: 'Uncertain / Review (Violet)',
    tone: 'uncertain',
    colorHex: 0x8b5cf6,
    pos: [2.06, -0.06, 0.14],
    svgPos: { x: 444, y: 135 },
    stageTrace: 'Range Detected → Unresolved',
    summary: 'Uses a version range (^18.0.0), so exact-version security checks remain honestly unverified.',
    action: 'Pin an exact version (e.g. from your lockfile) before scanning advisories.',
  },
  {
    id: 'ml-sample',
    label: 'ai-helper-x@0.1.0',
    shortLabel: 'ai-helper-x (ML)',
    ecosystem: 'PyPI',
    statusLabel: 'Experimental ML / SHAP (Violet)',
    tone: 'uncertain',
    colorHex: 0xa78bfa,
    pos: [1.74, -0.02, 1.18],
    svgPos: { x: 424, y: 204 },
    stageTrace: 'RF Naming + SHAP Trace',
    summary: 'Demonstrates auxiliary naming-pattern Random Forest scoring and SHAP feature attribution.',
    action: 'Always prioritize real registry existence and OSV evidence over naming heuristics.',
  },
  {
    id: 'types-is-number',
    label: '@types/is-number@3.0.0',
    shortLabel: '@types/is-number',
    ecosystem: 'npm',
    statusLabel: 'No Matched Advisories (Teal)',
    tone: 'exists',
    colorHex: 0x14b8a6,
    pos: [-1.74, -0.02, 1.18],
    svgPos: { x: 96, y: 204 },
    stageTrace: 'Registry OK → 0 OSV Matched',
    summary: 'Verified on npm with zero matching known OSV advisories at check time.',
    action: 'Confirm package identity; zero matched advisories never guarantees 100% safety.',
  },
];

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function FallbackNetworkSVG({ nodes, activeId, onSelectNode }) {
  return (
    <svg
      viewBox="0 0 520 270"
      className="h-full w-full"
      role="img"
      aria-label="Interactive dependency verification diagram"
    >
      <rect
        x="184"
        y="76"
        width="152"
        height="118"
        rx="14"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.14"
        strokeDasharray="4 4"
        className="text-[var(--accent-primary)]"
      />
      {nodes.map((node) => {
        const isSelected = node.id === activeId;
        const hex = `#${node.colorHex.toString(16).padStart(6, '0')}`;
        const portX = node.svgPos.x < 260 ? 222 : 298;
        const elbowX = node.svgPos.x < 260 ? node.svgPos.x + 56 : node.svgPos.x - 56;
        return (
          <g key={node.id}>
            <path
              d={`M ${portX} 135 L ${elbowX} 135 L ${elbowX} ${node.svgPos.y} L ${node.svgPos.x} ${node.svgPos.y}`}
              fill="none"
              stroke={isSelected ? hex : 'currentColor'}
              strokeOpacity={isSelected ? 0.9 : 0.28}
              strokeWidth={isSelected ? 2.2 : 1.25}
              strokeDasharray={node.tone === 'absent' ? '4 3' : undefined}
              className={isSelected ? undefined : 'text-[var(--accent-primary)]'}
            />
            <g onClick={() => onSelectNode(node.id)} className="cursor-pointer">
              <rect
                x={node.svgPos.x - 22}
                y={node.svgPos.y - 12}
                width="44"
                height="24"
                rx="4"
                fill={hex}
                fillOpacity={isSelected ? 0.24 : 0.1}
                stroke={isSelected ? '#ffffff' : hex}
                strokeWidth={isSelected ? 1.8 : 1.1}
              />
              <rect x={node.svgPos.x + 11} y={node.svgPos.y - 6} width="5" height="12" rx="1.5" fill={hex} />
              <text
                x={node.svgPos.x}
                y={node.svgPos.y + 24}
                textAnchor="middle"
                className="fill-slate-100 font-mono text-[9.5px] font-medium"
              >
                {node.shortLabel}
              </text>
            </g>
          </g>
        );
      })}
      <polygon
        points="232,102 288,102 302,116 302,154 288,168 232,168 218,154 218,116"
        fill="#7c3aed"
        fillOpacity="0.22"
        stroke="#a78bfa"
        strokeWidth="1.8"
      />
      <circle cx="260" cy="135" r="22" fill="#22d3ee" fillOpacity="0.16" stroke="#22d3ee" strokeWidth="1.2" />
      <text
        x="260"
        y="138"
        textAnchor="middle"
        className="fill-slate-100 font-mono text-[9px] font-semibold tracking-wider"
      >
        CORE-09
      </text>
    </svg>
  );
}

export function HeroDependencyShowcase() {
  const { resolvedTheme, reducedMotion } = useTheme();
  const [selectedId, setSelectedId] = useState('lodash');
  const [hoveredId, setHoveredId] = useState(null);
  const [sceneUnavailable, setSceneUnavailable] = useState(false);

  const use3D = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const prefersReduced =
      reducedMotion === 'always' ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const lowCpu =
      typeof navigator !== 'undefined' &&
      navigator.hardwareConcurrency &&
      navigator.hardwareConcurrency <= 2;
    return !prefersReduced && !lowCpu && !navigator.connection?.saveData && supportsWebGL();
  }, [reducedMotion]);

  const effectiveId = hoveredId || selectedId;
  const activeNode = HERO_NETWORK_NODES.find((n) => n.id === effectiveId) || HERO_NETWORK_NODES[0];

  return (
    <div className="surface-liquid border-beam rounded-3xl p-4 sm:p-5 space-y-3 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="inline-flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <Radio className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          Dependency Intelligence Engine
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-2.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
          <Cpu className="h-3 w-3 text-[var(--accent-secondary)]" aria-hidden="true" />
          Illustrative Demonstration
        </span>
      </div>

      {/* Bounded WebGL Security Core Stage */}
      <div className="relative h-[270px] sm:h-[310px] lg:h-[330px] w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#060913] shadow-inner">
        {use3D && !sceneUnavailable ? (
          <Suspense
            fallback={
              <FallbackNetworkSVG
                nodes={HERO_NETWORK_NODES}
                activeId={effectiveId}
                onSelectNode={setSelectedId}
              />
            }
          >
            <LazyScene3D
              nodes={HERO_NETWORK_NODES}
              selectedId={selectedId}
              hoveredId={hoveredId}
              onSelectNode={setSelectedId}
              onHoverNode={setHoveredId}
              isDark={resolvedTheme === 'dark'}
              onUnavailable={setSceneUnavailable}
            />
          </Suspense>
        ) : (
          <FallbackNetworkSVG
            nodes={HERO_NETWORK_NODES}
            activeId={effectiveId}
            onSelectNode={setSelectedId}
          />
        )}
      </div>

      {/* Interactive Node Selector Chips (hover or click highlights optical path) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5" role="group" aria-label="Sample dependency nodes">
        {HERO_NETWORK_NODES.map((node) => {
          const active = node.id === effectiveId;
          return (
            <button
              key={node.id}
              type="button"
              aria-pressed={node.id === selectedId}
              onMouseEnter={() => setHoveredId(node.id)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => setSelectedId(node.id)}
              className={cn(
                'truncate rounded-full border px-2 py-0.5 text-center font-mono text-[10px] transition-all cursor-pointer',
                active
                  ? 'border-[var(--accent-primary)]/55 bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold shadow-xs'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              )}
            >
              {node.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Live Verification Evidence Panel */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
              {activeNode.ecosystem}: {activeNode.label}
            </span>
            <span className="rounded-md bg-[var(--bg-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              {activeNode.stageTrace}
            </span>
          </div>
          <Badge tone={activeNode.tone}>{activeNode.statusLabel}</Badge>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{activeNode.summary}</p>
        <p className="flex items-start gap-1.5 text-[11px] text-[var(--text-primary)] pt-1.5 border-t border-[var(--border-subtle)]">
          <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong className="text-[var(--accent-primary)]">Recommended Action:</strong> {activeNode.action}
          </span>
        </p>
      </div>
    </div>
  );
}
