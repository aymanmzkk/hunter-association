import { useState } from 'react';
import { KeyRound, Moon, Palette, Sun } from 'lucide-react';
import { api } from '../api/client';
import { useAuth, useTheme, useToast } from '../context/AppContext';
import { Button, Field, PageHeader, Panel, Segmented } from '../components/ui';

export default function AccountPage() {
  const toast = useToast();
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  async function change() {
    if (f.next.length < 8) return toast('error', 'New password must have at least 8 characters');
    if (f.next !== f.confirm) return toast('error', 'The new passwords do not match');
    setBusy(true);
    try { await api.post('/auth/password', { current: f.current, next: f.next }); setF({ current: '', next: '', confirm: '' }); toast('success', 'Password changed'); }
    catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader eyebrow="Account" title="Account settings" subtitle={`Signed in as ${user?.email}`} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Change password" icon={KeyRound}>
          <div className="space-y-4">
            <Field label="Current password"><input className="input" type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></Field>
            <Field label="New password" hint="At least 8 characters"><input className="input" type="password" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></Field>
            <Field label="Confirm new password"><input className="input" type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></Field>
            <Button variant="primary" loading={busy} onClick={change} disabled={!f.current || !f.next}>Update password</Button>
          </div>
        </Panel>
        <Panel title="Theme" icon={Palette}>
          <Segmented value={theme} onChange={setTheme} options={[{ value: 'dark', label: 'Dark', icon: Moon }, { value: 'light', label: 'Light', icon: Sun }]} />
          <p className="mt-3 text-[12.5px] text-muted">Stored in this browser.</p>
        </Panel>
      </div>
    </>
  );
}
