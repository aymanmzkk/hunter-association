import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LayoutGrid, List, Pencil, Search, Trash2, UserPlus, Users } from 'lucide-react';
import { api } from '../api/client';
import { useAsync, useDebounced } from '../hooks/useAsync';
import { useToast } from '../context/AppContext';
import { Button, ConfirmDialog, EmptyState, ErrorState, IconButton, Loading, PageHeader, ProgressBar, SampleTag, Segmented, Select, StatusBadge } from '../components/ui';
import { Portrait, Stars } from '../components/Brand';
import { HunterForm } from '../components/HunterForm';
import { HUNTER_STATUS, LICENSE_STATUS, RANKS, SPECIALTIES, SPECIALTY_COLOR, STATUS_META } from '../lib/domain';
import { fmtDate, fmtInt } from '../lib/format';
import type { Hunter } from '../types';

export default function HuntersPage() {
  const toast = useToast();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [status, setStatus] = useState('');
  const [rank, setRank] = useState('');
  const [license, setLicense] = useState('');
  const [sort, setSort] = useState('code');
  const [view, setView] = useState<'grid' | 'table'>('grid');
  const [editing, setEditing] = useState<Hunter | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Hunter | null>(null);
  const [busy, setBusy] = useState(false);
  const dq = useDebounced(q);

  const { data, error, loading, reload } = useAsync(() => api.get<Hunter[]>('/hunters', { q: dq, specialty, status, rank, license, sort }), [dq, specialty, status, rank, license, sort]);
  const filtered = !!(dq || specialty || status || rank || license);

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.del(`/hunters/${deleting.id}`);
      toast('success', `${deleting.fullName} was removed from the registry`);
      setDeleting(null); reload();
    } catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader eyebrow="Dossier 02 · Registry" title="Hunters" subtitle="Every licensed Hunter on record. Search, filter and manage their files."
        actions={<Button variant="primary" icon={UserPlus} onClick={() => { setEditing(null); setFormOpen(true); }}>Register Hunter</Button>} />

      <div className="panel mb-5 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-60 flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !pl-9" placeholder="Search name, Hunter ID, email or origin…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search hunters" />
        </div>
        <Select className="!w-44" value={specialty} onChange={setSpecialty} options={SPECIALTIES} placeholder="All specialties" aria-label="Specialty" />
        <Select className="!w-44" value={rank} onChange={setRank} options={RANKS.map((r) => ({ value: r.key, label: r.name }))} placeholder="All ranks" aria-label="Rank" />
        <Select className="!w-36" value={status} onChange={setStatus} options={HUNTER_STATUS.map((s) => ({ value: s, label: STATUS_META[s].label }))} placeholder="Any status" aria-label="Status" />
        <Select className="!w-40" value={license} onChange={setLicense} options={LICENSE_STATUS.map((s) => ({ value: s, label: `License: ${STATUS_META[s].label}` }))} placeholder="Any license" aria-label="License" />
        <Select className="!w-40" value={sort} onChange={setSort} aria-label="Sort" options={[{ value: 'code', label: 'Sort: Hunter ID' }, { value: 'name', label: 'Sort: Name' }, { value: 'xp', label: 'Sort: XP' }, { value: 'reputation', label: 'Sort: Reputation' }, { value: 'newest', label: 'Sort: Newest' }, { value: 'oldest', label: 'Sort: Oldest' }]} />
        <Segmented value={view} onChange={setView} options={[{ value: 'grid', label: 'Cards', icon: LayoutGrid }, { value: 'table', label: 'Table', icon: List }]} />
      </div>

      {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? (
        <div className="panel"><EmptyState icon={Users} title={filtered ? 'No Hunters match these filters' : 'No Hunters registered'} message={filtered ? 'Adjust or clear the filters.' : 'Register the first Hunter to start the registry.'} /></div>
      ) : (
        <>
          <div className="eyebrow mb-3">{data.length} record{data.length === 1 ? '' : 's'}</div>
          {view === 'grid' ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 stagger">
              {data.map((h) => (
                <article key={h.id} className="panel group relative overflow-hidden transition hover:-translate-y-0.5 hover:border-line-strong">
                  <div className="absolute inset-x-0 top-0 h-20" style={{ background: `linear-gradient(135deg, color-mix(in oklab, ${h.emblemColor} 30%, transparent), transparent 70%)` }} />
                  <div className="relative p-4">
                    <div className="flex items-start gap-3">
                      <Portrait subject={h} size={64} />
                      <div className="min-w-0 flex-1 pt-1">
                        <div className="flex items-center gap-1.5 font-mono text-[10.5px] text-muted">{h.code} {h.isSample && <SampleTag />}</div>
                        <Link to={`/hunters/${h.id}`} className="display block truncate text-[16px] font-bold hover:text-gold">{h.fullName}</Link>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[12px]" style={{ color: SPECIALTY_COLOR[h.specialty] }}>{h.specialty}</div>
                      </div>
                      <div className="flex opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                        <IconButton icon={Pencil} label="Edit" onClick={() => { setEditing(h); setFormOpen(true); }} />
                        <IconButton icon={Trash2} label="Delete" className="hover:!text-scarlet" onClick={() => setDeleting(h)} />
                      </div>
                    </div>
                    <div className="mt-4 flex items-center justify-between text-[12px]">
                      <span className="flex items-center gap-1.5 text-ink-2">{h.rank.name} <Stars count={h.rank.stars} size={10} /></span>
                      <span className="font-mono text-gold">{fmtInt(h.xp)} XP</span>
                    </div>
                    <div className="mt-1.5"><ProgressBar value={h.rank.progress} color={h.emblemColor} height={4} /></div>
                    <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                      <Mini label="Done" value={h.completedMissions} />
                      <Mini label="Active" value={h.activeMissions} />
                      <Mini label="Rep." value={h.reputation} />
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      {h.status !== 'ACTIVE' ? <span className="flex items-center gap-1.5 text-[11px] text-muted">Hunter <StatusBadge status={h.status} /></span> : <span />}
                      {h.license ? <span className="flex items-center gap-1.5 text-[11px] text-muted">License <StatusBadge status={h.license.status} /></span> : <span className="text-[11px] text-muted">No license</span>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="panel overflow-x-auto">
              <table className="ha-table">
                <thead><tr><th>Hunter</th><th>ID</th><th>Specialty</th><th>Rank</th><th className="!text-right">XP</th><th className="!text-right">Done</th><th>License</th><th>Status</th><th>Registered</th><th /></tr></thead>
                <tbody>
                  {data.map((h) => (
                    <tr key={h.id} className="cursor-pointer" onClick={() => nav(`/hunters/${h.id}`)}>
                      <td><div className="flex items-center gap-3"><Portrait subject={h} size={32} /><span className="font-medium">{h.fullName}</span>{h.isSample && <SampleTag />}</div></td>
                      <td className="font-mono text-[12px] text-muted">{h.code}</td>
                      <td style={{ color: SPECIALTY_COLOR[h.specialty] }}>{h.specialty}</td>
                      <td><span className="flex items-center gap-1.5">{h.rank.name}<Stars count={h.rank.stars} size={9} /></span></td>
                      <td className="text-right font-mono tabular-nums">{fmtInt(h.xp)}</td>
                      <td className="text-right tabular-nums">{h.completedMissions}</td>
                      <td>{h.license ? <StatusBadge status={h.license.status} /> : <span className="text-muted">—</span>}</td>
                      <td><StatusBadge status={h.status} /></td>
                      <td className="text-muted">{fmtDate(h.registeredAt)}</td>
                      <td onClick={(e) => e.stopPropagation()}><div className="flex justify-end"><IconButton icon={Pencil} label="Edit" onClick={() => { setEditing(h); setFormOpen(true); }} /><IconButton icon={Trash2} label="Delete" className="hover:!text-scarlet" onClick={() => setDeleting(h)} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <HunterForm open={formOpen} hunter={editing} onClose={() => setFormOpen(false)} onSaved={(h) => { setFormOpen(false); if (!editing) nav(`/hunters/${h.id}`); else reload(); }} />
      <ConfirmDialog open={!!deleting} danger busy={busy} title={`Delete ${deleting?.fullName}?`} confirmLabel="Delete Hunter" onClose={() => setDeleting(null)} onConfirm={remove}
        message={<>This permanently removes <b>{deleting?.fullName}</b> ({deleting?.code}), their license, mission assignments, achievements and XP history. Any linked login is kept but unlinked. This cannot be undone.</>} />
    </>
  );
}

const Mini = ({ label, value }: { label: string; value: number }) => (
  <div className="rounded-lg bg-surface-2 py-1.5"><div className="font-display text-[15px] font-bold tabular-nums">{value}</div><div className="eyebrow !text-[8.5px]">{label}</div></div>
);
