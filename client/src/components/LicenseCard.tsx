import { useId } from 'react';
import { Crest, Portrait } from './Brand';
import { fmtDate } from '../lib/format';
import { STATUS_META } from '../lib/domain';
import type { PortraitSubject } from '../types';

export interface LicenseCardData {
  number: string; issuedAt: string; expiresAt: string; status: string;
  hunter: PortraitSubject & { code: string; specialty: string; nenType?: string };
}

/**
 * Digital Hunter License — an original credential design for this system:
 * dark lacquer card, gold guilloche security pattern, holographic sweep, registry
 * strip with a machine-readable line. Readability first; ornament stays in the background.
 */
export function LicenseCard({ data, width = 420 }: { data: LicenseCardData; width?: number }) {
  const id = useId();
  const st = STATUS_META[data.status] ?? STATUS_META.ACTIVE;
  const voided = data.status !== 'ACTIVE';
  const scale = width / 420;
  const mrz = `HA<${data.hunter.code.replace('-', '')}<${data.number.replace(/-/g, '')}<<${data.hunter.fullName.toUpperCase().replace(/[^A-Z]+/g, '<')}`.padEnd(44, '<').slice(0, 44);

  return (
    <div className="relative select-none" style={{ width, height: width * 0.63 }}>
      <div className="absolute inset-0 origin-top-left" style={{ width: 420, height: 265, transform: `scale(${scale})` }}>
        <div className="group relative h-full w-full overflow-hidden rounded-[18px] text-[#f2efec]"
          style={{ background: 'linear-gradient(135deg, #0c0c0e 0%, #1c0f13 45%, #0b0b0d 100%)', boxShadow: '0 0 0 1px rgba(224,46,72,.5), 0 0 0 4px #0b0d0f, 0 24px 48px -18px rgba(0,0,0,.75)' }}>
          {/* Guilloche security pattern */}
          <svg className="absolute inset-0 h-full w-full opacity-[0.22]" viewBox="0 0 420 265" aria-hidden>
            <defs>
              <pattern id={`${id}gl`} width="28" height="28" patternUnits="userSpaceOnUse">
                <circle cx="14" cy="14" r="13" fill="none" stroke="#e02e48" strokeWidth=".5" />
                <circle cx="0" cy="0" r="13" fill="none" stroke="#e02e48" strokeWidth=".5" />
                <circle cx="28" cy="28" r="13" fill="none" stroke="#e02e48" strokeWidth=".5" />
              </pattern>
            </defs>
            <rect width="420" height="265" fill={`url(#${id}gl)`} />
            {Array.from({ length: 9 }, (_, i) => <circle key={i} cx="345" cy="70" r={30 + i * 14} fill="none" stroke="#e02e48" strokeWidth=".6" />)}
          </svg>
          {/* Holographic sweep */}
          <div className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 opacity-0 transition-opacity group-hover:opacity-100"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(124,188,227,.18), rgba(207,92,181,.16), rgba(224,46,72,.2), transparent)', animation: 'shimmer 2.2s ease-in-out infinite' }} />

          {/* Header band */}
          <div className="absolute left-0 right-0 top-0 flex items-center justify-between px-5 pt-4">
            <div className="flex items-center gap-2.5">
              <Crest size={24} tone="onDark" />
              <div className="leading-none">
                <div className="font-display text-[13px] font-bold tracking-[0.2em]">HUNTER ASSOCIATION</div>
                <div className="font-mono text-[8px] tracking-[0.32em] text-[#e02e48] mt-1">OFFICIAL LICENSE · REGISTRY 287</div>
              </div>
            </div>
            <span className="rounded px-2 py-0.5 font-mono text-[9px] font-semibold tracking-[0.2em]" style={{ color: st.color, boxShadow: `inset 0 0 0 1px ${st.color}`, background: 'rgba(0,0,0,.35)' }}>{st.label.toUpperCase()}</span>
          </div>

          {/* Body */}
          <div className="absolute left-5 top-[62px] flex gap-4">
            <div className="rounded-xl p-[3px]" style={{ background: 'linear-gradient(160deg, #e02e48, #7a1222)' }}>
              <div className="rounded-[9px] bg-[#0e1113] p-1"><Portrait subject={data.hunter} size={96} ring={false} /></div>
            </div>
            <div className="pt-0.5 min-w-0 w-[230px]">
              <Label>Name</Label>
              <div className="font-display text-[19px] font-bold leading-tight truncate">{data.hunter.fullName}</div>
              <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2">
                <div><Label>License No.</Label><Value mono>{data.number}</Value></div>
                <div><Label>Hunter ID</Label><Value mono>{data.hunter.code}</Value></div>
                <div><Label>Specialty</Label><Value>{data.hunter.specialty}</Value></div>
                <div><Label>Issued</Label><Value>{fmtDate(data.issuedAt)}</Value></div>
              </div>
            </div>
          </div>

          {/* Registry strip */}
          <div className="absolute bottom-0 left-0 right-0 px-5 pb-3 pt-2" style={{ background: 'linear-gradient(180deg, transparent, rgba(0,0,0,.45))' }}>
            <div className="flex items-center justify-between font-mono text-[8.5px] tracking-[0.18em] text-[#b8b2ad] mb-1">
              <span>VALID THRU {fmtDate(data.expiresAt).toUpperCase()}</span>
              <span>{data.hunter.nenType ? `AURA · ${data.hunter.nenType.toUpperCase()}` : ''}</span>
            </div>
            <div className="font-mono text-[10.5px] tracking-[0.12em] text-[#ece8e4]/80 overflow-hidden whitespace-nowrap">{mrz}</div>
          </div>

          {/* Void overlay for suspended / expired */}
          {voided && (
            <div className="absolute inset-0 grid place-items-center pointer-events-none">
              <div className="rotate-[-14deg] rounded-md px-5 py-1.5 font-display text-[26px] font-bold tracking-[0.3em]"
                style={{ color: st.color, boxShadow: `inset 0 0 0 3px ${st.color}`, background: 'rgba(10,8,6,.55)', opacity: 0.9 }}>{st.label.toUpperCase()}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const Label = ({ children }: { children: string }) => <div className="font-mono text-[8px] uppercase tracking-[0.26em] text-[#9a948f]">{children}</div>;
const Value = ({ children, mono }: { children: string; mono?: boolean }) => <div className={`${mono ? 'font-mono text-[11.5px]' : 'text-[12px]'} font-semibold truncate`}>{children}</div>;
