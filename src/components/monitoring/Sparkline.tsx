interface SparklineProps {
  data: number[];
  className?: string;
}

export function Sparkline({ data, className = "text-primary" }: SparklineProps) {
  if (data.length < 2) return null;
  const width = 56;
  const height = 22;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const points = data.map((value, index) => {
    const x = 2 + (index / (data.length - 1)) * (width - 4);
    const y = height - 2 - ((value - min) / range) * (height - 4);
    return `${x},${y}`;
  }).join(" ");
  const last = points.split(" ").at(-1)?.split(",") ?? ["0", "0"];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={`h-6 w-14 overflow-visible ${className}`} aria-hidden="true">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="2.2" fill="currentColor" />
    </svg>
  );
}
