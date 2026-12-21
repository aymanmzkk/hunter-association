import { DIFFICULTY_META } from '../lib/domain';
import { cx } from '../lib/format';

const slug = (category: string) => category.toLowerCase().replace(/\s+/g, '-');

/** Category photo (public/missions, CC0 — see CREDITS.md) with the difficulty letter in the corner. */
export function MissionArt({ category, difficulty, className }: { category: string; difficulty: string; className?: string }) {
  const color = DIFFICULTY_META[difficulty]?.color ?? 'var(--muted)';
  return (
    <span className={cx('relative block h-[46px] w-[62px] shrink-0 overflow-hidden rounded-lg ring-1 ring-line', className)} title={`${category} · Class ${difficulty}`}>
      <img src={`/missions/${slug(category)}.jpg`} alt="" className="h-full w-full object-cover" loading="lazy" />
      <span className="absolute bottom-0.5 right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-[5px] bg-black/75 px-1 font-display text-[11px] font-bold leading-none" style={{ color, boxShadow: `inset 0 0 0 1px ${color}` }}>
        {difficulty}
      </span>
    </span>
  );
}
