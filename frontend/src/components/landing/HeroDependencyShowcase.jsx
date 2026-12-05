import { lazy, Suspense, useMemo, useState } from 'react';
import { ArrowUpRight, Radio } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/utils/cn';

const LazyScene3D = lazy(() => import('./HeroDependencyScene3D'));

const HERO_NETWORK_NODES = [
  {
    id: 'lodash',
    label: 'lodash@4.17.20',
    ecosystem: 'npm',
    statusLabel: 'Vulnerable',
    tone: 'vuln',
    colorHex: 0xf43f5e,
    pos: [-2.35, 1.05, 0.4],
    svgPos: { x: 88, y: 66 },
    summary: 'Package exists on npm, but exact version 4.17.20 matches 4 known security advisories in OSV.',
    action: 'Review the advisories and upgrade past source-supplied fixed boundaries (e.g. 4.17.21 / 4.17.23 / 4.18.0).',
  },
  {
    id: 'requests',
    label: 'requests==2.19.1',
    ecosystem: 'PyPI',
    statusLabel: 'Vulnerable',
    tone: 'vuln',
    colorHex: 0xfb7185,
    pos: [2.35, 0.95, 0.2],
    svgPos: { x: 432, y: 74 },
    summary: 'Package exists on PyPI, but exact version 2.19.1 matches 5 OSV security advisories.',
    action: 'Avoid installing 2.19.1 and inspect the fixed version range before updating.',
  },
  {
    id: 'types-is-number',
    label: '@types/is-number@3.0.0',
    ecosystem: 'npm',
    statusLabel: 'Found • No Known Issues',
    tone: 'exists',
    colorHex: 0x10b981,
    pos: [-2.15, -1.05, 0.5],
    svgPos: { x: 96, y: 214 },
    summary: 'Verified on npm with no matching known OSV advisories at check time.',
    action: 'Confirm this is the package you intended; absence of advisories does not guarantee 100% safety.',
  },
  {
    id: 'react',
    label: 'react@^18.0.0',
    ecosystem: 'npm',
    statusLabel: 'Needs Review',
    tone: 'uncertain',
    colorHex: 0x818cf8,
    pos: [2.25, -1.0, 0.55],
    svgPos: { x: 424, y: 214 },
    summary: 'Uses a version range (^18.0.0), so DepTrust AI cannot check exact-version vulnerabilities.',
    action: 'Pin an exact version (e.g. from your lockfile) to run a complete security check.',
  },
  {
    id: 'hallucinated',
    label: 'ai-fast-utils@1.0.0',
    ecosystem: 'npm',
    statusLabel: 'Not Found',
    tone: 'absent',
    colorHex: 0xf97316,
    pos: [0.0, 1.65, -0.3],
    svgPos: { x: 260, y: 38 },
    summary: 'Not found in the public npm registry after corroborated checks.',
    action: 'Do not run install blindly—check for typos or AI-hallucinated package names.',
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

export function FallbackNetworkSVG({ nodes, selectedId, onSelectNode, className }) {
  return (
    <svg
      viewBox="0 0 520 270"
      className={cn('h-[250px] sm:h-[310px] w-full', className)}
      role="img"
      aria-label="Interactive dependency verification diagram"
    >
      <circle
        cx="260"
        cy="142"
        r="95"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.14"
        strokeDasharray="4 4"
        className="text-[var(--accent-primary)]"
      />
      {nodes.map((node) => {
        const isSelected = node.id === selectedId;
        return (
          <g key={node.id}>
            <line
              x1="260"
              y1="142"
              x2={node.svgPos.x}
              y2={node.svgPos.y}
              stroke="currentColor"
              strokeOpacity={isSelected ? 0.85 : 0.25}
              strokeWidth={isSelected ? 2.2 : 1.25}
              strokeDasharray={node.tone === 'absent' ? '4 3' : undefined}
              className="text-[var(--accent-primary)]"
            />
            <g onClick={() => onSelectNode(node.id)} className="cursor-pointer">
              {isSelected && (
                <circle
                  cx={node.svgPos.x}
                  cy={node.svgPos.y}
                  r="23"
                  fill="none"
                  stroke={`#${node.colorHex.toString(16).padStart(6, '0')}`}
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                />
              )}
              <circle
                cx={node.svgPos.x}
                cy={node.svgPos.y}
                r={isSelected ? 17 : 13}
                fill={`#${node.colorHex.toString(16).padStart(6, '0')}`}
                fillOpacity={isSelected ? 0.95 : 0.72}
              />
              <text
                x={node.svgPos.x}
                y={node.svgPos.y + 30}
                textAnchor="middle"
                className="fill-[var(--text-primary)] font-mono text-[10px] font-medium"
              >
                {node.label}
              </text>
            </g>
          </g>
        );
      })}
      <circle cx="260" cy="142" r="25" fill="#7c3aed" fillOpacity="0.22" stroke="#a78bfa" strokeWidth="2" />
      <text x="260" y="146" textAnchor="middle" className="fill-[var(--text-primary)] font-sans text-[11px] font-semibold">
        Your App
      </text>
    </svg>
  );
}

export function HeroDependencyCanvas({ selectedId, onSelectNode, fullBleed = false }) {
  const { resolvedTheme, reducedMotion } = useTheme();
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

  if (use3D && !sceneUnavailable) {
    return (
      <Suspense
        fallback={
          <FallbackNetworkSVG
            nodes={HERO_NETWORK_NODES}
            selectedId={selectedId}
            onSelectNode={onSelectNode}
            className={fullBleed ? 'h-full' : undefined}
          />
        }
      >
        <LazyScene3D
          nodes={HERO_NETWORK_NODES}
          selectedId={selectedId}
          onSelectNode={onSelectNode}
          isDark={resolvedTheme === 'dark'}
          onUnavailable={setSceneUnavailable}
          fullBleed={fullBleed}
        />
      </Suspense>
    );
  }

  return (
    <FallbackNetworkSVG
      nodes={HERO_NETWORK_NODES}
      selectedId={selectedId}
      onSelectNode={onSelectNode}
      className={fullBleed ? 'h-full' : undefined}
    />
  );
}

export function HeroDependencyHUD({ selectedId, onSelectNode }) {
  const activeNode = HERO_NETWORK_NODES.find((n) => n.id === selectedId) || HERO_NETWORK_NODES[0];

  return (
    <div className="surface-liquid border-beam rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          <Radio className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          Interactive Dependency Telemetry HUD
        </span>
        <span className="font-mono text-[11px] text-[var(--text-secondary)]">
          Click a sphere in 3D space or pill below
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sample dependency nodes">
        {HERO_NETWORK_NODES.map((node) => {
          const active = node.id === selectedId;
          return (
            <button
              key={node.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectNode(node.id)}
              className={cn(
                'rounded-full border px-3 py-1 font-mono text-[11px] transition-all cursor-pointer',
                active
                  ? 'border-[var(--accent-primary)]/55 bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold shadow-xs'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              )}
            >
              {node.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 p-3.5 sm:grid-cols-12 sm:items-center">
        <div className="sm:col-span-7 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
              {activeNode.ecosystem}: {activeNode.label}
            </span>
            <Badge tone={activeNode.tone}>{activeNode.statusLabel}</Badge>
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{activeNode.summary}</p>
        </div>
        <div className="sm:col-span-5 flex items-start gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/70 p-2.5 text-xs text-[var(--text-primary)]">
          <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong className="text-[var(--accent-primary)]">Next:</strong> {activeNode.action}
          </span>
        </div>
      </div>
    </div>
  );
}

export function HeroDependencyShowcase() {
  const [selectedId, setSelectedId] = useState('lodash');
  return (
    <div className="space-y-4">
      <div className="h-[310px] rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 overflow-hidden">
        <HeroDependencyCanvas selectedId={selectedId} onSelectNode={setSelectedId} />
      </div>
      <HeroDependencyHUD selectedId={selectedId} onSelectNode={setSelectedId} />
    </div>
  );
}
