export const fmtInt = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('en-US'));
export const fmtJenny = (n: number) => `${n.toLocaleString('en-US')} J`;
export const fmtJennyShort = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(1)}B J` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M J` : n >= 1e3 ? `${(n / 1e3).toFixed(0)}K J` : `${n} J`;
export const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
export const fmtDateTime = (d: string) => new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
export const toInputDate = (d: string | null | undefined) => (d ? d.slice(0, 10) : '');
export const pct = (v: number | null | undefined, digits = 1) => (v == null ? '—' : `${(v * 100).toFixed(digits)}%`);

export function timeAgo(d: string) {
  const s = (Date.now() - +new Date(d)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return fmtDate(d);
}
export function daysUntil(d: string) { return Math.ceil((+new Date(d) - Date.now()) / 864e5); }
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
