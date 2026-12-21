import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarRange, IdCard, LayoutGrid, List, Pause, Play, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useAsync, useDebounced } from '../hooks/useAsync';
import { useAuth, useToast } from '../context/AppContext';
import { Button, ConfirmDialog, EmptyState, ErrorState, Field, IconButton, Loading, Modal, PageHeader, SampleTag, Segmented, Select, StatTile, StatusBadge } from '../components/ui';
import { Portrait } from '../components/Brand';
import { LicenseCard } from '../components/LicenseCard';
import { LICENSE_STATUS, SPECIALTIES, STATUS_META } from '../lib/domain';
import { daysUntil, fmtDate, toInputDate } from '../lib/format';
import type { Hunter, License } from '../types';

export default function LicensesPage() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [expiresTo, setExpiresTo] = useState('');
  const [sort, setSort] = useState('number');
  const [view, setView] = useState<'cards' | 'table'>('cards');
  const [issueOpen, setIssueOpen] = useState(false);
  const [editing, setEditing] = useState<License | null>(null);
  const [suspending, setSuspending] = useState<License | null>(null);
  const [revoking, setRevoking] = useState<License | null>(null);
  const [busy, setBusy] = useState(false);
  const dq = useDebounced(q);

  const { data, error, loading, reload } = useAsync(() => api.get<License[]>('/licenses', { q: dq, status, specialty, expiresTo, sort }), [dq, status, specialty, expiresTo, sort]);
  const all = useAsync(() => api.get<License[]>('/licenses'), [data]);
  const by = (s: string) => all.data?.filter((l) => l.status === s).length ?? 0;

  async function reactivate(l: License) {
    try { await api.post(`/licenses/${l.id}/reactivate`); toast('success', `License ${l.number} reactivated`); reload(); }
    catch (e) { toast('error', (e as Error).message); }
  }
  async function revoke() {
    if (!revoking) return;
    setBusy(true);
    try { await api.del(`/licenses/${revoking.id}`); toast('success', `License ${revoking.number} revoked`); setRevoking(null); reload(); }
    catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  }

  const actions = (l: License) => (
    <>
      <IconButton icon={CalendarRange} label="Edit dates" onClick={() => setEditing(l)} />
      {l.status === 'ACTIVE' ? <IconButton icon={Pause} label="Suspend" className="hover:!text-scarlet" onClick={() => setSuspending(l)} />
        : <IconButton icon={Play} label={l.status === 'EXPIRED' ? 'Reactivate (extend expiry first)' : 'Reactivate'} className="hover:!text-green" onClick={() => reactivate(l)} />}
      <IconButton icon={Trash2} label="Revoke license" className="hover:!text-scarlet" onClick={() => setRevoking(l)} />
    </>
  );

  return (
    <>
      <PageHeader eyebrow="Dossier 04 · Credentials" title="Hunter Licenses" subtitle="Issue, audit, suspend and renew the Association's most valuable document."
        actions={<Button variant="primary" icon={Plus} onClick={() => setIssueOpen(true)}>Issue license</Button>} />

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4 stagger">
        <StatTile label="Licenses on file" value={all.data?.length ?? '—'} icon={IdCard} />
        <StatTile label="Active" value={by('ACTIVE')} icon={Play} accent="var(--green)" />
        <StatTile label="Suspended" value={by('SUSPENDED')} icon={Pause} accent="var(--scarlet)" />
        <StatTile label="Expired" value={by('EXPIRED')} icon={CalendarRange} accent="var(--amber)" />
      </div>

      <div className="panel mb-5 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-60 flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input !pl-9" placeholder="License number or Hunter name…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search licenses" /></div>
        <Select className="!w-36" value={status} onChange={setStatus} options={LICENSE_STATUS.map((s) => ({ value: s, label: STATUS_META[s].label }))} placeholder="Any status" aria-label="Status" />
        <Select className="!w-44" value={specialty} onChange={setSpecialty} options={SPECIALTIES} placeholder="All specialties" aria-label="Specialty" />
        <label className="flex items-center gap-2 text-[12px] text-muted">Expires before <input type="date" className="input !w-40" value={expiresTo} onChange={(e) => setExpiresTo(e.target.value)} /></label>
        <Select className="!w-40" value={sort} onChange={setSort} aria-label="Sort" options={[{ value: 'number', label: 'Sort: Number' }, { value: 'expires', label: 'Sort: Expiry' }, { value: 'issued', label: 'Sort: Newest' }]} />
        <Segmented value={view} onChange={setView} options={[{ value: 'cards', label: 'Cards', icon: LayoutGrid }, { value: 'table', label: 'Table', icon: List }]} />
      </div>

      {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? (
        <div className="panel"><EmptyState icon={IdCard} title="No licenses found" message="Adjust the filters, or issue a license to a registered Hunter." /></div>
      ) : view === 'cards' ? (
        <div className="grid justify-items-center gap-x-6 gap-y-7 grid-cols-[repeat(auto-fill,minmax(400px,1fr))] stagger">
          {data.map((l) => {
            const d = daysUntil(l.expiresAt);
            return (
              <div key={l.id} className="flex flex-col items-center">
                <LicenseCard data={l} width={400} />
                <div className="mt-2.5 flex w-[400px] items-center justify-between">
                  <div className="text-[12px] text-muted">
                    {l.status === 'SUSPENDED' ? <span className="text-scarlet" title={l.suspensionReason ?? ''}>Suspended: {l.suspensionReason}</span>
                      : l.status === 'EXPIRED' ? <span className="text-amber">Expired {fmtDate(l.expiresAt)}</span>
                      : <span style={{ color: d < 90 ? 'var(--amber)' : undefined }}>Expires in {d} days</span>}
                    {l.isSample && <span className="ml-2"><SampleTag /></span>}
                  </div>
                  <div className="flex">{actions(l)}</div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="ha-table">
            <thead><tr><th>License No.</th><th>Hunter</th><th>Specialty</th><th>Issued</th><th>Expires</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.map((l) => (
                <tr key={l.id}>
                  <td className="font-mono text-[12.5px]">{l.number}</td>
                  <td><Link to={`/hunters/${l.hunter.id}`} className="flex items-center gap-2.5 hover:text-gold"><Portrait subject={l.hunter} size={30} />{l.hunter.fullName}</Link></td>
                  <td>{l.hunter.specialty}</td><td>{fmtDate(l.issuedAt)}</td><td>{fmtDate(l.expiresAt)}</td>
                  <td><StatusBadge status={l.status} /></td>
                  <td><div className="flex justify-end">{actions(l)}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <IssueModal open={issueOpen} onClose={() => setIssueOpen(false)} onSaved={() => { setIssueOpen(false); reload(); }} />
      <DatesModal license={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />
      <SuspendModal license={suspending} onClose={() => setSuspending(null)} onSaved={() => { setSuspending(null); reload(); }} />
      <ConfirmDialog open={!!revoking} danger busy={busy} title={`Revoke license ${revoking?.number}?`} confirmLabel="Revoke license" onClose={() => setRevoking(null)} onConfirm={revoke}
        message={<>The license record is deleted and <b>{revoking?.hunter.fullName}</b> will hold no license (and can no longer be assigned missions). Prefer <b>Suspend</b> if this may be temporary.</>} />
    </>
  );
}

function IssueModal({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { settings } = useAuth();
  const years = Number(settings?.licenseValidityYears ?? 5);
  const hunters = useAsync(() => (open ? api.get<Hunter[]>('/hunters', { sort: 'name' }) : Promise.resolve(null)), [open]);
  const candidates = (hunters.data ?? []).filter((h) => !h.license);
  const today = new Date().toISOString().slice(0, 10);
  const [hunterId, setHunterId] = useState('');
  const [issuedAt, setIssuedAt] = useState(today);
  const [expiresAt, setExpiresAt] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setHunterId(''); setIssuedAt(today); } }, [open, today]);
  useEffect(() => { const d = new Date(issuedAt); if (!isNaN(+d)) { d.setUTCFullYear(d.getUTCFullYear() + years); setExpiresAt(d.toISOString().slice(0, 10)); } }, [issuedAt, years]);
  const h = candidates.find((x) => x.id === hunterId);

  async function save() {
    if (!hunterId) { toast('error', 'Choose a Hunter'); return; }
    if (expiresAt <= issuedAt) { toast('error', 'Expiration must be after the issue date'); return; }
    setBusy(true);
    try { const l = await api.post<License>('/licenses', { hunterId, issuedAt, expiresAt }); toast('success', `License ${l.number} issued to ${l.hunter.fullName}`); onSaved(); }
    catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} width={560} eyebrow="Credential office" title="Issue a Hunter License"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save} disabled={!candidates.length}>Issue license</Button></>}>
      {hunters.loading ? <Loading /> : !candidates.length ? <EmptyState icon={IdCard} title="Every Hunter already holds a license" message="Register a new Hunter first." /> : (
        <div className="space-y-4">
          <Field label="Hunter"><Select value={hunterId} onChange={setHunterId} placeholder="Select a Hunter without a license…" options={candidates.map((c) => ({ value: c.id, label: `${c.fullName} (${c.code})` }))} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Issue date"><input type="date" className="input" value={issuedAt} onChange={(e) => setIssuedAt(e.target.value)} /></Field>
            <Field label="Expiration date" hint={`Default validity: ${years} years`}><input type="date" className="input" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></Field>
          </div>
          {h && <div className="flex justify-center pt-2"><LicenseCard width={400} data={{ number: '287-' + issuedAt.slice(0, 4) + '-····', issuedAt, expiresAt, status: 'ACTIVE', hunter: h }} /></div>}
        </div>
      )}
    </Modal>
  );
}

function DatesModal({ license, onClose, onSaved }: { license: License | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [issuedAt, setIssuedAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (license) { setIssuedAt(toInputDate(license.issuedAt)); setExpiresAt(toInputDate(license.expiresAt)); } }, [license]);
  async function save() {
    if (expiresAt <= issuedAt) { toast('error', 'Expiration must be after the issue date'); return; }
    setBusy(true);
    try { await api.put(`/licenses/${license!.id}`, { issuedAt, expiresAt }); toast('success', `License ${license!.number} updated`); onSaved(); }
    catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  }
  const extend = (y: number) => { const d = new Date(expiresAt > new Date().toISOString().slice(0, 10) ? expiresAt : new Date()); d.setUTCFullYear(d.getUTCFullYear() + y); setExpiresAt(d.toISOString().slice(0, 10)); };
  return (
    <Modal open={!!license} onClose={onClose} width={480} eyebrow={license?.number} title="Manage license dates"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Save dates</Button></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Issue date"><input type="date" className="input" value={issuedAt} onChange={(e) => setIssuedAt(e.target.value)} /></Field>
        <Field label="Expiration date"><input type="date" className="input" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></Field>
      </div>
      <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => extend(1)}>+1 year</Button><Button size="sm" onClick={() => extend(5)}>Renew 5 years</Button></div>
      <p className="mt-3 text-[12px] text-muted">An expired license becomes active again when its expiry moves into the future. Suspended licenses stay suspended until reactivated.</p>
    </Modal>
  );
}

function SuspendModal({ license, onClose, onSaved }: { license: License | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (license) setReason(''); }, [license]);
  async function save() {
    if (reason.trim().length < 3) { toast('error', 'Give a reason for the suspension'); return; }
    setBusy(true);
    try { await api.post(`/licenses/${license!.id}/suspend`, { reason }); toast('success', `License ${license!.number} suspended`); onSaved(); }
    catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal open={!!license} onClose={onClose} width={480} eyebrow={license?.number} title={`Suspend ${license?.hunter.fullName}'s license`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="danger" loading={busy} onClick={save}>Suspend license</Button></>}>
      <Field label="Reason (recorded in the audit log)"><textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} /></Field>
      <p className="mt-3 text-[12px] text-muted">A suspended Hunter cannot be assigned to new missions until the license is reactivated.</p>
    </Modal>
  );
}
