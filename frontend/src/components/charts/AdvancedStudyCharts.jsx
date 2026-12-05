import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function AdvancedStudyCharts({ data, xLabel, yLabel }) {
  const sampled = data.filter((_, i) => i % Math.max(1, Math.floor(data.length / 240)) === 0 || i === data.length - 1);
  return (
    <div className="space-y-2">
      <div
        className="h-64 min-w-0"
        role="img"
        aria-label={`${yLabel} against ${xLabel}; ${data.length} measured points, at most about 240 displayed.`}
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart data={sampled} margin={{ top: 8, right: 15, bottom: 25, left: 0 }}>
            <CartesianGrid stroke="var(--border-subtle)" />
            <XAxis
              dataKey="x"
              type="number"
              domain={['auto', 'auto']}
              stroke="var(--text-secondary)"
              tick={{ fontSize: 10, fill: 'var(--text-secondary)' }}
              label={{ value: xLabel, position: 'insideBottom', offset: -14, fill: 'var(--text-secondary)', fontSize: 11 }}
            />
            <YAxis domain={[0, 1]} width={44} stroke="var(--text-secondary)" tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} />
            <Tooltip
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
            <Line type="linear" dataKey="y" name={yLabel} stroke="var(--accent-primary)" dot={false} strokeWidth={2} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-[var(--text-secondary)]">
        {yLabel}. Curves use measured values, with visual subsampling on long curves; complete arrays remain in the experiment artifacts.
      </p>
    </div>
  );
}
