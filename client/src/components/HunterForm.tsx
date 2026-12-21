import { useEffect, useState } from 'react';
import { ImageUp, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/AppContext';
import { Button, Field, Modal, Select } from './ui';
import { Portrait } from './Brand';
import { HUNTER_STATUS, NEN_COLOR, NEN_TYPES, SPECIALTIES, STATUS_META } from '../lib/domain';
import { toInputDate } from '../lib/format';
import type { Hunter, HunterProfile } from '../types';

const blank = { fullName: '', email: '', origin: '', specialty: 'Other', nenType: 'Enhancer', emblemColor: '#e02e48', dateOfBirth: '', reputation: 50, description: '', status: 'ACTIVE', portraitUrl: '' };
type Form = typeof blank;

export function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return reject(new Error('Use a PNG, JPEG or WebP image'));
    if (file.size > 2 * 1024 * 1024) return reject(new Error('Image must be 2 MB or smaller'));
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(new Error('Could not read file'));
    r.readAsDataURL(file);
  });
}

/** Create / edit Hunter. Client validation mirrors the server's zod schema; server errors are surfaced too. */
export function HunterForm({ open, hunter, onClose, onSaved }: { open: boolean; hunter: Hunter | null; onClose: () => void; onSaved: (h: HunterProfile) => void }) {
  const toast = useToast();
  const [f, setF] = useState<Form>(blank);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [busy, setBusy] = useState(false);
  const [pendingImage, setPendingImage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrors({}); setPendingImage(null);
    setF(hunter ? {
      fullName: hunter.fullName, email: hunter.email, origin: hunter.origin, specialty: hunter.specialty, nenType: hunter.nenType, emblemColor: hunter.emblemColor,
      dateOfBirth: toInputDate(hunter.dateOfBirth), reputation: hunter.reputation, description: hunter.description, status: hunter.status, portraitUrl: hunter.portraitUrl ?? '',
    } : blank);
  }, [open, hunter]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF((x) => ({ ...x, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  function validate() {
    const e: typeof errors = {};
    if (f.fullName.trim().length < 2) e.fullName = 'Enter the Hunter\'s full name';
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Enter a valid email';
    if (f.origin.trim().length < 2) e.origin = 'Enter an origin';
    if (f.reputation < 0 || f.reputation > 100) e.reputation = '0 – 100';
    if (f.portraitUrl && !/^(https?:\/\/|\/uploads\/)/.test(f.portraitUrl)) e.portraitUrl = 'Must be an http(s) URL';
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function save() {
    if (!validate()) return;
    setBusy(true);
    try {
      const body = { ...f, reputation: Number(f.reputation), portraitUrl: pendingImage ? null : f.portraitUrl || null };
      let saved = hunter ? await api.put<HunterProfile>(`/hunters/${hunter.id}`, body) : await api.post<HunterProfile>('/hunters', body);
      if (pendingImage) {
        const { portraitUrl } = await api.post<{ portraitUrl: string }>(`/hunters/${saved.id}/portrait`, { dataUrl: pendingImage });
        saved = { ...saved, portraitUrl };
      }
      toast('success', hunter ? `${saved.fullName}'s record was updated` : `${saved.fullName} registered as ${saved.code}`);
      onSaved(saved);
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Save failed');
    } finally { setBusy(false); }
  }

  const preview = { fullName: f.fullName || 'New Hunter', emblemColor: f.emblemColor, nenType: f.nenType, portraitUrl: pendingImage ?? (f.portraitUrl || null) };

  return (
    <Modal open={open} onClose={onClose} width={760} eyebrow={hunter ? `Record ${hunter.code}` : 'New registry entry'} title={hunter ? 'Edit Hunter' : 'Register a Hunter'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>{hunter ? 'Save changes' : 'Register Hunter'}</Button></>}>
      <div className="grid gap-6 md:grid-cols-[180px_1fr]">
        <div className="flex flex-col items-center gap-3">
          <Portrait subject={preview} size={148} />
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-[12.5px] hover:border-line-strong">
            <ImageUp size={14} /> Upload portrait
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async (e) => {
              const file = e.target.files?.[0]; e.target.value = '';
              if (file) try { setPendingImage(await readImage(file)); } catch (err) { toast('error', (err as Error).message); }
            }} />
          </label>
          {(pendingImage || f.portraitUrl) && <button className="inline-flex items-center gap-1 text-[12px] text-muted hover:text-scarlet cursor-pointer" onClick={() => { setPendingImage(null); set('portraitUrl', ''); }}><Trash2 size={12} /> Use registry crest</button>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Full name" error={errors.fullName} className="col-span-2"><input className="input" value={f.fullName} onChange={(e) => set('fullName', e.target.value)} aria-invalid={!!errors.fullName} /></Field>
          <Field label="Email" error={errors.email}><input className="input" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} aria-invalid={!!errors.email} /></Field>
          <Field label="Origin" error={errors.origin}><input className="input" value={f.origin} onChange={(e) => set('origin', e.target.value)} aria-invalid={!!errors.origin} /></Field>
          <Field label="Specialty"><Select value={f.specialty} onChange={(v) => set('specialty', v)} options={SPECIALTIES} /></Field>
          <Field label="Nen affinity"><Select value={f.nenType} onChange={(v) => { set('nenType', v); }} options={NEN_TYPES} /></Field>
          <Field label="Date of birth" hint="Optional"><input className="input" type="date" value={f.dateOfBirth} onChange={(e) => set('dateOfBirth', e.target.value)} /></Field>
          <Field label="Account status"><Select value={f.status} onChange={(v) => set('status', v)} options={HUNTER_STATUS.map((s) => ({ value: s, label: STATUS_META[s].label }))} /></Field>
          <Field label="Reputation (0–100)" error={errors.reputation}><input className="input" type="number" min={0} max={100} value={f.reputation} onChange={(e) => set('reputation', Number(e.target.value))} /></Field>
          <Field label="Emblem colour" hint="Accent used on crest and cards">
            <div className="flex items-center gap-2">
              <input type="color" value={f.emblemColor} onChange={(e) => set('emblemColor', e.target.value)} className="h-[38px] w-12 cursor-pointer rounded-lg border border-line bg-bg-2" />
              <input className="input font-mono" value={f.emblemColor} onChange={(e) => set('emblemColor', e.target.value)} />
              <button type="button" title="Use Nen affinity colour" className="h-[38px] shrink-0 rounded-lg border border-line px-2 text-[11px] text-muted hover:text-ink cursor-pointer" onClick={() => set('emblemColor', NEN_COLOR[f.nenType])}>Nen</button>
            </div>
          </Field>
          <Field label="Portrait URL" hint="Optional external image link" error={errors.portraitUrl} className="col-span-2"><input className="input" value={pendingImage ? '(uploaded file pending)' : f.portraitUrl} disabled={!!pendingImage} onChange={(e) => set('portraitUrl', e.target.value)} placeholder="https://…" /></Field>
          <Field label="Description" className="col-span-2"><textarea className="input" rows={3} value={f.description} onChange={(e) => set('description', e.target.value)} maxLength={1200} /></Field>
        </div>
      </div>
    </Modal>
  );
}
