import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, CheckCircle2, Coins, Lock, Pencil, Play, RotateCcw, Search, Trash2, UserPlus, Users, XCircle } from 'lucide-react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { useAuth, useToast } from '../context/AppContext';
import { Button, ConfirmDialog, DifficultyBadge, EmptyState, ErrorState, Loading, Modal, Panel, SampleTag, StatusBadge } from '../components/ui';
import { Portrait } from '../components/Brand';
import { MissionForm } from '../components/MissionForm';
import { DIFFICULTY_META, MISSION_STATUS, STATUS_META } from '../lib/domain';
import { cx, fmtDate, fmtInt, fmtJenny, timeAgo } from '../lib/format';
import type { Activity, Hunter, Mission } from '../types';

type MissionDetail = Mission & { activities: Activity[] };

// Mirrors the server's transition table (server enforces it).
const NEXT: Record<string, { to: string; label: string; icon: typeof Play; variant: 'primary' | 'secondary' | 'danger' }[]> = {
  AVAILABLE: [{ to: 'CANCELLED', label: 'Cancel mission', icon: XCircle, variant: 'danger' }],
  ASSIGNED: [{ to: 'IN_PROGRESS', label: 'Start mission', icon: Play, variant: 'primary' }, { to: 'COMPLETED', label: 'Mark completed', icon: CheckCircle2, variant: 'secondary' }, { to: 'CANCELLED', label: 'Cancel', icon: XCircle, variant: 'danger' }],
  IN_PROGRESS: [{ to: 'COMPLETED', label: 'Mark completed', icon: CheckCircle2, variant: 'primary' }, { to: 'ASSIGNED', label: 'Pause (back to assigned)', icon: RotateCcw, variant: 'secondary' }, { to: 'CANCELLED', label: 'Cancel', icon: XCircle, variant: 'danger' }],
  CANCELLED: [{ to: 'AVAILABLE', label: 'Reopen mission', icon: RotateCcw, variant: 'secondary' }],
  COMPLETED: [],
};

export default function MissionDetailPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const { data: m, error, loading, reload, setData } = useAsync(() => api.get<MissionDetail>(`/missions/${id}`), [id]);
  const [editOpen, setEditOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading && !m) return <Loading />;
  if (error || !m) return <ErrorState message={error ?? 'Mission not found'} onRetry={reload} />;
  const meta = DIFFICULTY_META[m.difficulty];
  const stepIndex = MISSION_STATUS.indexOf(m.status);

  async function changeStatus(to: string) {
    setBusy(true);
    try {
      const r = await api.patch<{ mission: Mission; award: { xpEach: number; hunters: number } | null }>(`/missions/${m!.id}/status`, { status: to });
      toast('success', r.award ? `Mission completed — ${fmtInt(r.award.xpEach)} XP awarded to ${r.award.hunters} Hunter(s)` : `Mission moved to ${STATUS_META[to].label}`);
      setPending(null); reload();
    } catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    try { await api.del(`/missions/${m!.id}`); toast('success', `Mission ${m!.code} deleted`); nav('/missions'); }
    catch (e) { toast('error', (e as Error).message); setBusy(false); }
  }

  return (
    <>
      <Link to="/missions" className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] text-muted hover:text-gold"><ArrowLeft size={14} /> All missions</Link>

      <section className="panel panel-ticks relative mb-5 overflow-hidden animate-rise">
        <div className="absolute inset-0" style={{ background: `radial-gradient(600px 240px at 100% 0%, color-mix(in oklab, ${meta.color} 22%, transparent), transparent 70%)` }} />
        <div className="relative flex flex-wrap items-start gap-6 p-7">
          <DifficultyBadge level={m.difficulty} size={74} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">{m.code} · {m.category} · Class {m.difficulty} — {meta.label} {m.isSample && <SampleTag />}</div>
            <h1 className="display mt-1 text-[30px] font-bold leading-tight">{m.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-ink-2">
              <StatusBadge status={m.status} />
              <span>Posted {fmtDate(m.createdAt)}</span>
              <span>Deadline {fmtDate(m.deadline)}</span>
              {m.completedAt && <span className="text-green">Completed {fmtDate(m.completedAt)}</span>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line bg-bg-2/70 px-4 py-3"><div className="eyebrow">Reward</div><div className="mt-1 flex items-center gap-1.5 font-display text-[18px] font-bold text-gold"><Coins size={16} />{fmtJenny(m.reward)}</div></div>
            <div className="rounded-xl border border-line bg-bg-2/70 px-4 py-3"><div className="eyebrow">XP each</div><div className="mt-1 font-display text-[18px] font-bold">+{fmtInt(m.xpReward)}</div></div>
          </div>
        </div>

        {/* Status track */}
        <div className="relative flex items-center gap-0 border-t border-line px-7 py-4">
          {(['AVAILABLE', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED'] as const).map((s, i, arr) => {
            const reached = m.status !== 'CANCELLED' && stepIndex >= i;
            return (
              <div key={s} className="flex flex-1 items-center last:flex-none">
                <div className="flex items-center gap-2">
                  <span className={cx('grid h-6 w-6 place-items-center rounded-full border text-[11px]', reached ? 'border-gold bg-gold text-gold-ink' : 'border-line text-muted')}>{reached ? <Check size={13} /> : i + 1}</span>
                  <span className={cx('text-[12px]', reached ? 'text-ink' : 'text-muted')}>{STATUS_META[s].label}</span>
                </div>
                {i < arr.length - 1 && <span className={cx('mx-3 h-px flex-1', reached && stepIndex > i ? 'bg-gold' : 'bg-line')} />}
              </div>
            );
          })}
          {m.status === 'CANCELLED' && <span className="ml-6"><StatusBadge status="CANCELLED" /></span>}
        </div>

        {isAdmin && (
          <div className="relative flex flex-wrap items-center gap-2 border-t border-line px-7 py-3">
            {NEXT[m.status].map((a) => <Button key={a.to} size="sm" variant={a.variant} icon={a.icon} onClick={() => setPending(a.to)}>{a.label}</Button>)}
            {m.status === 'COMPLETED' && <span className="flex items-center gap-1.5 text-[12px] text-muted"><Lock size={13} /> Completed missions are closed; XP was paid once and cannot be paid again.</span>}
            <span className="flex-1" />
            <Button size="sm" icon={Pencil} onClick={() => setEditOpen(true)}>Edit</Button>
            <Button size="sm" variant="danger" icon={Trash2} onClick={() => setDeleteOpen(true)}>Delete</Button>
          </div>
        )}
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="space-y-5">
          <Panel title="Briefing"><p className="whitespace-pre-wrap leading-relaxed text-ink-2">{m.description || 'No briefing provided.'}</p></Panel>
          <Panel title={`Assigned Hunters · ${m.hunters.length}`} icon={Users}
            actions={isAdmin && !['COMPLETED', 'CANCELLED'].includes(m.status) && <Button size="sm" icon={UserPlus} onClick={() => setAssignOpen(true)}>Manage team</Button>} bodyClass="p-2">
            {m.hunters.length ? m.hunters.map((h) => {
              const inner = (
                <>
                  <Portrait subject={h} size={40} />
                  <div className="min-w-0 flex-1"><div className="font-medium">{h.fullName}</div><div className="text-[11.5px] text-muted">{h.code} · {h.specialty}</div></div>
                  <span className="text-[11.5px] text-muted">Assigned {fmtDate(h.assignedAt)}</span>
                </>
              );
              return isAdmin ? <Link key={h.id} to={`/hunters/${h.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface-2">{inner}</Link> : <div key={h.id} className="flex items-center gap-3 px-3 py-2">{inner}</div>;
            }) : <EmptyState icon={Users} title="No Hunters assigned" message={isAdmin ? 'Assign a team to move this mission forward.' : undefined} />}
          </Panel>
        </div>
        <Panel title="Mission log" bodyClass="p-0">
          {m.activities.length ? (
            <ol className="px-5 py-3">
              {m.activities.map((a) => (
                <li key={a.id} className="relative border-l border-line pl-4 pb-3 last:pb-0">
                  <span className="absolute -left-[4.5px] top-1.5 h-2 w-2 rotate-45 bg-gold" />
                  <p className="text-[12.8px]">{a.message}</p><p className="text-[11px] text-muted">{timeAgo(a.createdAt)}</p>
                </li>
              ))}
            </ol>
          ) : <EmptyState title="No log entries" />}
        </Panel>
      </div>

      {isAdmin && <>
        <MissionForm open={editOpen} mission={m} onClose={() => setEditOpen(false)} onSaved={(x) => { setEditOpen(false); setData({ ...m, ...x }); }} />
        <AssignModal open={assignOpen} mission={m} onClose={() => setAssignOpen(false)} onSaved={() => { setAssignOpen(false); reload(); }} />
        <ConfirmDialog open={!!pending} busy={busy} danger={pending === 'CANCELLED'} title={pending === 'COMPLETED' ? 'Complete this mission?' : `Move to ${pending ? STATUS_META[pending].label : ''}?`}
          confirmLabel={pending === 'COMPLETED' ? 'Complete & award XP' : 'Confirm'} onClose={() => setPending(null)} onConfirm={() => pending && changeStatus(pending)}
          message={pending === 'COMPLETED'
            ? <>Each of the {m.hunters.length} assigned Hunter(s) receives <b>{fmtInt(m.xpReward)} XP</b> and reputation; the reward of <b>{fmtJenny(m.reward)}</b> is recorded as distributed. Completion is final.</>
            : <>Mission <b>{m.code}</b> will move from {STATUS_META[m.status].label} to {pending ? STATUS_META[pending].label : ''}.</>} />
        <ConfirmDialog open={deleteOpen} danger busy={busy} title={`Delete mission ${m.code}?`} confirmLabel="Delete mission" onClose={() => setDeleteOpen(false)} onConfirm={remove}
          message={<>This removes the mission and its assignments. XP already paid to Hunters stays in their ledger. This cannot be undone.</>} />
      </>}
    </>
  );
}

function AssignModal({ open, mission, onClose, onSaved }: { open: boolean; mission: Mission; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const { data } = useAsync(() => (open ? api.get<Hunter[]>('/hunters', { sort: 'xp' }) : Promise.resolve(null)), [open]);
  useMemo(() => { if (open) setSel(new Set(mission.hunters.map((h) => h.id))); }, [open, mission]);
  const list = (data ?? []).filter((h) => h.fullName.toLowerCase().includes(q.toLowerCase()) || h.specialty.toLowerCase().includes(q.toLowerCase()));

  async function save() {
    setBusy(true);
    try { await api.put(`/missions/${mission.id}/assignments`, { hunterIds: [...sel] }); toast('success', 'Mission team updated'); onSaved(); }
    catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} width={620} eyebrow={`Mission ${mission.code}`} title="Assign Hunters"
      footer={<><span className="mr-auto self-center text-[12.5px] text-muted">{sel.size} selected</span><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Save team</Button></>}>
      <div className="relative mb-3"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input !pl-9" placeholder="Filter by name or specialty…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <p className="mb-3 text-[12px] text-muted">Only Hunters with an active status and an active license can be assigned.</p>
      <div className="max-h-[50vh] space-y-1 overflow-y-auto">
        {!data ? <Loading /> : list.map((h) => {
          const eligible = h.status === 'ACTIVE' && h.license?.status === 'ACTIVE';
          const checked = sel.has(h.id);
          return (
            <label key={h.id} className={cx('flex items-center gap-3 rounded-lg border px-3 py-2 transition', checked ? 'border-gold bg-[color-mix(in_oklab,var(--gold)_7%,transparent)]' : 'border-transparent hover:bg-surface-2', !eligible && !checked && 'opacity-45')}>
              <input type="checkbox" className="accent-[var(--gold)] h-4 w-4" checked={checked} disabled={!eligible && !checked}
                onChange={() => setSel((s) => { const n = new Set(s); if (n.has(h.id)) n.delete(h.id); else n.add(h.id); return n; })} />
              <Portrait subject={h} size={34} />
              <div className="min-w-0 flex-1"><div className="font-medium">{h.fullName}</div><div className="text-[11.5px] text-muted">{h.specialty} · {h.rank.name} · {h.activeMissions} active</div></div>
              {!eligible && <span className="text-[11px] text-scarlet">{h.status !== 'ACTIVE' ? STATUS_META[h.status].label : h.license ? `License ${STATUS_META[h.license.status].label.toLowerCase()}` : 'No license'}</span>}
            </label>
          );
        })}
      </div>
    </Modal>
  );
}
