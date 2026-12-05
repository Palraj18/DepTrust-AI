import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function getSemanticCategoryColor(name = '') {
  const lower = String(name).toLowerCase();
  if (lower.includes('malicious')) return '#e11d48';
  if (lower.includes('vuln') || lower.includes('confirmed security')) return '#f43f5e';
  if (lower.includes('not found') || lower.includes('missing')) return '#f59e0b';
  if (
    lower.includes('review') ||
    lower.includes('uncertain') ||
    lower.includes('suspicious') ||
    lower.includes('unsupported')
  ) {
    return '#8b5cf6';
  }
  if (lower.includes('exists') || lower.includes('verified') || lower.includes('no known') || lower.includes('clean')) {
    return '#14b8a6';
  }
  return '#64748b';
}

export function RiskDistributionChart({ data = [] }) {
  const nonZero = data.filter((item) => (item.value || 0) > 0);
  const total = data.reduce((acc, item) => acc + (item.value || 0), 0);

  if (!data.length || total === 0) {
    return (
      <div className="flex h-52 items-center justify-center text-xs text-[var(--text-muted)]">
        No dependency assessment data in current session.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-12 items-center">
        <div className="h-52 w-full md:col-span-8">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                axisLine={{ stroke: 'var(--border-subtle)' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'var(--accent-soft)' }}
                contentStyle={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: 'var(--text-primary)',
                }}
                itemStyle={{ color: 'var(--text-primary)' }}
                labelStyle={{ color: 'var(--text-secondary)', fontWeight: 600 }}
              />
              <Bar dataKey="value" name="Dependencies" radius={[8, 8, 0, 0]} maxBarSize={42}>
                {data.map((entry) => (
                  <Cell key={entry.name} fill={getSemanticCategoryColor(entry.name)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="h-44 w-full md:col-span-4 relative flex items-center justify-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={nonZero}
                dataKey="value"
                nameKey="name"
                innerRadius={38}
                outerRadius={58}
                paddingAngle={3}
                stroke="none"
              >
                {nonZero.map((entry) => (
                  <Cell key={entry.name} fill={getSemanticCategoryColor(entry.name)} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: 'var(--text-primary)',
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono text-lg font-bold tabular-nums text-[var(--text-primary)]">
              {total}
            </span>
            <span className="font-mono text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">
              Units
            </span>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
              <th className="py-1.5 font-medium">Observation Category</th>
              <th className="py-1.5 text-right font-medium">Units</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => {
              const color = getSemanticCategoryColor(row.name);
              return (
                <tr key={row.name} className="border-b border-[var(--border-subtle)]/60 last:border-0">
                  <td className="py-1.5 text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                        aria-hidden="true"
                      />
                      {row.name}
                    </span>
                  </td>
                  <td className="py-1.5 text-right font-mono font-medium text-[var(--text-primary)] tabular-nums">
                    {row.value}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
