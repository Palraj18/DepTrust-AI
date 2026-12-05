import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const RESEARCH_BAR_COLORS = ['#8b5cf6', '#38bdf8', '#14b8a6', '#f59e0b', '#a78bfa', '#ec4899'];

export default function ResearchStudyCharts({ data, valueLabel = 'Count', horizontal = false }) {
  return (
    <div>
      <div
        className="h-64 min-w-0"
        role="img"
        aria-label={`${valueLabel}: ${data.map((row) => `${row.name}: ${Number(row.value).toFixed(2)}`).join('; ')}`}
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart
            data={data}
            layout={horizontal ? 'vertical' : 'horizontal'}
            margin={{ top: 12, right: 12, left: horizontal ? 0 : 8, bottom: horizontal ? 8 : 50 }}
          >
            <CartesianGrid stroke="var(--border-subtle)" vertical={!horizontal} horizontal={horizontal ? false : true} />
            <XAxis
              type={horizontal ? 'number' : 'category'}
              dataKey={horizontal ? undefined : 'name'}
              hide={horizontal}
              stroke="var(--text-secondary)"
              tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
              interval={0}
              angle={-20}
              textAnchor="end"
            />
            <YAxis
              type={horizontal ? 'category' : 'number'}
              dataKey={horizontal ? 'name' : undefined}
              stroke="var(--text-secondary)"
              tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
              width={horizontal ? 142 : 44}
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
            <Bar dataKey="value" name={valueLabel} radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]} maxBarSize={36}>
              {data.map((row, idx) => (
                <Cell key={row.name} fill={RESEARCH_BAR_COLORS[idx % RESEARCH_BAR_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="sr-only">
        <table>
          <caption>{valueLabel}</caption>
          <thead>
            <tr>
              <th>Category</th>
              <th>Value</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.name}>
                <th>{row.name}</th>
                <td>{Number(row.value).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
