import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Activity as ActivityIcon, Award, CalendarDays, Coins, Compass, Crosshair, Crown, Flag, Flame, IdCard, MapPin, Shield, Sparkles, Star, Swords, TrendingUp, type LucideIcon } from 'lucide-react';
import { Portrait, Stars } from './Brand';
import { LicenseCard } from './LicenseCard';
import { DifficultyBadge, EmptyState, Panel, ProgressBar, SampleTag, StatusBadge } from './ui';
import { NEN_COLOR, SPECIALTY_COLOR } from '../lib/domain';
import { fmtDate, fmtInt, timeAgo } from '../lib/format';
import type { HunterProfile } from '../types';

/** Icons used by achievements (keys match Achievement.icon in the database). */
const ACH_ICONS: Record<string, LucideIcon> = { Flag, Crosshair, Shield, Crown, Compass, Star, Flame, Sparkles };

export const TIER_COLOR: Record<string, string> = { BRONZE: '#c28a4a', SILVER: '#b7c3cc', GOLD: '#d4af5a' };
export function AchIcon({ name, size = 18 }: { name: string; size?: number }) {
  const I = ACH_ICONS[name] ?? Award;
  return <I size={size} />;
}

/** Hunter dossier — used by admins (/hunters/:id) and by Hunters for their own record. */
export function ProfileView({ h, actions, missionLink = true }: { h: HunterProfile; actions?: ReactNode; missionLink?: boolean }) {
  const active = h.missions.filter((m) => m.status === 'ASSIGNED' || m.status === 'IN_PROGRESS');
  const done = h.missions.filter((m) => m.status === 'COMPLETED');
  const others = h.missions.filter((m) => m.status === 'CANCELLED');

  return (
    <>
      {/* Hero */}
      <section className="panel panel-ticks relative mb-5 overflow-hidden animate-rise">
        <div className="absolute inset-0" style={{ background: `radial-gradient(700px 260px at 0% 0%, color-mix(in oklab, ${h.emblemColor} 32%, transparent), transparent 70%)` }} />
        <svg className="absolute right-0 top-0 h-full opacity-[0.07]" viewBox="0 0 200 200" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => <path key={i} d="M100 10 178 55v90l-78 45-78-45V55Z" fill="none" stroke={h.emblemColor} strokeWidth="1" transform={`scale(${1 - i * 0.13}) translate(${i * 13} ${i * 13})`} />)}
        </svg>
        <div className="relative flex flex-wrap items-center gap-7 p-7">
          <Portrait subject={h} size={150} />
          <div className="min-w-[280px] flex-1">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">{h.code} · Registered {fmtDate(h.registeredAt)} {h.isSample && <SampleTag />}</div>
            <h1 className="display mt-1 text-[34px] font-bold leading-tight">{h.fullName}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
              <span style={{ color: SPECIALTY_COLOR[h.specialty] }} className="font-semibold">{h.specialty}</span>
              <span className="flex items-center gap-1.5 text-ink-2"><Sparkles size={14} style={{ color: NEN_COLOR[h.nenType] }} />{h.nenType}</span>
              <span className="flex items-center gap-1.5 text-ink-2"><MapPin size={14} />{h.origin}</span>
              {h.dateOfBirth && <span className="flex items-center gap-1.5 text-ink-2"><CalendarDays size={14} />Born {fmtDate(h.dateOfBirth)}</span>}
              <StatusBadge status={h.status} />
            </div>
            {h.description && <p className="mt-3 max-w-2xl text-ink-2 leading-relaxed">{h.description}</p>}
          </div>
          <div className="w-full shrink-0 sm:w-[300px] rounded-xl border border-line bg-bg-2/70 p-4 backdrop-blur">
            <div className="eyebrow">Current rank</div>
            <div className="mt-1 flex items-center justify-between"><span className="display text-[17px] font-bold">{h.rank.name}</span><Stars count={h.rank.stars} size={13} /></div>
            <div className="mt-3 flex items-baseline justify-between"><span className="font-display text-[26px] font-bold text-gold">{fmtInt(h.xp)}</span><span className="text-[11.5px] text-muted">XP</span></div>
            <div className="mt-2"><ProgressBar value={h.rank.progress} color={h.emblemColor} /></div>
            <div className="mt-1.5 text-[11.5px] text-muted">{h.rank.nextName ? `${fmtInt((h.rank.nextMinXp ?? 0) - h.xp)} XP to ${h.rank.nextName}` : 'Highest rank attained'}</div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <Kpi label="Done" value={done.length} />
              <Kpi label="Active" value={active.length} />
              <Kpi label="Rep." value={h.reputation} />
            </div>
          </div>
        </div>
        {actions && <div className="relative flex flex-wrap justify-end gap-2 border-t border-line px-7 py-3">{actions}</div>}
      </section>

      <div className="grid gap-5 xl:grid-cols-[440px_1fr]">
        <div className="space-y-5">
          <Panel title="Hunter License" icon={IdCard}>
            {h.license ? (
              <div className="flex flex-col items-center gap-3">
                <LicenseCard width={396} data={{ ...h.license, hunter: h }} />
                <div className="grid w-full grid-cols-2 gap-3 text-[12.5px]">
                  <div><div className="eyebrow">Issued</div>{fmtDate(h.license.issuedAt)}</div>
                  <div><div className="eyebrow">Expires</div>{fmtDate(h.license.expiresAt)}</div>
                </div>
              </div>
            ) : <EmptyState icon={IdCard} title="No license on file" message="This record has no Hunter License issued." />}
          </Panel>

          <Panel title={`Achievements · ${h.achievements.length}`} icon={Award}>
            {h.achievements.length ? (
              <ul className="grid grid-cols-2 gap-2.5">
                {h.achievements.map((a) => (
                  <li key={a.id} className="flex items-center gap-2.5 rounded-lg border border-line bg-surface-2/60 p-2.5" title={a.description}>
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg" style={{ color: TIER_COLOR[a.tier], background: `color-mix(in oklab, ${TIER_COLOR[a.tier]} 14%, transparent)` }}><AchIcon name={a.icon} /></span>
                    <div className="min-w-0"><div className="truncate text-[12.5px] font-semibold">{a.name}</div><div className="text-[10.5px] text-muted">{fmtDate(a.awardedAt)}</div></div>
                  </li>
                ))}
              </ul>
            ) : <EmptyState icon={Award} title="No achievements yet" message="Complete missions to earn Association honours." />}
          </Panel>
        </div>

        <div className="space-y-5">
          <MissionList title={`Active missions · ${active.length}`} icon={Swords} missions={active} link={missionLink} empty="No active assignments." />
          <MissionList title={`Completed missions · ${done.length}`} icon={TrendingUp} missions={done} link={missionLink} empty="No completed missions yet." />
          {others.length > 0 && <MissionList title={`Cancelled · ${others.length}`} icon={Swords} missions={others} link={missionLink} empty="" />}

          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="XP ledger" icon={Coins} bodyClass="p-0">
              {h.xpLog.length ? (
                <ul className="max-h-72 overflow-y-auto divide-y divide-[var(--line)]">
                  {h.xpLog.map((t) => (
                    <li key={t.id} className="flex items-center gap-3 px-5 py-2.5">
                      <span className="font-mono text-[12.5px] font-semibold text-green">+{fmtInt(t.amount)}</span>
                      <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink-2">{t.reason}</span>
                      <span className="text-[11px] text-muted">{fmtDate(t.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState title="No XP recorded" />}
            </Panel>
            <Panel title="Activity history" icon={ActivityIcon} bodyClass="p-0">
              {h.activities.length ? (
                <ul className="max-h-72 overflow-y-auto divide-y divide-[var(--line)]">
                  {h.activities.map((a) => (
                    <li key={a.id} className="px-5 py-2.5"><p className="text-[12.5px]">{a.message}</p><p className="text-[11px] text-muted">{timeAgo(a.createdAt)}</p></li>
                  ))}
                </ul>
              ) : <EmptyState title="No activity yet" />}
            </Panel>
          </div>
        </div>
      </div>
    </>
  );
}

const Kpi = ({ label, value }: { label: string; value: number }) => (
  <div className="rounded-lg bg-surface-2 py-1.5"><div className="font-display text-[16px] font-bold">{value}</div><div className="eyebrow !text-[8.5px]">{label}</div></div>
);

function MissionList({ title, icon, missions, link, empty }: { title: string; icon: LucideIcon; missions: HunterProfile['missions']; link: boolean; empty: string }) {
  return (
    <Panel title={title} icon={icon} bodyClass="p-2">
      {missions.length ? missions.map((m) => {
        const body = (
          <>
            <DifficultyBadge level={m.difficulty} />
            <div className="min-w-0 flex-1"><div className="truncate font-medium">{m.title}</div><div className="text-[11.5px] text-muted">{m.code} · {m.category}{m.completedAt ? ` · completed ${fmtDate(m.completedAt)}` : m.deadline ? ` · due ${fmtDate(m.deadline)}` : ''}</div></div>
            <span className="font-mono text-[11.5px] text-gold">+{fmtInt(m.xpReward)} XP</span>
            <StatusBadge status={m.status} />
          </>
        );
        return link ? <Link key={m.id} to={`/missions/${m.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface-2">{body}</Link> : <div key={m.id} className="flex items-center gap-3 rounded-lg px-3 py-2">{body}</div>;
      }) : <p className="px-3 py-4 text-center text-[13px] text-muted">{empty}</p>}
    </Panel>
  );
}
