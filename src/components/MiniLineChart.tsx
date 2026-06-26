import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';

interface Props {
  data: { x: string | number; y: number }[];
  xKey: string;
  yKey: string;
  color?: string;
  height?: number;
  showXAxis?: boolean;
}

export default function MiniLineChart({
  data,
  xKey,
  yKey,
  color = 'var(--color-primary-500)',
  height = 50,
  showXAxis = false,
}: Props) {
  if (!data.length) return <span className="text-xs text-surface-400">No data</span>;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 2, right: 4, left: 4, bottom: 2 }}>
        {showXAxis && <XAxis dataKey={xKey} tick={{ fontSize: 10 }} />}
        <YAxis hide domain={['dataMin - 5', 'dataMax + 5']} />
        <Tooltip
          contentStyle={{
            fontSize: 11,
            padding: '4px 8px',
            borderRadius: 6,
            border: '1px solid var(--color-cockpit-border)',
            backgroundColor: 'var(--color-cockpit-surface-raised)',
            color: 'var(--color-cockpit-text)',
          }}
          formatter={(val) => [Number(val).toFixed(1), '']}
        />
        <Line type="monotone" dataKey={yKey} stroke={color} strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
