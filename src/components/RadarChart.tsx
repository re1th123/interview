interface Props {
  values: number[];
  labels: string[];
  size?: number;
}

export default function RadarChart({ values, labels, size = 140 }: Props) {
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size / 2 - 20;
  const levels = 4;

  const getPoint = (i: number, val: number) => {
    const angle = (Math.PI * 2 * i) / values.length - Math.PI / 2;
    const r = (val / 100) * maxR;
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
  };

  const gridPaths = Array.from({ length: levels }, (_, l) => {
    const r = ((l + 1) / levels) * maxR;
    return Array.from({ length: values.length }, (_, i) => {
      const angle = (Math.PI * 2 * i) / values.length - Math.PI / 2;
      return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
    }).join(' ');
  });

  const dataPath = values
    .map((v, i) => {
      const p = getPoint(i, v);
      return `${p.x},${p.y}`;
    })
    .join(' ');

  return (
    <svg width={size} height={size} role="img" aria-label="Radar chart of composite indices">
      {gridPaths.map((path, i) => (
        <polygon key={i} points={path} fill="none" stroke="var(--color-cockpit-border)" strokeWidth={1} />
      ))}
      {values.map((_, i) => {
        const angle = (Math.PI * 2 * i) / values.length - Math.PI / 2;
        return (
          <line key={i} x1={cx} y1={cy} x2={cx + maxR * Math.cos(angle)} y2={cy + maxR * Math.sin(angle)} stroke="var(--color-cockpit-border)" strokeWidth={1} />
        );
      })}
      <polygon points={dataPath} fill="var(--color-primary-500)" fillOpacity={0.15} stroke="var(--color-primary-500)" strokeWidth={2} />
      {values.map((v, i) => {
        const p = getPoint(i, v);
        return <circle key={i} cx={p.x} cy={p.y} r={3} fill="var(--color-primary-500)" />;
      })}
      {labels.map((lbl, i) => {
        const angle = (Math.PI * 2 * i) / values.length - Math.PI / 2;
        const labelR = maxR + 14;
        const x = cx + labelR * Math.cos(angle);
        const y = cy + labelR * Math.sin(angle);
        return (
          <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="middle" className="text-[9px] fill-cockpit-label">
            {lbl}
          </text>
        );
      })}
    </svg>
  );
}
