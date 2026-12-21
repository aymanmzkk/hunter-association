import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Coins, Plus, Search, Swords, Users } from 'lucide-react';
import { api } from '../api/client';
import { useAsync, useDebounced } from '../hooks/useAsync';
import { useAuth } from '../context/AppContext';
import { Button, DifficultyBadge, EmptyState, ErrorState, Loading, PageHeader, SampleTag, Select, StatusBadge } from '../components/ui';
import { Portrait } from '../components/Brand';
import { MissionForm } from '../components/MissionForm';
import { DIFFICULTIES, DIFFICULTY_META, MISSION_CATEGORIES, MISSION_STATUS, STATUS_META } from '../lib/domain';
import { daysUntil, fmtDate, fmtInt, fmtJennyShort } from '../lib/format';
import type { Hunter, Mission } from '../types';

export default function MissionsPage() {
  const { isAdmin } = useAuth();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [category, setCategory] = useState('');
  const [hunterId, setHunterId] = useState('');
  const [sort, setSort] = useState('newest');
  const [formOpen, setFormOpen] = useState(false);
  const dq = useDebounced(q);

  const { data, error, loading, reload } = useAsync(() => api.get<Mission[]>('/missions', { q: dq, status, difficulty, category, hunterId, sort }), [dq, status, difficulty, category, hunterId, sort]);
  const hunters = useAsync(() => (isAdmin ? api.get<Hunter[]>('/hunters', { sort: 'name' }) : Promise.resolve([])), [isAdmin]);
  const counts = MISSION_STATUS.map((s) => ({ s, n: data?.filter((m) => m.status === s).length ?? 0 }));

  return (
    <>
      <PageHeader eyebrow={isAdmin ? 'Dossier 03 · Operations' : 'Field assignments'} title={isAdmin ? 'Missions' : 'My Missions'}
        subtitle={isAdmin ? 'Post, assign and close Association missions. XP is paid automatically on completion.' : 'Missions the Association has assigned to you.'}
        actions={isAdmin && <Button variant="primary" icon={Plus} onClick={() => setFormOpen(true)}>Post mission</Button>} />

      <div className="mb-4 flex flex-wrap gap-2">
        <StatusPill active={!status} onClick={() => setStatus('')} label="All" n={data?.length ?? 0} color="var(--gold)" />
        {counts.map(({ s, n }) => <StatusPill key={s} active={status === s} onClick={() => setStatus(status === s ? '' : s)} label={STATUS_META[s].label} n={status && status !== s ? undefined : n} color={STATUS_META[s].color} />)}
      </div>

      <div className="panel mb-5 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-60 flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !pl-9" placeholder="Search title, mission ID or briefing…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search missions" />
        </div>
        <Select className="!w-40" value={difficulty} onChange={setDifficulty} options={DIFFICULTIES.map((d) => ({ value: d, label: `${d} — ${DIFFICULTY_META[d].label}` }))} placeholder="Any difficulty" aria-label="Difficulty" />
        <Select className="!w-44" value={category} onChange={setCategory} options={MISSION_CATEGORIES} placeholder="All categories" aria-label="Category" />
        {isAdmin && <Select className="!w-48" value={hunterId} onChange={setHunterId} options={(hunters.data ?? []).map((h) => ({ value: h.id, label: h.fullName }))} placeholder="Any assigned Hunter" aria-label="Assigned Hunter" />}
        <Select className="!w-40" value={sort} onChange={setSort} aria-label="Sort" options={[{ value: 'newest', label: 'Sort: Newest' }, { value: 'oldest', label: 'Sort: Oldest' }, { value: 'deadline', label: 'Sort: Deadline' }, { value: 'reward', label: 'Sort: Reward' }]} />
      </div>

      {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? (
        <div className="panel"><EmptyState icon={Swords} title={isAdmin ? 'No missions found' : 'No missions assigned'} message={isAdmin ? 'Adjust the filters or post a new mission.' : 'When the Association assigns you a mission it will appear here.'} /></div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3 stagger">
          {data.map((m) => <MissionCard key={m.id} m={m} />)}
        </div>
      )}

      <MissionForm open={formOpen} mission={null} onClose={() => setFormOpen(false)} onSaved={() => { setFormOpen(false); reload(); }} />
    </>
  );
}

function StatusPill({ active, onClick, label, n, color }: { active: boolean; onClick: () => void; label: string; n?: number; color: string }) {
  return (
    <button onClick={onClick} aria-pressed={active} className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[12.5px] transition cursor-pointer"
      style={{ borderColor: active ? color : 'var(--line)', color: active ? color : 'var(--text-2)', background: active ? `color-mix(in oklab, ${color} 10%, transparent)` : 'transparent' }}>
      {label}{n !== undefined && <span className="font-mono text-[11px] opacity-80">{n}</span>}
    </button>
  );
}

/** Mission card: difficulty rail on the left edge, briefing, team and reward. */
function MissionCard({ m }: { m: Mission }) {
  const due = m.deadline && !['COMPLETED', 'CANCELLED'].includes(m.status) ? daysUntil(m.deadline) : null;
  return (
    <Link to={`/missions/${m.id}`} className="panel group relative block overflow-hidden transition hover:-translate-y-0.5 hover:border-line-strong">
      {m.difficulty === 'S' && <span className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-2xl" style={{ background: 'color-mix(in oklab, var(--scarlet) 25%, transparent)' }} />}
      <div className="p-4">
        <div className="flex items-start gap-3">
          <DifficultyBadge level={m.difficulty} size={38} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 font-mono text-[10.5px] text-muted">{m.code} · {m.category} {m.isSample && <SampleTag />}</div>
            <h3 className="display mt-0.5 line-clamp-2 text-[15.5px] font-bold leading-snug group-hover:text-gold">{m.title}</h3>
          </div>
          <StatusBadge status={m.status} />
        </div>
        <p className="mt-2.5 line-clamp-2 text-[12.5px] text-ink-2">{m.description || 'No briefing provided.'}</p>
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <div className="flex items-center">
            {m.hunters.length ? m.hunters.slice(0, 4).map((h, i) => <span key={h.id} className="-ml-2 first:ml-0 rounded-full" style={{ zIndex: 10 - i }} title={h.fullName}><Portrait subject={h} size={28} /></span>)
              : <span className="flex items-center gap-1.5 text-[12px] text-muted"><Users size={13} /> Unassigned</span>}
            {m.hunters.length > 4 && <span className="ml-1.5 text-[11.5px] text-muted">+{m.hunters.length - 4}</span>}
          </div>
          <div className="flex items-center gap-3 text-[12px]">
            {due !== null && <span className="flex items-center gap-1" style={{ color: due < 0 ? 'var(--scarlet)' : due <= 14 ? 'var(--amber)' : 'var(--text-2)' }}><CalendarClock size={13} />{due < 0 ? `${-due}d overdue` : `${due}d`}</span>}
            {m.completedAt && <span className="text-muted">{fmtDate(m.completedAt)}</span>}
            <span className="flex items-center gap-1 text-gold" title={`${fmtInt(m.reward)} Jenny`}><Coins size={13} />{fmtJennyShort(m.reward)}</span>
            <span className="font-mono text-[11px] text-muted">+{fmtInt(m.xpReward)} XP</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
