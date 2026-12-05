import { useState } from 'react';
import { NativeSelect } from '@/components/ui/Input';

export default function ShapWaterfall({
  explanation,
  outputLabel = 'generated-variant model output',
}) {
  const logOdds = explanation.scale?.includes('log-odds');
  const formatOutput = (x) => (logOdds ? x.toFixed(3) : `${(x * 100).toFixed(2)}%`);
  const [limit, setLimit] = useState(6);
  const [selected, setSelected] = useState(null);

  const all = [...explanation.contributions].sort(
    (a, b) => Math.abs(b.contribution) - Math.abs(a.contribution)
  );
  const visible = all.slice(0, limit);
  if (all.length > limit) {
    visible.push({
      feature: 'Other features combined',
      contribution: all.slice(limit).reduce((sum, row) => sum + row.contribution, 0),
      value: null,
      combined: true,
    });
  }

  const rows = visible.map((row, index) => {
    const start =
      explanation.base_value +
      visible.slice(0, index).reduce((sum, item) => sum + item.contribution, 0);
    return { ...row, start, end: start + row.contribution };
  });

  const points = [explanation.base_value, ...rows.flatMap((r) => [r.start, r.end])];
  const padding = Math.max((Math.max(...points) - Math.min(...points)) * 0.1, 0.01);
  const low = Math.min(...points) - padding;
  const high = Math.max(...points) + padding;
  const basePct = ((explanation.base_value - low) / (high - low)) * 100;

  return (
    <div className="space-y-3.5">
      <div className="grid gap-2.5 sm:grid-cols-3 text-xs">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Base value</span>
          <p className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
            {formatOutput(explanation.base_value)}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Explained output</span>
          <p className="mt-0.5 font-mono font-semibold text-[var(--accent-primary)]">
            {formatOutput(explanation.model_output)}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            {logOdds ? 'Calibrated probability' : 'Range span'}
          </span>
          <p className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
            {logOdds
              ? `applying sigmoid gives ${(explanation.final_probability * 100).toFixed(2)}% final naming probability`
              : `${formatOutput(low)} → ${formatOutput(high)}`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3.5 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" aria-hidden="true" />
            Increases score
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-teal-500" aria-hidden="true" />
            Decreases score
          </span>
        </div>

        <label className="flex items-center gap-2 text-xs">
          <span className="font-medium text-[var(--text-secondary)]">Visible factors</span>
          <div className="w-28">
            <NativeSelect
              aria-label="Visible SHAP factors"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
            >
              <option value={3}>Top 3</option>
              <option value={6}>Top 6</option>
              <option value={10}>Top 10</option>
              <option value={all.length}>All</option>
            </NativeSelect>
          </div>
        </label>
      </div>

      <div
        className="space-y-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
        aria-label="SHAP waterfall contributions"
      >
        {rows.map((row) => {
          const isPositive = row.contribution >= 0;
          const isSelected = selected?.feature === row.feature;
          return (
              <button
                key={row.feature}
                type="button"
                title={`${row.feature}: ${isPositive ? '+' : ''}${row.contribution.toFixed(4)} (${logOdds ? 'log-odds' : 'probability shift'})`}
                onClick={() => setSelected(row)}
                className={`grid w-full grid-cols-1 min-[420px]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_4.5rem] items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--accent-soft)] ring-1 ring-[var(--accent-primary)]/45'
                    : 'hover:bg-[var(--bg-surface-elevated)]'
                }`}
              >
              <span className="break-words font-medium text-[var(--text-primary)]">
                {row.feature.startsWith('characters__')
                  ? `Character pattern: ${row.feature.slice(12)}`
                  : row.feature.replace('lexical__', '').replaceAll('_', ' ')}
              </span>

              <span
                className="relative block h-5 rounded-md bg-[var(--bg-surface-elevated)] overflow-hidden"
                aria-hidden="true"
              >
                <span
                  className="absolute inset-y-0 w-px border-l border-dashed border-[var(--text-muted)]"
                  style={{ left: `${basePct}%` }}
                />
                <span
                  className={`absolute inset-y-0.5 rounded-sm transition-all duration-300 ${
                    isPositive ? 'bg-rose-500' : 'bg-teal-500'
                  }`}
                  style={{
                    left: `${((Math.min(row.start, row.end) - low) / (high - low)) * 100}%`,
                    width: `${Math.max((Math.abs(row.contribution) / (high - low)) * 100, 0.75)}%`,
                  }}
                />
              </span>

              <span
                className={`text-right font-mono font-semibold tabular-nums ${
                  isPositive
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-teal-700 dark:text-teal-300'
                }`}
              >
                {isPositive ? '+' : ''}
                {(row.contribution * (logOdds ? 1 : 100)).toFixed(2)}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-xs text-[var(--text-secondary)]">
        Bar positions span {formatOutput(low)} to {formatOutput(high)}. Rose indicates positive and teal negative contributions to the {outputLabel}; signed values are{' '}
        {logOdds ? 'log-odds units before sigmoid' : 'percentage points'}. Select a factor to inspect it. “Other” preserves the full sum.
      </p>

      {selected && (
        <p
          role="status"
          className="rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--bg-surface-elevated)]/80 p-3 font-mono text-xs text-[var(--text-primary)]"
        >
          {selected.feature.replaceAll('_', ' ')}: value{' '}
          {selected.value == null
            ? selected.combined
              ? 'combined'
              : 'not recorded'
            : selected.value.toFixed(4)}
          , contribution {selected.contribution.toFixed(6)}{' '}
          {logOdds ? 'log-odds units' : 'probability units'}. This explains model behavior, not malicious intent.
        </p>
      )}
    </div>
  );
}
