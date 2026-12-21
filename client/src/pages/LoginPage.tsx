import { useState, type FormEvent } from 'react';
import { KeyRound, LogIn, Mail, Moon, Sun } from 'lucide-react';
import { useAuth, useTheme } from '../context/AppContext';
import { Crest } from '../components/Brand';
import { Button } from '../components/ui';

const DEMO = [
  { label: 'Administrator', email: 'admin@hunter-association.test', password: 'admin1234' },
  { label: 'Hunter · Gon Freecss', email: 'gon@hunter-association.test', password: 'hunter1234' },
  { label: 'Hunter · Kurapika', email: 'kurapika@hunter-association.test', password: 'hunter1234' },
];

export default function LoginPage() {
  const { login, settings } = useAuth();
  const { theme, toggle } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email || !password) { setError('Enter your registry email and passphrase.'); return; }
    setBusy(true); setError(null);
    try { await login(email, password); } catch (err) { setError(err instanceof Error ? err.message : 'Sign-in failed'); } finally { setBusy(false); }
  }

  return (
    <div className="relative grid min-h-full lg:grid-cols-[1.1fr_1fr]">
      <button onClick={toggle} aria-label="Toggle theme" className="absolute right-5 top-5 z-10 grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 cursor-pointer">{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>

      {/* Emblem side */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden border-r border-line p-12" style={{ background: 'radial-gradient(800px 500px at 30% 40%, color-mix(in oklab, var(--gold) 12%, transparent), transparent 70%), var(--bg-2)' }}>
        <svg className="absolute -right-40 top-1/2 -translate-y-1/2 opacity-[0.09]" width="760" height="760" viewBox="0 0 200 200" aria-hidden>
          {Array.from({ length: 12 }, (_, i) => <path key={i} d="M100 6 181 53v94l-81 47-81-47V53Z" fill="none" stroke="var(--gold)" strokeWidth=".5" transform={`rotate(${i * 5} 100 100) scale(${1 - i * 0.06}) translate(${i * 6} ${i * 6})`} />)}
        </svg>
        <div className="eyebrow">Registry 287 · Secure terminal</div>
        <div className="relative animate-rise">
          <Crest size={96} />
          <h1 className="display mt-8 text-[44px] font-bold leading-[1.05] tracking-[0.06em] uppercase">{settings?.associationName ?? 'Hunter Association'}</h1>
          <p className="mt-3 max-w-md text-ink-2 text-[15px]">{settings?.motto ?? 'Registry & Operations System'} — licensed Hunters, missions, credentials and official reports in one place.</p>
          <div className="mt-10 grid max-w-md grid-cols-3 gap-3">
            {[['Licenses', 'Issued & audited'], ['Missions', 'E to S class'], ['Reports', 'PDF · Print · Excel']].map(([a, b]) => (
              <div key={a} className="rounded-xl border border-line bg-surface/60 px-3 py-3">
                <div className="display text-[13px] font-bold text-gold">{a}</div>
                <div className="text-[11.5px] text-muted mt-0.5">{b}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="text-[11px] text-muted">Access restricted to licensed Hunters and Association staff.</div>
      </div>

      {/* Form side */}
      <div className="flex items-center justify-center p-8">
        <div className="w-full max-w-[400px] animate-rise">
          <div className="lg:hidden mb-8"><Crest size={56} /></div>
          <div className="eyebrow">Identification</div>
          <h2 className="display text-[26px] font-bold mt-1">Sign in to the registry</h2>
          <p className="text-ink-2 mt-1">Use the credentials issued with your license.</p>

          <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
            <label className="block">
              <span className="field-label">Email</span>
              <div className="relative"><Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input className="input !pl-9" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@hunter-association.test" aria-invalid={!!error} />
              </div>
            </label>
            <label className="block">
              <span className="field-label">Passphrase</span>
              <div className="relative"><KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input className="input !pl-9" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" aria-invalid={!!error} />
              </div>
            </label>
            {error && <div role="alert" className="rounded-lg border border-[color-mix(in_oklab,var(--scarlet)_40%,transparent)] bg-[color-mix(in_oklab,var(--scarlet)_8%,transparent)] px-3 py-2 text-[13px] text-scarlet">{error}</div>}
            <Button type="submit" variant="primary" icon={LogIn} loading={busy} className="w-full !h-11">Enter the Association</Button>
          </form>

          <div className="mt-8 rounded-xl border border-dashed border-line p-4">
            <div className="eyebrow mb-2">Demo accounts (sample data)</div>
            <div className="space-y-1">
              {DEMO.map((d) => (
                <button key={d.email} type="button" onClick={() => { setEmail(d.email); setPassword(d.password); setError(null); }}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[12.5px] hover:bg-surface-2 cursor-pointer">
                  <span className="text-ink-2">{d.label}</span><span className="font-mono text-[11px] text-muted">{d.password}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
