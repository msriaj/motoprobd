/** Small monochrome SVG charts (no client JS). */

export function MiniBars({ data, height = 56 }: { data: number[]; height?: number }) {
  const max = Math.max(1, ...data);
  return (
    <div className="flex items-end gap-2" style={{ height }}>
      {data.map((v, i) => (
        <div key={i} title={String(v)} className={`flex-1 rounded-md ${i === data.length - 1 ? "bg-zinc-900" : "bg-zinc-800/80"}`}
          style={{ height: `${Math.max(6, (v / max) * 100)}%` }} />
      ))}
    </div>
  );
}

export function Progress({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100"><div className="h-full rounded-full bg-zinc-900" style={{ width: `${pct}%` }} /></div>;
}

function smooth(pts: [number, number][]) {
  if (pts.length < 2) return pts.map(([x, y]) => `M${x},${y}`).join("");
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return d;
}

export function Sparkline({ data, height = 70 }: { data: number[]; height?: number }) {
  const W = 300, H = height, max = Math.max(1, ...data);
  const pts = data.map((v, i) => [(i / Math.max(1, data.length - 1)) * W, H - 4 - (v / max) * (H - 8)] as [number, number]);
  const line = smooth(pts);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full" style={{ height }}>
      <path d={`${line} L${W},${H} L0,${H} Z`} className="fill-zinc-200/70" />
      <path d={line} className="fill-none stroke-zinc-900" strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Area chart with axis labels: current series dark, comparison series light. */
export function AreaChart({ labels, series, compare, height = 260, format = (n: number) => String(n) }: {
  labels: string[]; series: number[]; compare?: number[]; height?: number; format?: (n: number) => string;
}) {
  const W = 800, H = height, padL = 56, padB = 28, padT = 10;
  const max = Math.max(1, ...series, ...(compare ?? []));
  const raw = max / 4, mag = 10 ** Math.floor(Math.log10(raw));
  const stepV = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= raw) ?? raw;
  const nice = stepV * 4;
  const x = (i: number) => padL + (i / Math.max(1, labels.length - 1)) * (W - padL - 8);
  const y = (v: number) => padT + (1 - v / nice) * (H - padT - padB);
  const path = (d: number[]) => smooth(d.map((v, i) => [x(i), y(v)]));
  const ticks = [0, 1, 2, 3, 4].map((t) => (nice / 4) * t);
  const step = Math.ceil(labels.length / 8);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height }} role="img">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - 8} y1={y(t)} y2={y(t)} className="stroke-zinc-200" strokeDasharray="3 4" />
          <text x={padL - 8} y={y(t) + 4} textAnchor="end" className="fill-zinc-400 text-[11px]">{format(t)}</text>
        </g>
      ))}
      {compare && <path d={`${path(compare)} L${x(compare.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} className="fill-zinc-100" />}
      {compare && <path d={path(compare)} className="fill-none stroke-zinc-300" strokeWidth={1.5} />}
      <path d={`${path(series)} L${x(series.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} className="fill-zinc-300/60" />
      <path d={path(series)} className="fill-none stroke-zinc-900" strokeWidth={2} />
      {labels.map((l, i) => i % step === 0 && <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="fill-zinc-400 text-[11px]">{l}</text>)}
    </svg>
  );
}

export function Donut({ parts, size = 150 }: { parts: { label: string; value: number; color: string }[]; size?: number }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const r = 15.9155;
  let acc = 0;
  return (
    <svg viewBox="0 0 42 42" style={{ width: size, height: size }} className="-rotate-90">
      <circle cx="21" cy="21" r={r} className="fill-none stroke-zinc-100" strokeWidth={6} />
      {parts.map((p) => {
        const pct = (p.value / total) * 100;
        const el = <circle key={p.label} cx="21" cy="21" r={r} fill="none" stroke={p.color} strokeWidth={6} strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={-acc} />;
        acc += pct;
        return el;
      })}
    </svg>
  );
}
