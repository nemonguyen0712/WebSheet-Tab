import Link from "next/link";
import { PackCover } from "@/app/pack/PackCover";
import { forSale, listPacks } from "@/lib/packs";
import { formatVnd } from "@/lib/plans";

const SHOWN = 6;

/**
 * The home page's "Pack tiếng fuzz" block: a large card in the style of the Solo / Melody cards, with the packs on
 * sale (their cover pictures from Drive) to click straight into.
 */
export async function PackShowcase() {
  const packs = (await listPacks().catch(() => null))?.packs.filter(forSale) ?? [];
  const cheapest = packs.length ? Math.min(...packs.map((p) => p.price ?? 0)) : null;

  return (
    <section className="relative mt-5 overflow-hidden rounded-lg border border-[#5c4a2a] bg-[#11160f] p-5 shadow-lg sm:p-7">
      <span
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_15%_10%,rgb(98_112_52/0.5),transparent_55%),radial-gradient(ellipse_at_90%_100%,rgb(156_107_47/0.35),transparent_60%)]"
      />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.25em] text-[#c9a464]">Mới · Preset cho multi-effect</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-[#e2c58f] sm:text-4xl">Pack tiếng fuzz</h2>
          <p className="mt-2 max-w-xl text-[15px] text-[#cfc3a6]">
            Preset chỉnh sẵn cho từng máy: chọn đúng máy của bạn, chuyển khoản là tải về. Mua lẻ từng pack, không cần tài khoản.
          </p>
        </div>
        <Link
          href="/pack"
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-md bg-[#c9a464] px-6 font-semibold text-[#11160f] transition hover:bg-[#e2c58f]"
        >
          {packs.length ? `Xem ${packs.length} pack` : "Xem các pack"}
          {cheapest ? <span className="font-normal opacity-80">· từ {formatVnd(cheapest)}</span> : null}
          <span aria-hidden>→</span>
        </Link>
      </div>

      {packs.length > 0 ? (
        <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4">
          {packs.slice(0, SHOWN).map((p) => (
            <Link
              key={p.id}
              href={`/pack/${p.id}`}
              className="group overflow-hidden rounded-lg border border-[#5c4a2a] bg-black/30 transition hover:-translate-y-0.5 hover:border-[#c9a464]"
            >
              <div className="overflow-hidden">
                <PackCover pack={p} className="transition duration-300 group-hover:scale-105" />
              </div>
              <div className="flex flex-col gap-0.5 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                <span className="truncate text-sm font-semibold text-[#e9d9b4] sm:text-base">{p.name}</span>
                <span className="shrink-0 text-sm text-[#c9a464]">{formatVnd(p.price ?? 0)}</span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <p className="relative mt-5 text-sm text-[#cfc3a6]">Các pack đang được chuẩn bị, sắp mở bán.</p>
      )}
      {packs.length > SHOWN && (
        <Link href="/pack" className="relative mt-4 inline-block text-sm text-[#e2c58f] underline underline-offset-4">
          Xem tất cả {packs.length} pack →
        </Link>
      )}
    </section>
  );
}
