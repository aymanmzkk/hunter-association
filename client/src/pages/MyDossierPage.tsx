import { useEffect, useState } from 'react';
import { ImageUp, Pencil } from 'lucide-react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { useToast } from '../context/AppContext';
import { Button, EmptyState, ErrorState, Field, Loading, Modal, Panel } from '../components/ui';
import { ProfileView } from '../components/ProfileView';
import { readImage } from '../components/HunterForm';
import { toInputDate } from '../lib/format';
import type { HunterProfile } from '../types';

/** A Hunter's own dossier. Only origin, description, date of birth and portrait are self-editable. */
export default function MyDossierPage() {
  const toast = useToast();
  const { data, error, loading, reload, setData } = useAsync(() => api.get<HunterProfile>('/me/hunter'), []);
  const [open, setOpen] = useState(false);
  if (loading && !data) return <Loading />;
  if (error?.includes('No Hunter record')) return <Panel><EmptyState title="No Hunter record linked" message="Ask an administrator to link your account to your Hunter record." /></Panel>;
  if (error || !data) return <ErrorState message={error ?? 'Failed'} onRetry={reload} />;

  async function upload(file?: File) {
    if (!file) return;
    try {
      const dataUrl = await readImage(file);
      const { portraitUrl } = await api.post<{ portraitUrl: string }>('/me/hunter/portrait', { dataUrl });
      setData({ ...data!, portraitUrl }); toast('success', 'Portrait updated');
    } catch (e) { toast('error', (e as Error).message); }
  }

  return (
    <>
      <div className="eyebrow mb-3 flex items-center gap-2"><span className="inline-block h-px w-6 bg-gold" />My dossier · Field agent record</div>
      <ProfileView h={data} actions={<>
        <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface-2 px-3 text-[12.5px] hover:border-line-strong">
          <ImageUp size={14} /> Change portrait<input type="file" className="hidden" accept="image/png,image/jpeg,image/webp" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <Button size="sm" icon={Pencil} onClick={() => setOpen(true)}>Edit personal details</Button>
      </>} />
      <SelfEdit open={open} h={data} onClose={() => setOpen(false)} onSaved={(h) => { setOpen(false); setData(h); }} />
    </>
  );
}

function SelfEdit({ open, h, onClose, onSaved }: { open: boolean; h: HunterProfile; onClose: () => void; onSaved: (h: HunterProfile) => void }) {
  const toast = useToast();
  const [f, setF] = useState({ origin: '', description: '', dateOfBirth: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setF({ origin: h.origin, description: h.description, dateOfBirth: toInputDate(h.dateOfBirth) }); }, [open, h]);
  async function save() {
    if (f.origin.trim().length < 2) return toast('error', 'Origin is required');
    setBusy(true);
    try { onSaved(await api.patch<HunterProfile>('/me/hunter', { ...f, dateOfBirth: f.dateOfBirth || null })); toast('success', 'Profile updated'); }
    catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} width={520} eyebrow={h.code} title="Edit personal details"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Save</Button></>}>
      <div className="space-y-4">
        <Field label="Origin"><input className="input" value={f.origin} onChange={(e) => setF({ ...f, origin: e.target.value })} /></Field>
        <Field label="Date of birth" hint="Optional"><input className="input" type="date" value={f.dateOfBirth} onChange={(e) => setF({ ...f, dateOfBirth: e.target.value })} /></Field>
        <Field label="About me"><textarea className="input" rows={4} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={1200} /></Field>
        <p className="text-[12px] text-muted">Name, specialty, rank, XP, reputation and license details are maintained by the Association.</p>
      </div>
    </Modal>
  );
}
