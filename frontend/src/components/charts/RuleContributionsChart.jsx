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

const RULE_MAX_WEIGHTS = {
  recent_release: { label: 'Recent Release (<30d)', max: 10 },
  single_release: { label: 'Single Release Only', max: 5 },
  similar_name: { label: 'Curated Name Proximity', max: 15 },
};

export function RuleContributionsChart({ contributions = {} }) {
  const rows = Object.entries(RULE_MAX_WEIGHTS).map(([key, meta]) => {
    const raw = contributions?.[key];
    return {
      key,
      rule: meta.label,
      points: typeof raw === 'number' ? raw : 0,
      rawValue: raw,
      max: meta.max,
    };
  });

  return (
    <div className="space-y-3">
      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 12, left: -18, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
            <XAxis
              dataKey="rule"
              tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
              axisLine={{ stroke: 'var(--border-subtle)' }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 15]}
              allowDecimals={false}
              tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'var(--accent-soft)' }}
              formatter={(value, _name, item) => {
                const raw = item?.payload?.rawValue;
                return [raw === null || raw === undefined ? 'Unavailable (null)' : `${value} / ${item.payload.max} pts`, 'Rule Contribution'];
              }}
              contentStyle={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                borderRadius: '12px',
                fontSize: '12px',
                color: 'var(--text-primary)',
              }}
            />
            <Bar dataKey="points" name="Points" radius={[8, 8, 0, 0]} maxBarSize={38}>
              {rows.map((row) => (
                <Cell
                  key={row.key}
                  fill={
                    row.rawValue === null || row.rawValue === undefined
                      ? '#64748b'
                      : row.points > 0
                      ? '#f59e0b'
                      : '#8b5cf6'
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
            <th className="py-1.5 font-medium">metadata-rules-1 Factor</th>
            <th className="py-1.5 text-right font-medium">Contribution</th>
            <th className="py-1.5 text-right font-medium">Max</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b border-[var(--border-subtle)]/60 last:border-0">
              <td className="py-1.5 text-[var(--text-secondary)]">{row.rule}</td>
              <td className="py-1.5 text-right font-mono text-[var(--text-primary)]">
                {row.rawValue === null || row.rawValue === undefined ? 'Unavailable' : `${row.rawValue}`}
              </td>
              <td className="py-1.5 text-right font-mono text-[var(--text-muted)]">{row.max}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
