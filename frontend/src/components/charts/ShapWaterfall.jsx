import { useState } from 'react';
import { NativeSelect } from '@/components/ui/Input';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/Tooltip';

const FEATURE_GLOSSARY = {
  nearest_anchor_distance: {
    label: 'Nearest anchor edit distance',
    detail: 'Minimum Levenshtein edit distance from the normalized name after the scope to a fixed reference anchor in the same ecosystem. Transposition is not a single edit.',
  },
  anchor_jaro_winkler: {
    label: 'Jaro-Winkler name similarity',
    detail: 'Maximum Jaro-Winkler similarity (0 to 1) between the normalized name after the scope and the fixed reference anchors in the same ecosystem.',
  },
  adjacent_repeat_count: {
    label: 'Adjacent character repeat count',
    detail: 'Number of immediately repeated characters (often seen in keyboard typos or repeated-char perturbations).',
  },
  vowel_ratio: {
    label: 'Vowel character ratio',
    detail: 'Count of a, e, i, o, u divided by all characters in the normalized name after the scope, including digits and separators in the denominator.',
  },
  unique_character_ratio: {
    label: 'Unique character ratio',
    detail: 'Distinct characters divided by the length of the normalized name after the scope.',
  },
  longest_token: {
    label: 'Longest token length',
    detail: 'Length of the longest token after splitting the normalized name after the scope on hyphens, dots, or underscores.',
  },
  name_length: {
    label: 'Package name length',
    detail: 'Character count of the normalized package name after removing any npm scope and slash.',
  },
  hyphen_count: {
    label: 'Hyphen count',
    detail: 'Number of hyphens in the normalized name after the scope; dots and underscores are not counted here.',
  },
  entropy_bits: { label: 'Character entropy', detail: 'Shannon entropy in bits of the character-frequency distribution in the normalized name after the scope.' },
  digit_ratio: { label: 'Digit ratio', detail: 'Digit characters divided by all characters in the normalized name after the scope.' },
  separator_ratio: { label: 'Separator ratio', detail: 'Hyphens, dots, and underscores divided by all characters in the normalized name after the scope.' },
  underscore_count: { label: 'Underscore count', detail: 'Number of underscores in the normalized name after the scope. PyPI normalization converts underscores and dots to hyphens first.' },
  token_count: { label: 'Token count', detail: 'Number of tokens from splitting the normalized name after the scope on each hyphen, dot, or underscore, including empty tokens.' },
  triple_repeat: { label: 'Triple character repeat', detail: '1 if the normalized name after the scope contains the same character at least three times consecutively; otherwise 0.' },
  starts_py: { label: 'Python-style prefix', detail: '1 if the normalized name after the scope starts with py or python; otherwise 0. This does not verify the ecosystem.' },
  ends_utils: { label: 'Utility-style suffix', detail: '1 if the normalized name after the scope ends with utils, helper, or tools; otherwise 0.' },
  scope_present: { label: 'npm scope present', detail: '1 if the normalized identifier starts with @; otherwise 0.' },
  scope_length: { label: 'npm scope length', detail: 'Length of the npm scope including @ and excluding the slash; 0 for an unscoped name.' },
  ecosystem_npm: { label: 'npm ecosystem', detail: '1 for npm input and 0 for PyPI input. This is the declared ecosystem, not a property inferred from the spelling.' },
};

function describeShapFeature(feature = '') {
  if (feature.startsWith('characters__')) {
    const ch = feature.slice(12);
    return {
      label: `Character pattern: ${ch}`,
      detail: `Frequency/presence of character n-gram "${ch}" learned from synthetic naming-variant splits.`,
    };
  }
  const cleanKey = feature.replace(/^lexical__/, '');
  if (FEATURE_GLOSSARY[cleanKey]) return FEATURE_GLOSSARY[cleanKey];
  return {
    label: cleanKey.replaceAll('_', ' '),
    detail: 'Lexical property computed purely from the package name string (never network, install, or behavior signals).',
  };
}

export default function ShapWaterfall({
  explanation,
  outputLabel = 'generated-variant model output',
  hideSummary = false,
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
  const span = Math.max(high - low, 1e-6);
  const basePct = ((explanation.base_value - low) / span) * 100;
  const outPct = ((explanation.model_output - low) / span) * 100;
  const selectedMeta = selected ? describeShapFeature(selected.feature) : null;

  return (
    <div className="space-y-4">
      {!hideSummary && (
        <div className="grid gap-2.5 sm:grid-cols-3 text-xs">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Expected base value E[f(x)]
            </span>
            <p className="mt-0.5 font-mono font-semibold text-[var(--text-primary)] tabular-nums">
              {formatOutput(explanation.base_value)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Explained output f(x)
            </span>
            <p className="mt-0.5 font-mono font-semibold text-[var(--accent-primary)] tabular-nums">
              {formatOutput(explanation.model_output)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              {logOdds ? 'Calibrated probability' : 'Cumulative net shift'}
            </span>
            <p className="mt-0.5 font-mono font-semibold text-[var(--text-primary)] tabular-nums">
              {logOdds
                ? `applying sigmoid gives ${(explanation.final_probability * 100).toFixed(2)}% final naming probability`
                : `${explanation.model_output - explanation.base_value >= 0 ? '+' : ''}${((explanation.model_output - explanation.base_value) * 100).toFixed(2)} pts`}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3.5 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" aria-hidden="true" />
            Increases output
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-teal-500" aria-hidden="true" />
            Decreases output
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[10px]">
            <span className="h-3 w-px border-l border-dashed border-[var(--text-muted)]" aria-hidden="true" />
            Base {formatOutput(explanation.base_value)}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[10px]">
            <span className="h-3 w-0.5 bg-[var(--accent-primary)]" aria-hidden="true" />
            Output {formatOutput(explanation.model_output)}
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
              <option value={all.length}>All ({all.length})</option>
            </NativeSelect>
          </div>
        </label>
      </div>

      <TooltipProvider delayDuration={160}>
        <div
          className="space-y-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
          aria-label="SHAP waterfall contributions"
        >
          {rows.map((row) => {
            const isPositive = row.contribution >= 0;
            const isSelected = selected?.feature === row.feature;
            const meta = describeShapFeature(row.feature);
            const signedShift = `${isPositive ? '+' : ''}${(row.contribution * (logOdds ? 1 : 100)).toFixed(2)} ${logOdds ? 'log-odds' : 'pts'}`;
            return (
              <Tooltip key={row.feature}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setSelected(row)}
                    className={`grid w-full grid-cols-1 min-[420px]:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_5rem] items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] ring-1 ring-[var(--accent-primary)]/50 shadow-xs'
                        : 'hover:bg-[var(--bg-surface-elevated)]'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block break-words font-medium text-[var(--text-primary)]">
                        {row.combined ? 'Other features combined' : meta.label}
                      </span>
                      {row.value != null && (
                        <span className="block font-mono text-[10px] text-[var(--text-muted)]">
                          val: {typeof row.value === 'number' ? row.value.toFixed(3).replace(/\.?0+$/, '') || '0' : String(row.value)}
                        </span>
                      )}
                    </span>

                    <span
                      className="relative block h-6 rounded-md bg-[var(--bg-surface-elevated)] overflow-hidden"
                      aria-hidden="true"
                    >
                      <span
                        className="absolute inset-y-0 w-px border-l border-dashed border-[var(--text-muted)]"
                        style={{ left: `${basePct}%` }}
                      />
                      <span
                        className="absolute inset-y-0 w-0.5 bg-[var(--accent-primary)]/60"
                        style={{ left: `${outPct}%` }}
                      />
                      <span
                        className="absolute inset-y-0.5 w-px bg-[var(--border-strong)]"
                        style={{ left: `${((row.start - low) / span) * 100}%` }}
                      />
                      <span
                        className={`absolute inset-y-1 rounded-sm transition-all duration-300 ${
                          isPositive ? 'bg-rose-500' : 'bg-teal-500'
                        } ${isSelected ? 'ring-1 ring-white/50' : ''}`}
                        style={{
                          left: `${((Math.min(row.start, row.end) - low) / span) * 100}%`,
                          width: `${Math.max((Math.abs(row.contribution) / span) * 100, 1)}%`,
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
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs space-y-1.5">
                  <p className="font-semibold text-[var(--text-primary)]">{meta.label}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">{meta.detail}</p>
                  <p className="font-mono text-[10.5px] text-[var(--text-muted)]">
                    Observed value: {row.value != null ? (typeof row.value === 'number' ? row.value.toFixed(4) : String(row.value)) : row.combined ? 'combined remainder' : 'not recorded'}
                  </p>
                  <p className="font-mono text-[10.5px] text-[var(--text-primary)]">
                    {isPositive ? 'Increases' : 'Decreases'} naming output by {signedShift} ({formatOutput(row.start)} → {formatOutput(row.end)}).
                  </p>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </TooltipProvider>

      <p className="text-xs text-[var(--text-secondary)]">
        Cumulative bars span {formatOutput(low)} to {formatOutput(high)}. Rose indicates positive and teal negative contributions to the {outputLabel}; signed values are{' '}
        {logOdds ? 'log-odds units before sigmoid' : 'percentage points'}. Click any factor bar to inspect its mechanism. “Other” preserves the exact total sum.
      </p>

      {selected && (
        <div
          role="status"
          className="rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-surface-elevated)]/80 p-3.5 space-y-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--text-primary)]">{selectedMeta?.label}</span>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">{selected.feature}</span>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">{selectedMeta?.detail}</p>
          <p className="font-mono text-xs text-[var(--text-primary)]">
            {selected.feature.replaceAll('_', ' ')}: value{' '}
            {selected.value == null
              ? selected.combined
                ? 'combined'
                : 'not recorded'
              : selected.value.toFixed(4)}
            , contribution {selected.contribution >= 0 ? '+' : ''}
            {selected.contribution.toFixed(6)}{' '}
            {logOdds ? 'log-odds units' : 'probability units'} ({formatOutput(selected.start)} → {formatOutput(selected.end)}). This explains model behavior, not malicious intent.
          </p>
        </div>
      )}

      <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 p-3">
        <summary className="cursor-pointer text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
          Accessible data table alternative ({rows.length} cumulative steps)
        </summary>
        <div className="mt-2.5 dt-table-wrap">
          <table className="dt-table min-w-[520px]">
            <thead>
              <tr>
                <th>Feature</th>
                <th>Value</th>
                <th>Cumulative Start</th>
                <th>Contribution</th>
                <th>Cumulative End</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.feature}>
                  <th className="font-mono text-[11px]">{row.feature}</th>
                  <td className="font-mono">{row.value == null ? '—' : row.value.toFixed(4)}</td>
                  <td className="font-mono">{formatOutput(row.start)}</td>
                  <td className="font-mono">
                    {row.contribution >= 0 ? '+' : ''}
                    {row.contribution.toFixed(4)}
                  </td>
                  <td className="font-mono">{formatOutput(row.end)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
