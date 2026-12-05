import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const BAR_COLORS = [
  '#8b5cf6',
  '#10b981',
  '#f59e0b',
  '#f97316',
  '#f43f5e',
  '#38bdf8',
  '#64748b',
];

export function RiskDistributionChart({ data = [] }) {
  if (!data.length) {
    return (
      <div className="flex h-52 items-center justify-center text-xs text-[var(--text-muted)]">
        No dependency assessment data in current session.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="h-52 w-full">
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
            />
            <Bar dataKey="value" name="Dependencies" radius={[8, 8, 0, 0]} maxBarSize={42}>
              {data.map((entry, idx) => (
                <Cell key={entry.name} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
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
            {data.map((row) => (
              <tr key={row.name} className="border-b border-[var(--border-subtle)]/60 last:border-0">
                <td className="py-1.5 text-[var(--text-secondary)]">{row.name}</td>
                <td className="py-1.5 text-right font-mono text-[var(--text-primary)]">{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
