import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Cpu, Radio, X } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/utils/cn';

const LazyScene3D = lazy(() => import('./HeroDependencyScene3D'));

const HERO_NETWORK_NODES = [
  {
    id: 'lodash',
    stepNum: 1,
    label: 'lodash@4.17.20',
    shortLabel: 'lodash@4.17.20',
    ecosystem: 'npm',
    statusLabel: 'Vulnerable (Red)',
    tone: 'vuln',
    colorHex: 0xf43f5e,
    pos: [-1.88, -0.06, -0.98],
    svgPos: { x: 96, y: 66 },
    stageTrace: 'Exact Pin → OSV Matched (4)',
    summary: 'Package exists on npm, but exact version 4.17.20 matches 4 known security advisories in OSV.',
    action: 'Upgrade past source-supplied fixed boundaries (e.g. 4.17.21 / 4.18.0).',
  },
  {
    id: 'requests',
    stepNum: 2,
    label: 'requests==2.19.1',
    shortLabel: 'requests==2.19.1',
    ecosystem: 'PyPI',
    statusLabel: 'Vulnerable (Red)',
    tone: 'vuln',
    colorHex: 0xf43f5e,
    pos: [1.88, -0.06, -0.98],
    svgPos: { x: 424, y: 66 },
    stageTrace: 'Exact Pin → OSV Matched (5)',
    summary: 'Package exists on PyPI, but exact version 2.19.1 matches 5 OSV security advisories.',
    action: 'Avoid installing 2.19.1 and inspect the fixed version boundary before updating.',
  },
  {
    id: 'hallucinated',
    stepNum: 3,
    label: 'ai-fast-utils@1.0.0',
    shortLabel: 'ai-fast-utils@1.0.0',
    ecosystem: 'npm',
    statusLabel: 'Missing / Caution (Amber)',
    tone: 'absent',
    colorHex: 0xf59e0b,
    pos: [-2.06, -0.02, 0.14],
    svgPos: { x: 76, y: 135 },
    stageTrace: 'Corroborated 404 → Absent',
    summary: 'Not found in the public npm registry after corroborated checks with fresh control probe.',
    action: 'Do not run install blindly—check for typos or AI-hallucinated package names.',
  },
  {
    id: 'react',
    stepNum: 4,
    label: 'react@^18.0.0',
    shortLabel: 'react@^18.0.0',
    ecosystem: 'npm',
    statusLabel: 'Uncertain / Review (Violet)',
    tone: 'uncertain',
    colorHex: 0x8b5cf6,
    pos: [2.06, -0.02, 0.14],
    svgPos: { x: 444, y: 135 },
    stageTrace: 'Range Detected → Unresolved',
    summary: 'Uses a version range (^18.0.0), so exact-version security checks remain honestly unverified.',
    action: 'Pin an exact version (e.g. from your lockfile) before scanning advisories.',
  },
  {
    id: 'ml-sample',
    stepNum: 5,
    label: 'ai-helper-x@0.1.0',
    shortLabel: 'ai-helper-x@0.1.0',
    ecosystem: 'PyPI',
    statusLabel: 'Experimental ML / SHAP (Violet)',
    tone: 'uncertain',
    colorHex: 0xa78bfa,
    pos: [1.74, 0.02, 1.18],
    svgPos: { x: 424, y: 204 },
    stageTrace: 'RF Naming + SHAP Trace',
    summary: 'Demonstrates auxiliary naming-pattern Random Forest scoring and SHAP feature attribution.',
    action: 'Always prioritize real registry existence and OSV evidence over naming heuristics.',
  },
  {
    id: 'types-is-number',
    stepNum: 6,
    label: '@types/is-number@3.0.0',
    shortLabel: '@types/is-number@3.0.0',
    ecosystem: 'npm',
    statusLabel: 'No Matched Advisories (Teal)',
    tone: 'exists',
    colorHex: 0x14b8a6,
    pos: [-1.74, 0.02, 1.18],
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

function FallbackNetworkSVG({ nodes, activeId, onSelectNode, onHoverNode }) {
  return (
    <svg
      viewBox="0 0 520 270"
      className="h-full w-full"
      role="img"
      aria-label="Interactive DepTrust AI dependency hardware diagram"
    >
      <rect
        x="72"
        y="34"
        width="376"
        height="202"
        rx="14"
        fill="#070b14"
        stroke="#334155"
        strokeOpacity="0.6"
      />
      <rect
        x="184"
        y="76"
        width="152"
        height="118"
        rx="14"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.16"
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
            <g
              role="button"
              tabIndex={0}
              aria-label={`Select module ${node.stepNum}: ${node.label}`}
              onClick={() => onSelectNode(node.id, { x: (node.svgPos.x / 520) * 520, y: (node.svgPos.y / 270) * 270, cw: 520, ch: 270 }, true)}
              onMouseEnter={() => onHoverNode?.(node.id, { x: (node.svgPos.x / 520) * 520, y: (node.svgPos.y / 270) * 270, cw: 520, ch: 270 })}
              onMouseLeave={() => onHoverNode?.(null, null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectNode(node.id, null, true);
                }
              }}
              className="cursor-pointer"
            >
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
              <circle cx={node.svgPos.x} cy={node.svgPos.y} r="9" fill="#090d16" stroke={hex} strokeWidth="1.2" />
              <text
                x={node.svgPos.x}
                y={node.svgPos.y + 3.5}
                textAnchor="middle"
                className="fill-slate-100 font-mono text-[9.5px] font-bold"
              >
                {node.stepNum}
              </text>
            </g>
          </g>
        );
      })}
      <polygon
        points="232,102 288,102 302,116 302,154 288,168 232,168 218,154 218,116"
        fill="#131929"
        stroke="#a78bfa"
        strokeWidth="1.8"
      />
      <circle cx="260" cy="140" r="18" fill="#22d3ee" fillOpacity="0.16" stroke="#22d3ee" strokeWidth="1.2" />
      <text
        x="260"
        y="118"
        textAnchor="middle"
        className="fill-slate-100 font-sans text-[8.5px] font-bold tracking-wide"
      >
        DepTrust AI
      </text>
    </svg>
  );
}

const TOOLTIP_GLOW_RING = {
  vuln: 'border-rose-400/50 shadow-[0_12px_32px_-8px_rgba(244,63,94,0.28)]',
  absent: 'border-amber-400/50 shadow-[0_12px_32px_-8px_rgba(245,158,11,0.28)]',
  uncertain: 'border-violet-400/50 shadow-[0_12px_32px_-8px_rgba(139,92,246,0.3)]',
  exists: 'border-teal-400/50 shadow-[0_12px_32px_-8px_rgba(20,184,166,0.28)]',
};

export function HeroDependencyShowcase() {
  const { resolvedTheme, reducedMotion } = useTheme();
  const [selectedId, setSelectedId] = useState('lodash');
  const [hoveredId, setHoveredId] = useState(null);
  const [tappedTooltipId, setTappedTooltipId] = useState(null);
  const [tooltipPos, setTooltipPos] = useState(null);
  const [stageWidth, setStageWidth] = useState(540);
  const [sceneUnavailable, setSceneUnavailable] = useState(false);
  const containerRef = useRef(null);
  const stageRef = useRef(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const syncWidth = () => {
      if (el.clientWidth) setStageWidth(el.clientWidth);
    };
    syncWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', syncWidth);
    return () => window.removeEventListener('resize', syncWidth);
  }, []);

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

  const dismissTooltip = useCallback(() => {
    setHoveredId(null);
    setTappedTooltipId(null);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') dismissTooltip();
    };
    const onPointerDownOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        dismissTooltip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDownOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDownOutside);
    };
  }, [dismissTooltip]);

  const handleHoverNode = useCallback((id, pos) => {
    setHoveredId(id);
    if (pos) setTooltipPos(pos);
  }, []);

  const handleSelectNode = useCallback((id, pos, openTooltip = false) => {
    setSelectedId(id);
    if (pos) setTooltipPos(pos);
    if (openTooltip) {
      setTappedTooltipId(id);
    } else {
      setTappedTooltipId(null);
    }
  }, []);

  const effectiveId = hoveredId || selectedId;
  const activeNode = HERO_NETWORK_NODES.find((n) => n.id === effectiveId) || HERO_NETWORK_NODES[0];
  const tooltipId = hoveredId || tappedTooltipId;
  const tooltipNode = tooltipId ? HERO_NETWORK_NODES.find((n) => n.id === tooltipId) : null;

  const effectiveStageWidth = tooltipPos?.cw || stageWidth;
  const canFloatInsideCanvas = Boolean(tooltipNode && effectiveStageWidth >= 500 && hoveredId);

  const computeFloatingStyle = () => {
    if (!tooltipPos || !canFloatInsideCanvas) return undefined;
    const isLeftFlank = tooltipPos.x < tooltipPos.cw * 0.5;
    return {
      top: '10px',
      ...(isLeftFlank ? { left: '10px' } : { right: '10px' }),
    };
  };

  return (
    <div
      ref={containerRef}
      className="surface-liquid border-beam rounded-3xl p-3.5 sm:p-5 space-y-3 shadow-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="inline-flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <Radio className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
          Dependency Intelligence Engine
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-2.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
          <Cpu className="h-3 w-3 text-[var(--accent-secondary)] shrink-0" aria-hidden="true" />
          Illustrative Demonstration
        </span>
      </div>

      {/* Bounded WebGL Hardware Stage */}
      <div
        ref={stageRef}
        className="relative h-[265px] sm:h-[310px] lg:h-[330px] w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#05070e] shadow-inner"
      >
        {use3D && !sceneUnavailable ? (
          <Suspense
            fallback={
              <FallbackNetworkSVG
                nodes={HERO_NETWORK_NODES}
                activeId={effectiveId}
                onSelectNode={handleSelectNode}
                onHoverNode={handleHoverNode}
              />
            }
          >
            <LazyScene3D
              nodes={HERO_NETWORK_NODES}
              selectedId={selectedId}
              hoveredId={hoveredId}
              onSelectNode={handleSelectNode}
              onHoverNode={handleHoverNode}
              onDismissTooltip={dismissTooltip}
              isDark={resolvedTheme === 'dark'}
              onUnavailable={setSceneUnavailable}
            />
          </Suspense>
        ) : (
          <FallbackNetworkSVG
            nodes={HERO_NETWORK_NODES}
            activeId={effectiveId}
            onSelectNode={handleSelectNode}
            onHoverNode={handleHoverNode}
          />
        )}

        {/* Desktop Contextual Floating Tooltip (docked strictly in top-sky band above motherboard so processor & modules remain 100% clear) */}
        {tooltipNode && canFloatInsideCanvas ? (
          <div
            data-hw-tooltip="floating"
            role="status"
            style={computeFloatingStyle()}
            className={cn(
              'pointer-events-none absolute z-20 max-w-[260px] rounded-xl border bg-slate-950/92 px-3 py-2 text-left backdrop-blur-xl transition-all duration-150',
              TOOLTIP_GLOW_RING[tooltipNode.tone] || 'border-violet-400/50'
            )}
          >
            <div className="flex items-center justify-between gap-2 mb-0.5">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-slate-200">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-600 bg-slate-900 text-[9px]">
                  {tooltipNode.stepNum}
                </span>
                {tooltipNode.ecosystem} · {tooltipNode.label}
              </span>
              <Badge tone={tooltipNode.tone} className="text-[9px] px-1.5 py-0 shrink-0">
                {tooltipNode.statusLabel.split(' ')[0]}
              </Badge>
            </div>
            <p className="text-[10px] text-slate-300 leading-snug">
              {tooltipNode.stageTrace} · Click to inspect
            </p>
          </div>
        ) : null}
      </div>

      {/* Anchored Non-Obstructive Mobile / Touch Tooltip Dock (keeps central DepTrust AI core & 1-6 modules 100% clear) */}
      {tooltipNode && !canFloatInsideCanvas ? (
        <div
          data-hw-tooltip="docked"
          role="status"
          className={cn(
            'flex items-start justify-between gap-2 rounded-2xl border bg-[var(--bg-surface)]/95 px-3 py-2 backdrop-blur-xl transition-all',
            TOOLTIP_GLOW_RING[tooltipNode.tone] || 'border-[var(--border-strong)]'
          )}
        >
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] font-mono text-[9px] font-bold">
                {tooltipNode.stepNum}
              </span>
              <span className="font-mono text-[11px] font-semibold text-[var(--text-primary)] break-all">
                {tooltipNode.ecosystem}: {tooltipNode.label}
              </span>
              <Badge tone={tooltipNode.tone} className="text-[9.5px]">
                {tooltipNode.statusLabel}
              </Badge>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {tooltipNode.stageTrace} (Illustrative Demonstration)
            </p>
          </div>
          <button
            type="button"
            onClick={dismissTooltip}
            aria-label="Dismiss hardware tooltip"
            className="shrink-0 rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Synchronized Responsive Package Selectors (1-col <360px, 2-col 360px+, 3-col desktop) */}
      <div
        className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-3 gap-1.5"
        role="group"
        aria-label="Sample dependency modules"
      >
        {HERO_NETWORK_NODES.map((node) => {
          const active = node.id === effectiveId;
          return (
            <button
              key={node.id}
              type="button"
              data-hw-selector={node.id}
              aria-pressed={node.id === selectedId}
              onMouseEnter={() => handleHoverNode(node.id, null)}
              onMouseLeave={() => handleHoverNode(null, null)}
              onClick={() => handleSelectNode(node.id, null, false)}
              className={cn(
                'flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left font-mono text-[10px] transition-all cursor-pointer',
                active
                  ? 'border-[var(--accent-primary)]/55 bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold shadow-xs'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              )}
            >
              <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[9px] font-bold">
                {node.stepNum}
              </span>
              <span className="min-w-0 break-all leading-tight">{node.label}</span>
            </button>
          );
        })}
      </div>

      {/* Synchronized Detailed Evidence Panel */}
      <div
        data-hw-evidence={activeNode.id}
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-3.5 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="font-mono text-xs font-semibold text-[var(--text-primary)] break-all">
              #{activeNode.stepNum} {activeNode.ecosystem}: {activeNode.label}
            </span>
            <span className="rounded-md bg-[var(--bg-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              {activeNode.stageTrace}
            </span>
          </div>
          <Badge tone={activeNode.tone}>{activeNode.statusLabel}</Badge>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{activeNode.summary}</p>
        <p className="flex items-start gap-1.5 text-[11px] font-medium text-[var(--text-primary)]">
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)] mt-0.5" aria-hidden="true" />
          <span>
            <span className="text-[var(--accent-primary)]">Recommended Action:</span> {activeNode.action}
          </span>
        </p>
      </div>
    </div>
  );
}
