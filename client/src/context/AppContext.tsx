import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { api, setUnauthorizedHandler, tokenStore } from '../api/client';
import type { AppSettings, User } from '../types';

// ───────────── Theme ─────────────
type Theme = 'dark' | 'light';
const ThemeCtx = createContext<{ theme: Theme; setTheme: (t: Theme) => void; toggle: () => void }>(null!);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => (document.documentElement.dataset.theme as Theme) || 'dark');
  const setTheme = useCallback((t: Theme) => {
    document.documentElement.dataset.theme = t;
    localStorage.setItem('ha-theme', t);
    setThemeState(t);
  }, []);
  const value = useMemo(() => ({ theme, setTheme, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') }), [theme, setTheme]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}
export const useTheme = () => useContext(ThemeCtx);

// ───────────── Toasts ─────────────
type Toast = { id: number; kind: 'success' | 'error'; text: string };
const ToastCtx = createContext<(kind: Toast['kind'], text: string) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = ++seq.current;
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 no-print" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="panel animate-rise flex items-start gap-3 px-4 py-3 pr-2 min-w-72 max-w-md" style={{ borderColor: t.kind === 'error' ? 'var(--scarlet)' : 'var(--line-strong)' }}>
            {t.kind === 'success' ? <CheckCircle2 size={18} className="text-green mt-0.5 shrink-0" /> : <AlertTriangle size={18} className="text-scarlet mt-0.5 shrink-0" />}
            <p className="text-sm flex-1">{t.text}</p>
            <button className="text-muted hover:text-ink p-1" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Dismiss"><X size={14} /></button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ───────────── Auth + settings ─────────────
interface AuthState { user: User | null; loading: boolean; settings: AppSettings | null; login: (email: string, password: string) => Promise<void>; logout: () => void; refreshSettings: () => Promise<void>; isAdmin: boolean }
const AuthCtx = createContext<AuthState>(null!);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  const logout = useCallback(() => { tokenStore.clear(); setUser(null); }, []);
  const refreshSettings = useCallback(async () => { setSettings(await api.get<AppSettings>('/settings/public')); }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    refreshSettings().then(() => {
      if (!localStorage.getItem('ha-theme')) { /* first visit: honour the Association default theme */ }
    }).catch(() => {});
    if (!tokenStore.get()) { setLoading(false); return; }
    api.get<User>('/auth/me').then(setUser).catch(() => tokenStore.clear()).finally(() => setLoading(false));
  }, [logout, refreshSettings]);

  useEffect(() => {
    if (settings && !localStorage.getItem('ha-theme')) document.documentElement.dataset.theme = settings.defaultTheme;
  }, [settings]);

  const login = useCallback(async (email: string, password: string) => {
    const r = await api.post<{ token: string; user: User }>('/auth/login', { email, password });
    tokenStore.set(r.token);
    setUser(r.user);
  }, []);

  return <AuthCtx.Provider value={{ user, loading, settings, login, logout, refreshSettings, isAdmin: user?.role === 'ADMIN' }}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);
