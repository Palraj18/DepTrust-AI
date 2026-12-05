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

export function EcosystemDistributionChart({ ecosystemCounts = { npm: 0, PyPI: 0 } }) {
  const data = [
    { ecosystem: 'npm', units: ecosystemCounts.npm || 0, color: '#8b5cf6' },
    { ecosystem: 'PyPI', units: ecosystemCounts.PyPI || 0, color: '#38bdf8' },
  ];
  const total = data[0].units + data[1].units;

  if (total === 0) {
    return (
      <div className="flex h-52 items-center justify-center text-xs text-[var(--text-muted)]">
        No ecosystem units recorded yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, left: 6, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" horizontal={false} />
            <XAxis
              type="number"
              allowDecimals={false}
              tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
              axisLine={{ stroke: 'var(--border-subtle)' }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="ecosystem"
              tick={{ fill: 'var(--text-primary)', fontSize: 12, fontWeight: 500 }}
              axisLine={false}
              tickLine={false}
              width={48}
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
            <Bar dataKey="units" name="Assessment Units" radius={[0, 8, 8, 0]} maxBarSize={28}>
              {data.map((entry) => (
                <Cell key={entry.ecosystem} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        {data.map((item) => (
          <div
            key={item.ecosystem}
            className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2"
          >
            <span className="font-mono font-medium text-[var(--text-primary)]">{item.ecosystem}</span>
            <span className="font-mono text-[var(--text-secondary)]">
              {item.units} ({total > 0 ? Math.round((item.units / total) * 100) : 0}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
