import { lazy, Suspense, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/utils/cn';

const LazyScene3D = lazy(() => import('./HeroDependencyScene3D'));

const NETWORK_NODES = [
  {
    id: 'lodash',
    label: 'lodash@4.17.20',
    ecosystem: 'npm',
    statusLabel: 'Vulnerable',
    tone: 'vuln',
    colorHex: 0xf43f5e,
    pos: [-2.35, 1.05, 0.4],
    svgPos: { x: 88, y: 66 },
    summary: 'Package exists on npm, but version 4.17.20 has 4 known security issues in OSV.',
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

function FallbackNetworkSVG({ nodes, selectedId, onSelectNode }) {
  return (
    <svg
      viewBox="0 0 520 270"
      className="h-[250px] sm:h-[290px] w-full"
      role="img"
      aria-label="Interactive dependency verification diagram"
    >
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
              strokeOpacity={isSelected ? 0.7 : 0.25}
              strokeWidth={isSelected ? 2 : 1.25}
              className="text-cyan-500"
            />
            <g
              onClick={() => onSelectNode(node.id)}
              className="cursor-pointer"
            >
              <circle
                cx={node.svgPos.x}
                cy={node.svgPos.y}
                r={isSelected ? 18 : 13}
                fill={`#${node.colorHex.toString(16).padStart(6, '0')}`}
                fillOpacity={isSelected ? 0.95 : 0.72}
              />
              <text
                x={node.svgPos.x}
                y={node.svgPos.y + 30}
                textAnchor="middle"
                className="fill-[var(--text-primary)] font-mono text-[10px]"
              >
                {node.label}
              </text>
            </g>
          </g>
        );
      })}
      <circle cx="260" cy="142" r="24" fill="#0891b2" fillOpacity="0.2" stroke="#22d3ee" strokeWidth="2" />
      <text x="260" y="146" textAnchor="middle" className="fill-[var(--text-primary)] font-sans text-[11px] font-semibold">
        Your App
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

  const activeNode = NETWORK_NODES.find((n) => n.id === selectedId) || NETWORK_NODES[0];

  return (
    <div className="surface-liquid rounded-3xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Interactive Dependency Map
        </span>
        <span className="text-[11px] text-[var(--text-secondary)]">
          Click a node below to inspect how DepTrust checks packages
        </span>
      </div>

      <div className="relative rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 overflow-hidden">
        {use3D && !sceneUnavailable ? (
          <Suspense
            fallback={
              <FallbackNetworkSVG
                nodes={NETWORK_NODES}
                selectedId={selectedId}
                onSelectNode={setSelectedId}
              />
            }
          >
            <LazyScene3D
              nodes={NETWORK_NODES}
              selectedId={selectedId}
              onSelectNode={setSelectedId}
              isDark={resolvedTheme === 'dark'}
              onUnavailable={setSceneUnavailable}
            />
          </Suspense>
        ) : (
          <FallbackNetworkSVG
            nodes={NETWORK_NODES}
            selectedId={selectedId}
            onSelectNode={setSelectedId}
          />
        )}
      </div>

      {/* Accessible Keyboard & Touch Node Selector */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sample dependency nodes">
        {NETWORK_NODES.map((node) => {
          const active = node.id === selectedId;
          return (
            <button
              key={node.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedId(node.id)}
              className={cn(
                'rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-all cursor-pointer',
                active
                  ? 'border-cyan-500/45 bg-cyan-500/12 text-[var(--text-primary)] font-semibold shadow-xs'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              {node.label}
            </button>
          );
        })}
      </div>

      {/* Educational Readout */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
            {activeNode.ecosystem}: {activeNode.label}
          </span>
          <Badge tone={activeNode.tone}>{activeNode.statusLabel}</Badge>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{activeNode.summary}</p>
        <p className="text-xs text-[var(--text-primary)]">
          <strong className="text-cyan-800 dark:text-cyan-400">Next step:</strong> {activeNode.action}
        </p>
      </div>
    </div>
  );
}
