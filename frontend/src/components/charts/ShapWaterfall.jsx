import { useState } from 'react';

export default function ShapWaterfall({ explanation, outputLabel = 'generated-variant model output' }) {
  const logOdds = explanation.scale?.includes('log-odds');
  const formatOutput = (x) => logOdds ? x.toFixed(3) : `${(x * 100).toFixed(2)}%`;
  const [limit, setLimit] = useState(6);
  const [selected, setSelected] = useState(null);
  const all = [...explanation.contributions].sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
  const visible = all.slice(0, limit);
  if (all.length > limit) visible.push({ feature: 'Other features combined', contribution: all.slice(limit).reduce((sum, row) => sum + row.contribution, 0), value: null, combined: true });
  const rows = visible.map((row, index) => { const start = explanation.base_value + visible.slice(0, index).reduce((sum, item) => sum + item.contribution, 0); return { ...row, start, end: start + row.contribution }; });
  const points = [explanation.base_value, ...rows.flatMap((r) => [r.start, r.end])];
  const padding = Math.max((Math.max(...points) - Math.min(...points)) * 0.1, 0.01);
  const low = Math.min(...points) - padding;
  const high = Math.max(...points) + padding;
  return <div className="space-y-3">
    <p className="text-xs text-[var(--text-secondary)]">Base {formatOutput(explanation.base_value)} + signed contributions = {formatOutput(explanation.model_output)} {outputLabel}{logOdds ? ` in log-odds; applying sigmoid gives ${(explanation.final_probability * 100).toFixed(2)}% final naming probability` : ''}.</p>
    <label className="flex flex-wrap items-center gap-2 text-xs">Visible factors<select aria-label="Visible SHAP factors" className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1" value={limit} onChange={(e) => setLimit(Number(e.target.value))}><option value={3}>Top 3</option><option value={6}>Top 6</option><option value={10}>Top 10</option><option value={all.length}>All</option></select></label>
    <div className="space-y-2" aria-label="SHAP waterfall contributions">{rows.map((row) => <button key={row.feature} type="button" onClick={() => setSelected(row)} className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)_4rem] items-center gap-2 rounded p-1 text-left text-xs hover:bg-[var(--bg-surface-elevated)]">
      <span className="break-words">{row.feature.startsWith('characters__') ? `Character pattern: ${row.feature.slice(12)}` : row.feature.replace('lexical__', '').replaceAll('_', ' ')}</span><span className="relative block h-5 rounded bg-[var(--bg-surface-elevated)]" aria-hidden="true"><span className={`absolute inset-y-0 rounded ${row.contribution >= 0 ? 'bg-rose-700 dark:bg-rose-400' : 'bg-teal-700 dark:bg-teal-400'}`} style={{ left: `${(Math.min(row.start, row.end) - low) / (high - low) * 100}%`, width: `${Math.abs(row.contribution) / (high - low) * 100}%` }} /></span><span className="text-right font-mono">{row.contribution >= 0 ? '+' : ''}{(row.contribution * (logOdds ? 1 : 100)).toFixed(2)}</span>
    </button>)}</div>
    <p className="text-xs text-[var(--text-secondary)]">Bar positions span {formatOutput(low)} to {formatOutput(high)}. Rose indicates positive and teal negative contributions to the {outputLabel}; signed values are {logOdds ? 'log-odds units before sigmoid' : 'percentage points'}. Select a factor to inspect it. “Other” preserves the full sum.</p>
    {selected && <p role="status" className="rounded border border-[var(--border-subtle)] p-3 text-xs">{selected.feature.replaceAll('_', ' ')}: value {selected.value == null ? (selected.combined ? 'combined' : 'not recorded') : selected.value.toFixed(4)}, contribution {selected.contribution.toFixed(6)} {logOdds ? 'log-odds units' : 'probability units'}. This explains model behavior, not malicious intent.</p>}
  </div>;
}
