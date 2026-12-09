import type { Pack } from "@/lib/packs";

/** A pack's cover picture, or a drawn stand-in (a pedal with the pack's name) for packs without one. */
export function PackCover({ pack, className = "" }: { pack: Pick<Pack, "name" | "cover">; className?: string }) {
  if (pack.cover) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- already scaled and cached by /api/pack-cover
      <img src={pack.cover} alt={`Ảnh pack ${pack.name}`} loading="lazy" className={`aspect-[4/3] w-full object-cover ${className}`} />
    );
  }
  return (
    <div
      aria-hidden
      className={`relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 overflow-hidden bg-gradient-to-br from-[#1f3a2c] via-[#26463a] to-[#0f1f17] ${className}`}
    >
      <svg viewBox="0 0 64 80" className="h-[42%] text-[#e9d2a8] drop-shadow-lg" fill="none" stroke="currentColor" strokeWidth="2.5">
        <rect x="6" y="4" width="52" height="72" rx="7" />
        <circle cx="20" cy="18" r="5" />
        <circle cx="44" cy="18" r="5" />
        <circle cx="32" cy="32" r="4" />
        <circle cx="32" cy="58" r="9" />
        <circle cx="32" cy="58" r="3" fill="currentColor" />
      </svg>
      <span className="max-w-[85%] truncate font-display text-lg font-bold tracking-wide text-[#f5f1e6]">{pack.name}</span>
    </div>
  );
}
