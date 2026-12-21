import { useEffect, useState } from 'react';
import { Database, Info, Moon, Palette, Pencil, Plus, Server, Settings2, ShieldCheck, Sun, Trash2, UserCog } from 'lucide-react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { useAuth, useTheme, useToast } from '../context/AppContext';
import { Button, ConfirmDialog, ErrorState, Field, IconButton, Loading, Modal, PageHeader, Panel, Segmented, Select, StatusBadge } from '../components/ui';
import { Portrait } from '../components/Brand';
import { fmtDateTime, fmtInt } from '../lib/format';
import type { AppSettings, Hunter, Role, UserRow } from '../types';

interface SystemInfo {
  database: { engine: string; file: string; sizeBytes: number | null };
  runtime: { node: string; prisma: string; uptimeSeconds: number; platform: string };
  counts: Record<string, number>;
  sample: { hunters: number; missions: number; userCreatedHunters: number; userCreatedMissions: number };
}

export default function AdminPage() {
  const [tab, setTab] = useState<'users' | 'settings' | 'system'>('users');
  return (
    <>
      <PageHeader eyebrow="Dossier 08 · Administration" title="Settings & Administration" subtitle="Accounts, roles, application preferences and system information. Administrator clearance only." />
      <div className="mb-5"><Segmented value={tab} onChange={setTab} options={[{ value: 'users', label: 'Users & roles', icon: UserCog }, { value: 'settings', label: 'Application', icon: Settings2 }, { value: 'system', label: 'System', icon: Server }]} /></div>
      {tab === 'users' ? <UsersTab /> : tab === 'settings' ? <SettingsTab /> : <SystemTab />}
    </>
  );
}

function UsersTab() {
  const toast = useToast();
  const { user: me } = useAuth();
  const { data, error, loading, reload } = useAsync(() => api.get<UserRow[]>('/users'), []);
  const [editing, setEditing] = useState<UserRow | null | 'new'>(null);
  const [deleting, setDeleting] = useState<UserRow | null>(null);
  const [busy, setBusy] = useState(false);

  async function toggleActive(u: UserRow) {
    try { await api.put(`/users/${u.id}`, { name: u.name, email: u.email, role: u.role, active: !u.active, hunterId: u.hunterId }); toast('success', `${u.email} ${u.active ? 'deactivated' : 'activated'}`); reload(); }
    catch (e) { toast('error', (e as Error).message); }
  }
  async function remove() {
    if (!deleting) return; setBusy(true);
    try { await api.del(`/users/${deleting.id}`); toast('success', `Account ${deleting.email} deleted`); setDeleting(null); reload(); }
    catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  }

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? 'Failed'} onRetry={reload} />;
  return (
    <Panel title={`Application users · ${data.length}`} icon={UserCog} actions={<Button size="sm" variant="primary" icon={Plus} onClick={() => setEditing('new')}>New account</Button>} bodyClass="p-0">
      <table className="ha-table">
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Linked Hunter</th><th>Status</th><th>Last sign-in</th><th /></tr></thead>
        <tbody>
          {data.map((u) => (
            <tr key={u.id}>
              <td className="font-medium">{u.name}{u.id === me?.id && <span className="ml-2 font-mono text-[10px] text-gold">YOU</span>}</td>
              <td className="font-mono text-[12px] text-ink-2">{u.email}</td>
              <td><span className="inline-flex items-center gap-1.5 text-[12px]" style={{ color: u.role === 'ADMIN' ? 'var(--gold)' : 'var(--blue)' }}><ShieldCheck size={13} />{u.role === 'ADMIN' ? 'Administrator' : 'Hunter'}</span></td>
              <td>{u.hunter ? <span className="flex items-center gap-2"><Portrait subject={{ ...u.hunter, nenType: undefined }} size={24} />{u.hunter.fullName}</span> : <span className="text-muted">—</span>}</td>
              <td><button onClick={() => u.id !== me?.id && toggleActive(u)} disabled={u.id === me?.id} title={u.id === me?.id ? 'You cannot deactivate yourself' : u.active ? 'Click to deactivate' : 'Click to activate'} className="cursor-pointer disabled:cursor-not-allowed"><StatusBadge status={u.active ? 'ACTIVE' : 'INACTIVE'} /></button></td>
              <td className="text-[12px] text-muted">{u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : 'Never'}</td>
              <td><div className="flex justify-end"><IconButton icon={Pencil} label="Edit" onClick={() => setEditing(u)} />{u.id !== me?.id && <IconButton icon={Trash2} label="Delete" className="hover:!text-scarlet" onClick={() => setDeleting(u)} />}</div></td>
            </tr>
          ))}
        </tbody>
      </table>
      <UserModal state={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />
      <ConfirmDialog open={!!deleting} danger busy={busy} title={`Delete ${deleting?.email}?`} confirmLabel="Delete account" onClose={() => setDeleting(null)} onConfirm={remove}
        message={<>The login is removed permanently. The linked Hunter record (if any) is kept. Consider deactivating instead.</>} />
    </Panel>
  );
}

function UserModal({ state, onClose, onSaved }: { state: UserRow | null | 'new'; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const isNew = state === 'new';
  const u = state && state !== 'new' ? state : null;
  const hunters = useAsync(() => (state ? api.get<Hunter[]>('/hunters', { sort: 'name' }) : Promise.resolve(null)), [!!state]);
  const [f, setF] = useState({ name: '', email: '', role: 'HUNTER' as Role, active: true, hunterId: '', password: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (state) setF(u ? { name: u.name, email: u.email, role: u.role, active: u.active, hunterId: u.hunterId ?? '', password: '' } : { name: '', email: '', role: 'HUNTER', active: true, hunterId: '', password: '' }); }, [state, u]);

  async function save() {
    if (f.name.trim().length < 2) return toast('error', 'Enter a name');
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return toast('error', 'Enter a valid email');
    if (isNew && f.password.length < 8) return toast('error', 'Password must have at least 8 characters');
    if (!isNew && f.password && f.password.length < 8) return toast('error', 'New password must have at least 8 characters');
    if (f.role === 'HUNTER' && !f.hunterId) return toast('error', 'Link a Hunter record to a Hunter account');
    setBusy(true);
    try {
      const body = { ...f, hunterId: f.hunterId || null, password: f.password || undefined };
      if (isNew) await api.post('/users', body); else await api.put(`/users/${u!.id}`, body);
      toast('success', isNew ? `Account ${f.email} created` : `Account ${f.email} updated`); onSaved();
    } catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  }

  return (
    <Modal open={!!state} onClose={onClose} width={520} eyebrow="Access control" title={isNew ? 'Create account' : `Edit ${u?.email}`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>{isNew ? 'Create account' : 'Save'}</Button></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Name" className="col-span-2"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email" className="col-span-2"><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Role"><Select value={f.role} onChange={(v) => setF({ ...f, role: v as Role })} options={[{ value: 'ADMIN', label: 'Administrator' }, { value: 'HUNTER', label: 'Hunter' }]} /></Field>
        <Field label="Account"><Select value={f.active ? '1' : '0'} onChange={(v) => setF({ ...f, active: v === '1' })} options={[{ value: '1', label: 'Active' }, { value: '0', label: 'Deactivated' }]} /></Field>
        <Field label="Linked Hunter record" hint={f.role === 'HUNTER' ? 'Required for Hunter accounts' : 'Optional for administrators'} className="col-span-2">
          <Select value={f.hunterId} onChange={(v) => setF({ ...f, hunterId: v })} placeholder="— None —" options={(hunters.data ?? []).map((h) => ({ value: h.id, label: `${h.fullName} (${h.code})` }))} />
        </Field>
        <Field label={isNew ? 'Password' : 'Reset password'} hint={isNew ? 'At least 8 characters' : 'Leave empty to keep the current password'} className="col-span-2">
          <input className="input" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

function SettingsTab() {
  const toast = useToast();
  const { settings, refreshSettings } = useAuth();
  const { theme, setTheme } = useTheme();
  const [f, setF] = useState<AppSettings | null>(settings);
  const [busy, setBusy] = useState(false);
  useEffect(() => setF(settings), [settings]);
  if (!f) return <Loading />;
  async function save() {
    setBusy(true);
    try { await api.put('/settings', f); await refreshSettings(); toast('success', 'Settings saved'); }
    catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="General configuration" icon={Settings2}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Association name" className="col-span-2"><input className="input" value={f.associationName} onChange={(e) => setF({ ...f, associationName: e.target.value })} maxLength={60} /></Field>
          <Field label="Motto / subtitle" className="col-span-2"><input className="input" value={f.motto} onChange={(e) => setF({ ...f, motto: e.target.value })} maxLength={80} /></Field>
          <Field label="License validity (years)" hint="Default when issuing"><input className="input" type="number" min={1} max={20} value={f.licenseValidityYears} onChange={(e) => setF({ ...f, licenseValidityYears: e.target.value })} /></Field>
          <Field label="Deadline warning (days)" hint="Dashboard highlight"><input className="input" type="number" min={1} max={90} value={f.deadlineWarningDays} onChange={(e) => setF({ ...f, deadlineWarningDays: e.target.value })} /></Field>
          <Field label="Default theme for new visitors" className="col-span-2"><Select value={f.defaultTheme} onChange={(v) => setF({ ...f, defaultTheme: v as 'dark' | 'light' })} options={[{ value: 'dark', label: 'Dark — cinematic' }, { value: 'light', label: 'Light — parchment' }]} /></Field>
        </div>
        <div className="mt-5 flex justify-end"><Button variant="primary" loading={busy} onClick={save}>Save settings</Button></div>
      </Panel>
      <Panel title="Theme preference (this browser)" icon={Palette}>
        <div className="grid grid-cols-2 gap-4">
          {(['dark', 'light'] as const).map((t) => (
            <button key={t} onClick={() => setTheme(t)} aria-pressed={theme === t} className="cursor-pointer rounded-xl border p-3 text-left transition" style={{ borderColor: theme === t ? 'var(--gold)' : 'var(--line)' }}>
              <div data-theme={t} className="h-28 overflow-hidden rounded-lg border border-line" style={{ background: 'var(--bg)' }}>
                <div className="flex h-full">
                  <div className="w-1/4 border-r border-line" style={{ background: 'var(--bg-2)' }} />
                  <div className="flex-1 space-y-2 p-2.5"><div className="h-2 w-1/2 rounded" style={{ background: 'var(--gold)' }} /><div className="h-10 rounded-md border border-line" style={{ background: 'var(--surface)' }} /><div className="flex gap-1.5"><span className="h-2 w-6 rounded" style={{ background: 'var(--green)' }} /><span className="h-2 w-6 rounded" style={{ background: 'var(--blue)' }} /><span className="h-2 w-6 rounded" style={{ background: 'var(--scarlet)' }} /></div></div>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-2 font-medium">{t === 'dark' ? <Moon size={14} /> : <Sun size={14} />}{t === 'dark' ? 'Dark' : 'Light'}</div>
            </button>
          ))}
        </div>
        <p className="mt-4 flex gap-2 text-[12px] text-muted"><Info size={14} className="mt-0.5 shrink-0" />Your choice is stored in this browser and overrides the Association default.</p>
      </Panel>
    </div>
  );
}

function SystemTab() {
  const { data, error, loading, reload } = useAsync(() => api.get<SystemInfo>('/settings/system'), []);
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? 'Failed'} onRetry={reload} />;
  const up = data.runtime.uptimeSeconds;
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Panel title="Database" icon={Database}>
        <Row k="Engine" v={`${data.database.engine} (Prisma ORM)`} /><Row k="File" v={data.database.file} /><Row k="Size" v={data.database.sizeBytes ? `${(data.database.sizeBytes / 1024).toFixed(0)} KB` : '—'} />
        <div className="gold-rule my-3" />
        {Object.entries(data.counts).map(([k, v]) => <Row key={k} k={k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())} v={fmtInt(v)} />)}
      </Panel>
      <Panel title="Sample vs. user data" icon={Info}>
        <p className="mb-3 text-[12.5px] text-muted">Records created by the seed script carry a <b>Sample</b> tag in the interface and an <code>isSample</code> flag in the database.</p>
        <Row k="Sample Hunters" v={fmtInt(data.sample.hunters)} /><Row k="User-created Hunters" v={fmtInt(data.sample.userCreatedHunters)} />
        <Row k="Sample missions" v={fmtInt(data.sample.missions)} /><Row k="User-created missions" v={fmtInt(data.sample.userCreatedMissions)} />
      </Panel>
      <Panel title="Runtime" icon={Server}>
        <Row k="Node.js" v={data.runtime.node} /><Row k="Prisma Client" v={data.runtime.prisma} /><Row k="Platform" v={data.runtime.platform} />
        <Row k="API uptime" v={`${Math.floor(up / 3600)}h ${Math.floor((up % 3600) / 60)}m`} /><Row k="Application" v="Hunter Association v1.0.0" />
      </Panel>
    </div>
  );
}
const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between gap-3 py-1 text-[13px]"><span className="text-ink-2">{k}</span><span className="font-mono text-[12.5px]">{v}</span></div>;
