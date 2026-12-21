import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CHART_COLORS } from '../../lib/domain';
import { EmptyState } from '../ui';
import { BarChart3 } from 'lucide-react';

const axis = { stroke: 'var(--muted)', fontSize: 11, tickLine: false, axisLine: false } as const;
const tooltip = {
  contentStyle: { background: 'var(--surface-2)', border: '1px solid var(--line-strong)', borderRadius: 10, fontSize: 12, color: 'var(--text)' },
  labelStyle: { color: 'var(--text)', fontWeight: 600 },
  itemStyle: { color: 'var(--text-2)' },
  cursor: { fill: 'color-mix(in oklab, var(--gold) 7%, transparent)' },
};

type Datum = { name: string; value: number; color?: string };
const isEmpty = (d: Datum[]) => !d.length || d.every((x) => !x.value);
const NoData = () => <EmptyState icon={BarChart3} title="No data" message="Nothing matches the current filters." />;

export function DonutChart({ data, height = 240, centerLabel }: { data: Datum[]; height?: number; centerLabel?: string }) {
  if (isEmpty(data)) return <NoData />;
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0" style={{ width: height, height }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="64%" outerRadius="92%" paddingAngle={2} stroke="var(--surface)" strokeWidth={2}>
              {data.map((d, i) => <Cell key={d.name} fill={d.color ?? CHART_COLORS[i % CHART_COLORS.length]} />)}
            </Pie>
            <Tooltip {...tooltip} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div><div className="font-display text-2xl font-bold">{total}</div><div className="eyebrow !text-[9px]">{centerLabel ?? 'Total'}</div></div>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1.5 text-[12.5px]">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rotate-45 rounded-[2px]" style={{ background: d.color ?? CHART_COLORS[i % CHART_COLORS.length] }} />
            <span className="flex-1 truncate text-ink-2">{d.name}</span>
            <span className="tabular-nums font-semibold">{d.value}</span>
            <span className="w-11 text-right tabular-nums text-muted">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SimpleBar({ data, height = 240, color, horizontal, valueLabel = 'Count' }: { data: Datum[]; height?: number; color?: string; horizontal?: boolean; valueLabel?: string }) {
  if (isEmpty(data)) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ left: horizontal ? 8 : -18, right: 12, top: 6 }}>
        <CartesianGrid stroke="var(--line)" vertical={!!horizontal} horizontal={!horizontal} />
        {horizontal ? <><XAxis type="number" {...axis} allowDecimals={false} /><YAxis type="category" dataKey="name" {...axis} width={120} /></> : <><XAxis dataKey="name" {...axis} /><YAxis {...axis} allowDecimals={false} /></>}
        <Tooltip {...tooltip} />
        <Bar dataKey="value" name={valueLabel} radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]} maxBarSize={38}>
          {data.map((d, i) => <Cell key={d.name} fill={d.color ?? color ?? CHART_COLORS[i % CHART_COLORS.length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function MultiSeries({ data, series, height = 260, kind = 'area' }: { data: Record<string, string | number>[]; series: { key: string; label: string; color: string }[]; height?: number; kind?: 'area' | 'line' | 'bar' }) {
  if (!data.length || data.every((d) => series.every((s) => !d[s.key]))) return <NoData />;
  const common = { data, margin: { left: -14, right: 10, top: 8 } };
  const children = (
    <>
      <CartesianGrid stroke="var(--line)" vertical={false} />
      <XAxis dataKey="month" {...axis} />
      <YAxis {...axis} allowDecimals={false} />
      <Tooltip {...tooltip} />
      <Legend wrapperStyle={{ fontSize: 12, color: 'var(--text-2)' }} iconType="circle" iconSize={8} />
    </>
  );
  return (
    <ResponsiveContainer width="100%" height={height}>
      {kind === 'bar' ? (
        <BarChart {...common}>{children}{series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[5, 5, 0, 0]} maxBarSize={22} />)}</BarChart>
      ) : kind === 'line' ? (
        <LineChart {...common}>{children}{series.map((s) => <Line key={s.key} dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2.2} dot={{ r: 2.5 }} type="monotone" />)}</LineChart>
      ) : (
        <AreaChart {...common}>
          <defs>{series.map((s) => <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s.color} stopOpacity={0.35} /><stop offset="1" stopColor={s.color} stopOpacity={0} /></linearGradient>)}</defs>
          {children}
          {series.map((s) => <Area key={s.key} dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2.2} fill={`url(#g-${s.key})`} type="monotone" />)}
        </AreaChart>
      )}
    </ResponsiveContainer>
  );
}
