import { lazy, Suspense, useMemo, useState } from 'react';
import { ArrowUpRight, Radio, ShieldCheck } from 'lucide-react';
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
    statusLabel: 'Vulnerable',
    tone: 'vuln',
    colorHex: 0xf43f5e,
    pos: [-2.05, 1.05, 0.35],
    svgPos: { x: 96, y: 66 },
    summary: 'Package exists on npm, but exact version 4.17.20 matches 4 known security advisories in OSV.',
    action: 'Upgrade past source-supplied fixed boundaries (e.g. 4.17.21 / 4.18.0).',
  },
  {
    id: 'requests',
    label: 'requests==2.19.1',
    shortLabel: 'requests==2.19.1',
    ecosystem: 'PyPI',
    statusLabel: 'Vulnerable',
    tone: 'vuln',
    colorHex: 0xfb7185,
    pos: [2.08, 0.95, 0.25],
    svgPos: { x: 424, y: 74 },
    summary: 'Package exists on PyPI, but exact version 2.19.1 matches 5 OSV security advisories.',
    action: 'Avoid installing 2.19.1 and inspect the fixed version boundary first.',
  },
  {
    id: 'types-is-number',
    label: '@types/is-number@3.0.0',
    shortLabel: '@types/is-number',
    ecosystem: 'npm',
    statusLabel: 'Found • No Known Issues',
    tone: 'exists',
    colorHex: 0x10b981,
    pos: [-1.95, -1.02, 0.45],
    svgPos: { x: 96, y: 214 },
    summary: 'Verified on npm with no matching known OSV advisories at check time.',
    action: 'Confirm package identity; absence of advisories does not guarantee 100% safety.',
  },
  {
    id: 'react',
    label: 'react@^18.0.0',
    shortLabel: 'react@^18.0.0',
    ecosystem: 'npm',
    statusLabel: 'Needs Review',
    tone: 'uncertain',
    colorHex: 0x818cf8,
    pos: [2.0, -1.0, 0.5],
    svgPos: { x: 424, y: 214 },
    summary: 'Uses a floating range (^18.0.0), so exact-version vulnerabilities cannot be checked.',
    action: 'Pin an exact lockfile version before trusting.',
  },
  {
    id: 'hallucinated',
    label: 'ai-fast-utils@1.0.0',
    shortLabel: 'ai-fast-utils',
    ecosystem: 'npm',
    statusLabel: 'Not Found',
    tone: 'absent',
    colorHex: 0xf97316,
    pos: [0.0, 1.58, -0.2],
    svgPos: { x: 260, y: 40 },
    summary: 'Not found in the public npm registry after corroborated 404 verification checks.',
    action: 'Do not run install blindly—check for typos or AI-hallucinated names.',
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

function FallbackNetworkSVG({ nodes, selectedId, onSelectNode }) {
  return (
    <svg
      viewBox="0 0 520 270"
      className="h-full w-full"
      role="img"
      aria-label="Interactive dependency verification diagram"
    >
      <circle
        cx="260"
        cy="140"
        r="96"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.14"
        strokeDasharray="4 4"
        className="text-[var(--accent-primary)]"
      />
      <circle
        cx="260"
        cy="140"
        r="54"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.2"
        className="text-[var(--accent-secondary)]"
      />
      {nodes.map((node) => {
        const isSelected = node.id === selectedId;
        const hex = `#${node.colorHex.toString(16).padStart(6, '0')}`;
        const midX = (260 + node.svgPos.x) / 2;
        const midY = (140 + node.svgPos.y) / 2 - 14;
        return (
          <g key={node.id}>
            <path
              d={`M 260 140 Q ${midX} ${midY} ${node.svgPos.x} ${node.svgPos.y}`}
              fill="none"
              stroke={isSelected ? hex : 'currentColor'}
              strokeOpacity={isSelected ? 0.85 : 0.25}
              strokeWidth={isSelected ? 2 : 1.2}
              strokeDasharray={node.tone === 'absent' ? '4 3' : undefined}
              className={isSelected ? undefined : 'text-[var(--accent-primary)]'}
            />
            <g onClick={() => onSelectNode(node.id)} className="cursor-pointer">
              <polygon
                points={`${node.svgPos.x},${node.svgPos.y - 12} ${node.svgPos.x + 12},${node.svgPos.y} ${node.svgPos.x},${node.svgPos.y + 12} ${node.svgPos.x - 12},${node.svgPos.y}`}
                fill={hex}
                fillOpacity={isSelected ? 0.92 : 0.65}
                stroke={isSelected ? '#ffffff' : hex}
                strokeWidth={isSelected ? 1.8 : 1}
              />
              <text
                x={node.svgPos.x}
                y={node.svgPos.y + 26}
                textAnchor="middle"
                className="fill-[var(--text-primary)] font-mono text-[10px] font-medium"
              >
                {node.shortLabel}
              </text>
            </g>
          </g>
        );
      })}
      <polygon
        points="260,114 286,140 260,166 234,140"
        fill="#7c3aed"
        fillOpacity="0.24"
        stroke="#a78bfa"
        strokeWidth="2"
      />
      <text
        x="260"
        y="144"
        textAnchor="middle"
        className="fill-[var(--text-primary)] font-sans text-[10px] font-semibold"
      >
        Core
      </text>
    </svg>
  );
}

export function HeroDependencyShowcase() {
  const { resolvedTheme, reducedMotion } = useTheme();
  const [selectedId, setSelectedId] = useState('lodash');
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

  const activeNode = HERO_NETWORK_NODES.find((n) => n.id === selectedId) || HERO_NETWORK_NODES[0];

  return (
    <div className="surface-liquid border-beam rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="inline-flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <Radio className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          Dependency Security Mesh
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-2.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
          <ShieldCheck className="h-3 w-3 text-emerald-400" aria-hidden="true" />
          Illustrative Preview
        </span>
      </div>

      {/* Responsive Bounded WebGL Canvas Stage (never overlaps headline at any zoom) */}
      <div className="relative h-[270px] sm:h-[310px] lg:h-[330px] w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70">
        {use3D && !sceneUnavailable ? (
          <Suspense
            fallback={
              <FallbackNetworkSVG
                nodes={HERO_NETWORK_NODES}
                selectedId={selectedId}
                onSelectNode={setSelectedId}
              />
            }
          >
            <LazyScene3D
              nodes={HERO_NETWORK_NODES}
              selectedId={selectedId}
              onSelectNode={setSelectedId}
              isDark={resolvedTheme === 'dark'}
              onUnavailable={setSceneUnavailable}
            />
          </Suspense>
        ) : (
          <FallbackNetworkSVG
            nodes={HERO_NETWORK_NODES}
            selectedId={selectedId}
            onSelectNode={setSelectedId}
          />
        )}
      </div>

      {/* Node Selector Chips */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sample dependency nodes">
        {HERO_NETWORK_NODES.map((node) => {
          const active = node.id === selectedId;
          return (
            <button
              key={node.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedId(node.id)}
              className={cn(
                'rounded-full border px-2 py-0.5 font-mono text-[10px] transition-all cursor-pointer',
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

      {/* Live Inspection Card */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
            {activeNode.ecosystem}: {activeNode.label}
          </span>
          <Badge tone={activeNode.tone}>{activeNode.statusLabel}</Badge>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{activeNode.summary}</p>
        <p className="flex items-start gap-1.5 text-[11px] text-[var(--text-primary)] pt-1.5 border-t border-[var(--border-subtle)]">
          <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong className="text-[var(--accent-primary)]">Next:</strong> {activeNode.action}
          </span>
        </p>
      </div>
    </div>
  );
}
