import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function ResearchStudyCharts({ data, valueLabel = 'Count', horizontal = false }) {
  return <div><div className="h-64 min-w-0" role="img" aria-label={`${valueLabel}: ${data.map((row) => `${row.name}: ${Number(row.value).toFixed(2)}`).join('; ')}`}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0}><BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 12, right: 12, left: horizontal ? 0 : 8, bottom: horizontal ? 8 : 50 }}>
      <CartesianGrid stroke="var(--border-subtle)" vertical={false} />
      <XAxis type={horizontal ? 'number' : 'category'} dataKey={horizontal ? undefined : "name"} hide={horizontal} stroke="var(--text-secondary)" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" />
      <YAxis type={horizontal ? 'category' : 'number'} dataKey={horizontal ? "name" : undefined} stroke="var(--text-secondary)" tick={{ fontSize: 11 }} width={horizontal ? 142 : 44} />
      <Tooltip contentStyle={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }} />
      <Bar dataKey="value" name={valueLabel} fill="var(--accent-primary)" radius={[5, 5, 0, 0]} />
    </BarChart></ResponsiveContainer></div>
    <div className="sr-only"><table><caption>{valueLabel}</caption><thead><tr><th>Category</th><th>Value</th></tr></thead><tbody>{data.map((row) => <tr key={row.name}><th>{row.name}</th><td>{Number(row.value).toFixed(2)}</td></tr>)}</tbody></table></div>
  </div>;
}
