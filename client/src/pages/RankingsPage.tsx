import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Crown, Medal, Trophy } from 'lucide-react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../context/AppContext';
import { EmptyState, ErrorState, Loading, PageHeader, Panel, ProgressBar, Select } from '../components/ui';
import { Portrait, Stars } from '../components/Brand';
import { AchIcon, TIER_COLOR } from '../components/ProfileView';
import { RANKS, SPECIALTIES, SPECIALTY_COLOR } from '../lib/domain';
import { cx, fmtInt } from '../lib/format';
import type { AchievementDef, PortraitSubject, RankingRow } from '../types';

type AchRow = AchievementDef & { holders: (PortraitSubject & { id: string; awardedAt: string })[] };

export default function RankingsPage() {
  const { isAdmin, user } = useAuth();
  const [sort, setSort] = useState('xp');
  const [specialty, setSpecialty] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const { data, error, loading, reload } = useAsync(() => api.get<{ rows: RankingRow[] }>('/rankings', { sort, specialty, includeInactive }), [sort, specialty, includeInactive]);
  const ach = useAsync(() => api.get<AchRow[]>('/rankings/achievements'), []);
  const rows = data?.rows ?? [];
  const podium = rows.slice(0, 3);
  const metric = (r: RankingRow) => (sort === 'completed' ? `${r.completed} missions` : sort === 'achievements' ? `${r.achievements.length} honours` : sort === 'reputation' ? `${r.reputation} rep.` : `${fmtInt(r.xp)} XP`);
  const href = (id: string) => (isAdmin ? `/hunters/${id}` : undefined);

  return (
    <>
      <PageHeader eyebrow="Dossier 05 · Standing" title="Rankings & Achievements" subtitle="The Association leaderboard, calculated live from completed missions and XP. Ranks follow published XP thresholds." />

      <div className="panel mb-5 flex flex-wrap items-center gap-3 p-3">
        <Select className="!w-52" value={sort} onChange={setSort} aria-label="Rank by" options={[{ value: 'xp', label: 'Rank by: XP' }, { value: 'completed', label: 'Rank by: Completed missions' }, { value: 'achievements', label: 'Rank by: Achievements' }, { value: 'reputation', label: 'Rank by: Reputation' }]} />
        <Select className="!w-48" value={specialty} onChange={setSpecialty} options={SPECIALTIES} placeholder="All specialties" aria-label="Specialty" />
        <label className="flex items-center gap-2 text-[12.5px] text-ink-2"><input type="checkbox" className="accent-[var(--gold)]" checked={includeInactive} onChange={(e) => setIncludeInactive(e.target.checked)} /> Include inactive & retired</label>
      </div>

      {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !rows.length ? <Panel><EmptyState icon={Trophy} title="No Hunters to rank" /></Panel> : (
        <>
          {/* Podium */}
          <div className="mb-5 grid items-end gap-4 md:grid-cols-3">
            {[1, 0, 2].map((i) => podium[i] && (
              <div key={podium[i].id} className={cx('panel panel-ticks relative overflow-hidden text-center animate-rise', i === 0 ? 'pb-7 pt-8' : 'pb-5 pt-6')}>
                <div className="absolute inset-0" style={{ background: `radial-gradient(300px 160px at 50% 0%, color-mix(in oklab, ${podium[i].emblemColor} 28%, transparent), transparent 75%)` }} />
                <div className="relative flex flex-col items-center">
                  <span className="mb-2 flex items-center gap-1.5 font-display text-[13px] font-bold" style={{ color: ['var(--gold)', '#b7c3cc', '#c28a4a'][i] }}>{i === 0 ? <Crown size={16} /> : <Medal size={15} />} No. {i + 1}</span>
                  <Portrait subject={podium[i]} size={i === 0 ? 104 : 84} />
                  <div className="display mt-3 text-[18px] font-bold">{podium[i].fullName}</div>
                  <div className="text-[12px]" style={{ color: SPECIALTY_COLOR[podium[i].specialty] }}>{podium[i].specialty}</div>
                  <div className="mt-2 flex items-center gap-2 text-[12px] text-ink-2">{podium[i].rank.name}<Stars count={podium[i].rank.stars} size={11} /></div>
                  <div className="mt-2 font-display text-[22px] font-bold text-gold">{metric(podium[i])}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
            <div className="panel overflow-x-auto">
              <table className="ha-table">
                <thead><tr><th className="w-12">#</th><th>Hunter</th><th>Specialty</th><th>Rank & progression</th><th className="!text-right">XP</th><th className="!text-right">Completed</th><th>Achievements</th></tr></thead>
                <tbody>
                  {rows.map((r) => {
                    const mine = r.id === user?.hunterId;
                    const h = href(r.id);
                    return (
                      <tr key={r.id} className={mine ? 'bg-[color-mix(in_oklab,var(--gold)_8%,transparent)]' : ''}>
                        <td className="font-display text-[15px] font-bold" style={{ color: r.position <= 3 ? 'var(--gold)' : 'var(--muted)' }}>{r.position}</td>
                        <td>{h ? <Link to={h} className="flex items-center gap-3 hover:text-gold"><Portrait subject={r} size={34} /><span className="font-medium">{r.fullName}</span></Link>
                          : <span className="flex items-center gap-3"><Portrait subject={r} size={34} /><span className="font-medium">{r.fullName}</span>{mine && <span className="text-[10px] font-mono text-gold">YOU</span>}</span>}</td>
                        <td style={{ color: SPECIALTY_COLOR[r.specialty] }}>{r.specialty}</td>
                        <td className="min-w-48">
                          <div className="flex items-center justify-between gap-2 text-[12px]"><span>{r.rank.name}</span><Stars count={r.rank.stars} size={9} /></div>
                          <div className="mt-1" title={r.rank.nextName ? `${fmtInt((r.rank.nextMinXp ?? 0) - r.xp)} XP to ${r.rank.nextName}` : 'Max rank'}><ProgressBar value={r.rank.progress} color={r.emblemColor} height={4} /></div>
                        </td>
                        <td className="text-right font-mono tabular-nums text-gold">{fmtInt(r.xp)}</td>
                        <td className="text-right tabular-nums">{r.completed}</td>
                        <td><div className="flex gap-1">{r.achievements.slice(0, 6).map((a) => <span key={a.key} title={a.name} style={{ color: TIER_COLOR[a.tier] }}><AchIcon name={a.icon} size={15} /></span>)}{!r.achievements.length && <span className="text-muted">—</span>}</div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-5">
              <Panel title="Rank thresholds" icon={Trophy} bodyClass="p-3">
                <ol className="space-y-1">
                  {[...RANKS].reverse().map((r) => (
                    <li key={r.key} className="flex items-center gap-3 rounded-lg px-2 py-1.5">
                      <Stars count={r.stars} size={10} />
                      <span className="flex-1 text-[13px]">{r.name}</span>
                      <span className="font-mono text-[11.5px] text-muted">{fmtInt(r.minXp)}+ XP</span>
                      <span className="w-6 text-right text-[12px] font-semibold">{rows.filter((x) => x.rank.key === r.key).length}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-2 px-2 text-[11.5px] leading-snug text-muted">XP per completed mission: E 100 · D 250 · C 500 · B 1,000 · A 2,000 · S 4,000.</p>
              </Panel>
            </div>
          </div>
        </>
      )}

      <h2 className="display mt-8 mb-4 flex items-center gap-2 text-[20px] font-bold"><Award size={18} className="text-gold" /> Achievements</h2>
      {ach.loading && !ach.data ? <Loading /> : ach.error ? <ErrorState message={ach.error} onRetry={ach.reload} /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 stagger">
          {ach.data!.map((a) => (
            <div key={a.id} className="panel relative overflow-hidden p-4">
              <div className="absolute -right-4 -top-4 opacity-[0.07]" style={{ color: TIER_COLOR[a.tier] }}><AchIcon name={a.icon} size={90} /></div>
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl" style={{ color: TIER_COLOR[a.tier], background: `color-mix(in oklab, ${TIER_COLOR[a.tier]} 14%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${TIER_COLOR[a.tier]} 35%, transparent)` }}><AchIcon name={a.icon} size={20} /></span>
                <div><div className="font-display font-bold">{a.name}</div><div className="font-mono text-[10px] tracking-widest" style={{ color: TIER_COLOR[a.tier] }}>{a.tier}</div></div>
              </div>
              <p className="mt-3 text-[12.5px] text-ink-2">{a.description}</p>
              <div className="mt-3 flex items-center justify-between">
                <div className="flex">{a.holders.slice(0, 7).map((h, i) => <span key={h.id} className="-ml-1.5 first:ml-0" style={{ zIndex: 10 - i }} title={h.fullName}><Portrait subject={h} size={24} ring={false} /></span>)}</div>
                <span className="text-[11.5px] text-muted">{a.holders.length} holder{a.holders.length === 1 ? '' : 's'}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
