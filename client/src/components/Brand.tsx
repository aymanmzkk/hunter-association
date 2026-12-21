import { useId } from 'react';
import { initials, cx } from '../lib/format';
import { NEN_COLOR, NEN_TYPES } from '../lib/domain';
import type { PortraitSubject } from '../types';

/** Logo files (public/brand): black strokes for light surfaces, light strokes for dark surfaces. */
export const LOGO_ON_LIGHT = '/brand/hxh-logo.png';
export const LOGO_ON_DARK = '/brand/hxh-logo-light.png';
const LOGO_RATIO = 371 / 232;

/**
 * Association emblem (the logo image supplied by the project owner).
 * `size` is the rendered height. tone="auto" follows the theme; force a tone on surfaces
 * whose colour never changes (the always-dark license card, the always-white report sheet).
 */
export function Crest({ size = 40, className, tone = 'auto' }: { size?: number; className?: string; tone?: 'auto' | 'onDark' | 'onLight' }) {
  const style = { height: size, width: size * LOGO_RATIO };
  if (tone !== 'auto') return <img src={tone === 'onDark' ? LOGO_ON_DARK : LOGO_ON_LIGHT} alt="" aria-hidden style={style} className={cx('shrink-0 object-contain', className)} />;
  return (
    <span className={cx('inline-block shrink-0', className)} style={style} aria-hidden>
      <img src={LOGO_ON_LIGHT} alt="" className="h-full w-full object-contain dark:hidden" />
      <img src={LOGO_ON_DARK} alt="" className="hidden h-full w-full object-contain dark:block" />
    </span>
  );
}

/** Loads the logo as a data URL for pdfmake (cached after the first call). */
let logoDataUrl: Promise<string> | null = null;
export function loadLogoDataUrl() {
  logoDataUrl ??= fetch(LOGO_ON_LIGHT).then((r) => r.blob()).then((b) => new Promise<string>((res, rej) => {
    const fr = new FileReader(); fr.onload = () => res(fr.result as string); fr.onerror = rej; fr.readAsDataURL(b);
  }));
  return logoDataUrl;
}

export function Wordmark({ name = 'Hunter Association', motto, compact }: { name?: string; motto?: string; compact?: boolean }) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <Crest size={compact ? 34 : 42} />
      <div className="min-w-0 leading-tight">
        <div className="display text-[15px] font-bold tracking-[0.12em] uppercase text-ink truncate">{name}</div>
        {motto && <div className="eyebrow !text-[9.5px] !tracking-[0.25em] truncate mt-0.5">{motto}</div>}
      </div>
    </div>
  );
}

/**
 * Hunter portrait. Uses an uploaded/linked image when one exists; otherwise renders an
 * original registry crest: hexagon in the hunter's colour, their initials, and the six-point
 * aura ring with their Nen affinity lit. No character likeness is drawn.
 */
export function Portrait({ subject, size = 44, className, ring = true }: { subject: PortraitSubject; size?: number; className?: string; ring?: boolean }) {
  const id = useId();
  const color = subject.emblemColor || '#e02e48';
  const style = { width: size, height: size };
  if (subject.portraitUrl) {
    return (
      <div className={cx('relative shrink-0 overflow-hidden rounded-[22%] bg-surface-3', className)} style={{ ...style, boxShadow: ring ? `0 0 0 1.5px ${color}, 0 0 0 3px var(--surface)` : undefined }}>
        <img src={subject.portraitUrl} alt={subject.fullName} className="h-full w-full object-cover object-top" loading="lazy" />
      </div>
    );
  }
  const nenIdx = NEN_TYPES.indexOf((subject.nenType ?? '') as (typeof NEN_TYPES)[number]);
  return (
    <svg viewBox="0 0 100 100" className={cx('shrink-0', className)} style={style} role="img" aria-label={subject.fullName}>
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.95" />
          <stop offset="1" stopColor={color} stopOpacity="0.35" />
        </linearGradient>
        <pattern id={`${id}p`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <path d="M0 0v6" stroke="#fff" strokeOpacity="0.08" strokeWidth="2" />
        </pattern>
      </defs>
      <path d="M50 3 91 26.5v47L50 97 9 73.5v-47Z" fill="var(--surface-3)" />
      <path d="M50 8 86.5 29v42L50 92 13.5 71V29Z" fill={`url(#${id}b)`} />
      <path d="M50 8 86.5 29v42L50 92 13.5 71V29Z" fill={`url(#${id}p)`} />
      {ring && <path d="M50 3 91 26.5v47L50 97 9 73.5v-47Z" fill="none" stroke={color} strokeWidth="2" />}
      {nenIdx >= 0 && size >= 40 && NEN_TYPES.map((n, i) => {
        const a = (-90 + i * 60) * (Math.PI / 180);
        return <circle key={n} cx={50 + Math.cos(a) * 33} cy={50 + Math.sin(a) * 33} r={i === nenIdx ? 3.2 : 1.6} fill={i === nenIdx ? NEN_COLOR[n] : '#fff'} fillOpacity={i === nenIdx ? 1 : 0.35} />;
      })}
      <text x="50" y="51" textAnchor="middle" dominantBaseline="central" fontFamily="Cinzel, serif" fontWeight="700" fontSize={initials(subject.fullName).length > 1 ? 30 : 36} fill="#fff" style={{ letterSpacing: 1 }}>
        {initials(subject.fullName)}
      </text>
    </svg>
  );
}

/** Rank stars: hollow for unearned, gold for earned. */
export function Stars({ count, max = 3, size = 12 }: { count: number; max?: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${count} star${count === 1 ? '' : 's'}`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17.4 5.9 20.9l1.5-6.8L2.2 9.5l6.9-.7z" fill={i < count ? 'var(--gold)' : 'none'} stroke="var(--gold)" strokeOpacity={i < count ? 1 : 0.4} strokeWidth="1.6" /></svg>
      ))}
    </span>
  );
}
