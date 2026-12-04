import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Database, FileCode2, Lightbulb, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/utils/cn';

const SCENARIOS = [
  {
    id: 'lodash',
    label: 'npm: lodash@4.17.20',
    spec: '"lodash": "4.17.20"',
    stages: [
      { title: 'Bounded Parser', value: 'npm • exact 4.17.20', tone: 'exists' },
      { title: 'Registry Check', value: 'exists • version exists', tone: 'exists' },
      { title: 'Exact OSV Query', value: 'matched (4 advisories)', tone: 'vuln' },
      { title: 'Rule Engine', value: 'high triage • rules 0/30', tone: 'vuln' },
    ],
    note: 'Recorded in live integration check: registry existence does not imply safety when OSV matches exact-version advisories.',
  },
  {
    id: 'requests',
    label: 'PyPI: requests==2.19.1',
    spec: 'requests[socks]==2.19.1; python_version < "3.12"',
    stages: [
      { title: 'Bounded Parser', value: 'PyPI • exact 2.19.1 + marker', tone: 'exists' },
      { title: 'Registry Check', value: 'exists • version exists', tone: 'exists' },
      { title: 'Exact OSV Query', value: 'matched (5 advisories)', tone: 'vuln' },
      { title: 'Rule Engine', value: 'conditional marker preserved', tone: 'vuln' },
    ],
    note: 'Environment markers are retained as conditional context without evaluating against the scanner host OS.',
  },
  {
    id: 'react',
    label: 'npm: react@^18.0.0',
    spec: '"react": "^18.0.0"',
    stages: [
      { title: 'Bounded Parser', value: 'npm • range ^18.0.0', tone: 'uncertain' },
      { title: 'Registry Check', value: 'exists • version_unresolved', tone: 'uncertain' },
      { title: 'Exact OSV Query', value: 'skipped (version_unresolved)', tone: 'uncertain' },
      { title: 'Rule Engine', value: 'score: Unavailable (null)', tone: 'unsupported' },
    ],
    note: 'Ranges are never silently resolved to latest. Incomplete large-document fallback keeps missing heuristic inputs null.',
  },
  {
    id: 'absent',
    label: 'Corroborated Absence Probe',
    spec: '"unregistered-package-name": "1.0.0"',
    stages: [
      { title: 'Bounded Parser', value: 'npm • exact 1.0.0', tone: 'exists' },
      { title: 'Registry Check', value: 'not_found_public (2x 404 + ctrl)', tone: 'absent' },
      { title: 'Exact OSV Query', value: 'queried if historical pin', tone: 'unsupported' },
      { title: 'Rule Engine', value: 'high triage: package_not_found', tone: 'absent' },
    ],
    note: 'Requires two public-registry 404s plus a fresh control check; absence does not independently prove AI hallucination.',
  },
];

const MotionDiv = motion.div;
const STAGE_ICONS = [FileCode2, Database, ShieldAlert, Lightbulb];

export function VerificationPipelineDemo() {
  const [selectedId, setSelectedId] = useState('lodash');
  const scenario = SCENARIOS.find((s) => s.id === selectedId) || SCENARIOS[0];

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-lg space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Interactive Evidence Pipeline Preview
        </span>
        <span className="font-mono text-[11px] text-cyan-800 dark:text-cyan-400">
          Based on docs/examples/live_scan.json
        </span>
      </div>

      {/* Scenario Pills */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Verification scenarios">
        {SCENARIOS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === selectedId}
            onClick={() => setSelectedId(item.id)}
            className={cn(
              'rounded-lg px-2.5 py-1.5 font-mono text-[11px] transition-colors cursor-pointer border',
              item.id === selectedId
                ? 'border-cyan-500/40 bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 font-semibold'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Declaration Snippet */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3.5 py-2.5 font-mono text-xs text-[var(--text-primary)]">
        <span className="text-[var(--text-muted)]">Declaration: </span>
        {scenario.spec}
      </div>

      {/* 4 Stage Cards */}
      <MotionDiv
        key={scenario.id}
        initial={{ opacity: 0.4, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="grid gap-2.5 sm:grid-cols-2"
      >
        {scenario.stages.map((stage, idx) => {
          const Icon = STAGE_ICONS[idx];
          return (
            <div
              key={stage.title}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3 space-y-2"
            >
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
                  <Icon className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                  {idx + 1}. {stage.title}
                </span>
                {idx < 3 && <ArrowRight className="h-3 w-3 hidden sm:inline" aria-hidden="true" />}
              </div>
              <Badge tone={stage.tone} className="font-mono text-[11px]">
                {stage.value}
              </Badge>
            </div>
          );
        })}
      </MotionDiv>

      <div className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs text-[var(--text-secondary)]">
        <CheckCircle2 className="h-4 w-4 text-cyan-500 shrink-0 mt-0.5" aria-hidden="true" />
        <span>{scenario.note}</span>
      </div>
    </div>
  );
}
