import { useState } from 'react';
import { BarChart3, CheckCircle2, Clock, Coins, Gauge, IdCard, Sparkles, Swords, Users, X } from 'lucide-react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { Button, ErrorState, Loading, PageHeader, Panel, StatTile } from '../components/ui';
import { DonutChart, MultiSeries, SimpleBar } from '../components/charts/Charts';
import { DIFFICULTY_META, SPECIALTY_COLOR, STATUS_META } from '../lib/domain';
import { fmtInt, fmtJennyShort, pct } from '../lib/format';

type Pair = { name: string; value: number };
interface Stats {
  range: { from: string | null; to: string | null };
  hunters: { total: number; active: number; bySpecialty: Pair[]; byRank: Pair[]; byStatus: Pair[]; mostActive: { id: string; name: string; completed: number; active: number; cancelled: number; xp: number }[] };
  missions: { total: number; byDifficulty: Pair[]; byCategory: Pair[]; byStatus: Pair[]; completionRate: number | null; completionShare: number | null; avgCompletionDays: number | null };
  licenses: { total: number; byStatus: Pair[]; bySpecialty: Pair[] };
  general: { rewardsDistributed: number; xpEarned: number; missionXpEarned: number; monthly: { month: string; registrations: number; completions: number; missionsCreated: number; xp: number; rewards: number }[] };
}

const PRESETS = [
  { label: '30 days', days: 30 }, { label: '90 days', days: 90 }, { label: '6 months', days: 182 }, { label: '12 months', days: 365 },
];
const iso = (d: Date) => d.toISOString().slice(0, 10);

export default function StatisticsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { data, error, loading, reload } = useAsync(() => api.get<Stats>('/stats', { from, to }), [from, to]);
  const ranged = !!(from || to);

  return (
    <>
      <PageHeader eyebrow="Dossier 06 · Intelligence" title="Statistics" subtitle="Every figure is calculated from the registry database. The period filter applies to missions posted, completions, registrations and XP flow; composition charts show the current registry." />

      <div className="panel mb-5 flex flex-wrap items-center gap-3 p-3">
        <span className="eyebrow pl-1">Period</span>
        {PRESETS.map((p) => {
          const f = iso(new Date(Date.now() - p.days * 864e5));
          const active = from === f && !to;
          return <Button key={p.label} size="sm" variant={active ? 'primary' : 'secondary'} onClick={() => { setFrom(f); setTo(''); }}>{p.label}</Button>;
        })}
        <span className="mx-1 h-6 w-px bg-line" />
        <label className="flex items-center gap-2 text-[12px] text-muted">From <input type="date" className="input !w-40" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="flex items-center gap-2 text-[12px] text-muted">To <input type="date" className="input !w-40" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></label>
        {ranged && <Button size="sm" variant="ghost" icon={X} onClick={() => { setFrom(''); setTo(''); }}>All time</Button>}
      </div>

      {loading && !data ? <Loading /> : error || !data ? <ErrorState message={error ?? 'Failed to load'} onRetry={reload} /> : (
        <div className={loading ? 'opacity-60 transition' : 'transition'}>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 xl:grid-cols-6 stagger">
            <StatTile label="Hunters" value={fmtInt(data.hunters.total)} icon={Users} hint={`${data.hunters.active} active`} />
            <StatTile label={ranged ? 'Missions posted' : 'Missions'} value={fmtInt(data.missions.total)} icon={Swords} accent="var(--blue)" />
            <StatTile label="Completion rate" value={pct(data.missions.completionRate, 0)} icon={Gauge} accent="var(--green)" hint="Completed ÷ closed (completed + cancelled)" />
            <StatTile label="Avg. completion" value={data.missions.avgCompletionDays == null ? '—' : `${data.missions.avgCompletionDays.toFixed(1)}d`} icon={Clock} accent="var(--amber)" hint="Posted → completed" />
            <StatTile label="Rewards paid" value={fmtJennyShort(data.general.rewardsDistributed)} icon={Coins} hint="Sum of completed mission rewards" />
            <StatTile label="XP earned" value={fmtInt(data.general.xpEarned)} icon={Sparkles} accent="var(--magenta)" hint={`${fmtInt(data.general.missionXpEarned)} from missions`} />
          </div>

          <h2 className="display mt-8 mb-3 text-[17px] font-bold">Association activity over time</h2>
          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title="Registrations & mission completions" icon={BarChart3}>
              <MultiSeries kind="bar" data={data.general.monthly} series={[{ key: 'registrations', label: 'Registrations', color: 'var(--gold)' }, { key: 'completions', label: 'Completions', color: 'var(--green)' }, { key: 'missionsCreated', label: 'Missions posted', color: 'var(--blue)' }]} />
            </Panel>
            <Panel title="XP earned per month" icon={Sparkles}>
              <MultiSeries data={data.general.monthly} series={[{ key: 'xp', label: 'XP', color: 'var(--magenta)' }]} />
            </Panel>
          </div>

          <h2 className="display mt-8 mb-3 text-[17px] font-bold">Missions</h2>
          <div className="grid gap-5 lg:grid-cols-3">
            <Panel title="By status" icon={CheckCircle2}><DonutChart height={180} centerLabel="Missions" data={data.missions.byStatus.map((d) => ({ ...d, name: STATUS_META[d.name].label, color: STATUS_META[d.name].color }))} /></Panel>
            <Panel title="By difficulty" icon={Gauge}><SimpleBar data={data.missions.byDifficulty.map((d) => ({ ...d, color: DIFFICULTY_META[d.name].color }))} valueLabel="Missions" /></Panel>
            <Panel title="By category" icon={Swords}><SimpleBar horizontal height={260} data={data.missions.byCategory} color="var(--blue)" valueLabel="Missions" /></Panel>
          </div>

          <h2 className="display mt-8 mb-3 text-[17px] font-bold">Hunters</h2>
          <div className="grid gap-5 lg:grid-cols-3">
            <Panel title="By specialty" icon={Users}><DonutChart height={180} centerLabel="Hunters" data={data.hunters.bySpecialty.map((d) => ({ ...d, color: SPECIALTY_COLOR[d.name] }))} /></Panel>
            <Panel title="By rank" icon={Sparkles}><SimpleBar horizontal height={240} data={data.hunters.byRank} color="var(--gold)" valueLabel="Hunters" /></Panel>
            <Panel title="By account status" icon={Users}><DonutChart height={180} centerLabel="Hunters" data={data.hunters.byStatus.map((d) => ({ ...d, name: STATUS_META[d.name].label, color: STATUS_META[d.name].color }))} /></Panel>
          </div>
          <Panel className="mt-5" title={`Most active Hunters${ranged ? ' · completions in period' : ''}`} icon={Users} bodyClass="p-0">
            <table className="ha-table">
              <thead><tr><th>#</th><th>Hunter</th><th className="!text-right">Completed</th><th className="!text-right">Active now</th><th className="!text-right">Cancelled</th><th className="!text-right">Total XP</th><th className="w-1/3">Performance</th></tr></thead>
              <tbody>
                {data.hunters.mostActive.map((h, i) => {
                  const max = data.hunters.mostActive[0]?.completed || 1;
                  return (
                    <tr key={h.id}><td className="text-muted">{i + 1}</td><td className="font-medium">{h.name}</td><td className="text-right tabular-nums">{h.completed}</td><td className="text-right tabular-nums">{h.active}</td><td className="text-right tabular-nums">{h.cancelled}</td><td className="text-right font-mono tabular-nums">{fmtInt(h.xp)}</td>
                      <td><div className="h-2 rounded-full bg-surface-3"><div className="h-2 rounded-full bg-green" style={{ width: `${(h.completed / max) * 100}%` }} /></div></td></tr>
                  );
                })}
              </tbody>
            </table>
          </Panel>

          <h2 className="display mt-8 mb-3 text-[17px] font-bold">Licenses</h2>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title={`Status · ${data.licenses.total} licenses`} icon={IdCard}><DonutChart height={180} centerLabel="Licenses" data={data.licenses.byStatus.map((d) => ({ ...d, name: STATUS_META[d.name].label, color: STATUS_META[d.name].color }))} /></Panel>
            <Panel title="Distribution by specialty" icon={IdCard}><SimpleBar data={data.licenses.bySpecialty.map((d) => ({ ...d, name: d.name.replace(' Hunter', ''), color: SPECIALTY_COLOR[d.name] }))} valueLabel="Licenses" /></Panel>
          </div>
        </div>
      )}
    </>
  );
}
