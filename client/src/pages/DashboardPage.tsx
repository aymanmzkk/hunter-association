import { Link } from 'react-router-dom';
import { MissionArt } from '../components/MissionArt';
import { Activity as ActivityIcon, AlarmClock, Award, BarChart3, CheckCircle2, FileText, IdCard, Loader, ShieldAlert, Swords, Trophy, UserPlus, Users } from 'lucide-react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../context/AppContext';
import { EmptyState, ErrorState, Loading, PageHeader, Panel, StatTile, StatusBadge } from '../components/ui';
import { Portrait, Stars } from '../components/Brand';
import { DonutChart, MultiSeries } from '../components/charts/Charts';
import { STATUS_META } from '../lib/domain';
import { daysUntil, fmtDate, fmtInt, timeAgo } from '../lib/format';
import type { Activity, Hunter, Mission } from '../types';

interface Dashboard {
  stats: { totalHunters: number; activeHunters: number; totalMissions: number; completed: number; inProgress: number; activeLicenses: number; suspendedLicenses: number; expiredLicenses: number };
  recentHunters: Hunter[]; recentMissions: Mission[]; upcomingDeadlines: Mission[]; topHunters: Hunter[]; activity: Activity[];
  missionDistribution: { status: string; count: number }[]; monthly: { month: string; created: number; completed: number; registrations: number }[];
}

const ACTIVITY_COLOR: Record<string, string> = { MISSION_COMPLETED: 'var(--green)', XP_AWARDED: 'var(--gold)', ACHIEVEMENT_EARNED: 'var(--gold)', LICENSE_SUSPENDED: 'var(--scarlet)', HUNTER_DELETED: 'var(--scarlet)', MISSION_DELETED: 'var(--scarlet)', HUNTER_CREATED: 'var(--blue)', LICENSE_ISSUED: 'var(--blue)' };

export default function DashboardPage() {
  const { settings } = useAuth();
  const { data, error, loading, reload } = useAsync(() => api.get<Dashboard>('/dashboard'), []);
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? 'Unable to load dashboard'} onRetry={reload} />;
  const s = data.stats;
  const warnDays = Number(settings?.deadlineWarningDays ?? 14);

  return (
    <>
      <PageHeader eyebrow="Dossier 01 · Operations overview" title="Association Command" subtitle={`Live status of the registry as of ${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.`} />

      {s.totalHunters === 0 && s.totalMissions === 0 ? (
        <Panel><EmptyState icon={Users} title="The registry is empty" message="Register your first Hunter and post a mission to see Association activity here." action={<Link to="/hunters" className="text-gold underline">Go to Hunters</Link>} /></Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 xl:grid-cols-7 stagger">
            <StatTile label="Hunters" value={fmtInt(s.totalHunters)} icon={Users} />
            <StatTile label="Active Hunters" value={fmtInt(s.activeHunters)} icon={ActivityIcon} accent="var(--green)" />
            <StatTile label="Missions" value={fmtInt(s.totalMissions)} icon={Swords} accent="var(--blue)" />
            <StatTile label="Completed" value={fmtInt(s.completed)} icon={CheckCircle2} accent="var(--green)" />
            <StatTile label="In Progress" value={fmtInt(s.inProgress)} icon={Loader} accent="var(--amber)" />
            <StatTile label="Active Licenses" value={fmtInt(s.activeLicenses)} icon={IdCard} accent="var(--gold)" />
            <StatTile label="Suspended" value={fmtInt(s.suspendedLicenses)} icon={ShieldAlert} accent="var(--scarlet)" hint={`${s.expiredLicenses} expired`} />
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
            <Panel title="Monthly activity · last 12 months" icon={BarChart3}>
              <MultiSeries data={data.monthly} series={[{ key: 'created', label: 'Missions posted', color: 'var(--blue)' }, { key: 'completed', label: 'Completed', color: 'var(--green)' }, { key: 'registrations', label: 'Registrations', color: 'var(--gold)' }]} />
            </Panel>
            <Panel title="Mission distribution" icon={Swords}>
              <DonutChart data={data.missionDistribution.map((d) => ({ name: STATUS_META[d.status]?.label ?? d.status, value: d.count, color: STATUS_META[d.status]?.color }))} centerLabel="Missions" height={200} />
            </Panel>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
            <Panel title="Top-ranked Hunters" icon={Trophy} actions={<Link to="/rankings" className="text-[12px] text-gold hover:underline">Leaderboard</Link>} bodyClass="p-2">
              {data.topHunters.length ? data.topHunters.map((h, i) => (
                <Link key={h.id} to={`/hunters/${h.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface-2">
                  <span className="w-5 font-display text-[15px] font-bold" style={{ color: i === 0 ? 'var(--gold)' : 'var(--muted)' }}>{i + 1}</span>
                  <Portrait subject={h} size={36} />
                  <div className="min-w-0 flex-1"><div className="truncate font-medium">{h.fullName}</div><div className="flex items-center gap-2 text-[11.5px] text-muted">{h.rank.name} <Stars count={h.rank.stars} size={9} /></div></div>
                  <span className="font-mono text-[12px] tabular-nums text-gold">{fmtInt(h.xp)} XP</span>
                </Link>
              )) : <EmptyState title="No active hunters" />}
            </Panel>

            <Panel title="Upcoming deadlines" icon={AlarmClock} bodyClass="p-2">
              {data.upcomingDeadlines.length ? data.upcomingDeadlines.map((m) => {
                const d = daysUntil(m.deadline!);
                return (
                  <Link key={m.id} to={`/missions/${m.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface-2">
                    <MissionArt category={m.category} difficulty={m.difficulty} />
                    <div className="min-w-0 flex-1"><div className="truncate font-medium">{m.title}</div><div className="text-[11.5px] text-muted">{m.code} · {fmtDate(m.deadline)}</div></div>
                    <span className="rounded-md px-2 py-0.5 font-mono text-[11px]" style={{ color: d <= warnDays ? 'var(--scarlet)' : 'var(--text-2)', background: 'var(--surface-2)' }}>{d}d</span>
                  </Link>
                );
              }) : <EmptyState icon={AlarmClock} title="No pending deadlines" message="Open missions with a deadline will appear here." />}
            </Panel>

            <Panel title="Recent activity" icon={ActivityIcon} bodyClass="p-0">
              {data.activity.length ? (
                <ol className="relative max-h-[340px] overflow-y-auto px-5 py-3">
                  {data.activity.map((a) => (
                    <li key={a.id} className="relative border-l border-line pl-4 pb-3 last:pb-0">
                      <span className="absolute -left-[4.5px] top-1.5 h-2 w-2 rotate-45" style={{ background: ACTIVITY_COLOR[a.type] ?? 'var(--muted)' }} />
                      <p className="text-[12.8px] leading-snug">{a.message}</p>
                      <p className="text-[11px] text-muted mt-0.5">{timeAgo(a.createdAt)}</p>
                    </li>
                  ))}
                </ol>
              ) : <EmptyState title="No activity yet" />}
            </Panel>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <Panel title="Recently registered" icon={UserPlus} bodyClass="p-2">
              {data.recentHunters.map((h) => (
                <Link key={h.id} to={`/hunters/${h.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface-2">
                  <Portrait subject={h} size={34} />
                  <div className="min-w-0 flex-1"><div className="truncate font-medium">{h.fullName}</div><div className="text-[11.5px] text-muted">{h.code} · {h.specialty}</div></div>
                  <span className="text-[11.5px] text-muted">{fmtDate(h.registeredAt)}</span>
                </Link>
              ))}
            </Panel>
            <Panel title="Recent missions" icon={Swords} bodyClass="p-2">
              {data.recentMissions.map((m) => (
                <Link key={m.id} to={`/missions/${m.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface-2">
                  <MissionArt category={m.category} difficulty={m.difficulty} />
                  <div className="min-w-0 flex-1"><div className="truncate font-medium">{m.title}</div><div className="text-[11.5px] text-muted">{m.code} · {m.category}</div></div>
                  <StatusBadge status={m.status} />
                </Link>
              ))}
            </Panel>
          </div>
        </>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { to: '/hunters', label: 'Register a Hunter', icon: UserPlus },
          { to: '/missions', label: 'Post a mission', icon: Swords },
          { to: '/licenses', label: 'Issue a license', icon: IdCard },
          { to: '/reports', label: 'Generate a report', icon: FileText },
        ].map((q) => (
          <Link key={q.to} to={q.to} className="panel group flex items-center gap-3 px-4 py-3.5 transition hover:border-line-strong">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-surface-2 text-gold transition group-hover:scale-105"><q.icon size={17} /></span>
            <span className="font-medium">{q.label}</span>
            <Award size={14} className="ml-auto text-muted opacity-0 transition group-hover:opacity-100" />
          </Link>
        ))}
      </div>
    </>
  );
}
