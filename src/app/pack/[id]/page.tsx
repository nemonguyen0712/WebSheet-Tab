import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PauseNotice } from "@/components/PauseNotice";
import { localPhone } from "@/lib/account";
import { forSale, formatSize, getPack, packFiles, type PackFile } from "@/lib/packs";
import { getPaymentPause } from "@/lib/payment-pause";
import { formatVnd } from "@/lib/plans";
import { getViewer } from "@/lib/viewer";
import { buyPack } from "../actions";
import { PackCover } from "../PackCover";

export const metadata: Metadata = { title: "Mua pack tiếng" };

const ERRORS: Record<string, string> = {
  sdt: "Số điện thoại chưa đúng: nhập số di động Việt Nam, ví dụ 0901 234 567.",
  luu: "Chưa tạo được đơn, bạn thử lại sau ít phút hoặc nhắn Zalo cho mình nhé.",
};

export default async function PackPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ loi?: string }>;
}) {
  const { id } = await params;
  const { loi } = await searchParams;
  const pack = await getPack(id);
  if (!pack || !forSale(pack)) notFound();
  const [files, pause, viewer] = await Promise.all([packFiles(pack.id).catch(() => [] as PackFile[]), getPaymentPause(), getViewer()]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/pack" className="inline-block rounded-md bg-surface/95 px-2.5 py-1 text-sm text-muted hover:text-fg">
        ← Tất cả pack
      </Link>
      <div className="mt-3 grid gap-6 md:grid-cols-[1fr_20rem]">
        <section className="h-fit rounded-2xl bg-surface/95 p-5 backdrop-blur-sm">
          <PackCover pack={pack} className="mb-4 rounded-xl" />
          <h1 className="text-2xl font-bold tracking-tight text-deep">{pack.name}</h1>
          <p className="mt-1 text-xl font-bold">{formatVnd(pack.price ?? 0)}</p>
          {pack.description && <p className="mt-3 whitespace-pre-line text-muted">{pack.description}</p>}
          {files.length > 0 && (
            <div className="mt-5">
              <h2 className="text-sm font-semibold">Trong pack có {files.length} file</h2>
              <ul className="mt-2 max-h-80 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-surface text-sm">
                {files.map((f) => (
                  <li key={f.id} className="flex justify-between gap-3 px-3 py-2">
                    <span className="min-w-0 truncate">
                      {f.path.length > 0 && <span className="text-muted">{f.path.join(" / ")} / </span>}
                      {f.name}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted">{formatSize(f.size)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="h-fit rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-semibold">Mua pack này</h2>
          {pause ? (
            <PauseNotice message={pause.message} className="mt-3" />
          ) : (
            <form action={buyPack} className="mt-3 space-y-3">
              <input type="hidden" name="pack" value={pack.id} />
              <label className="block text-sm">
                <span className="text-muted">Số điện thoại của bạn</span>
                <input
                  name="phone"
                  required
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="0901 234 567"
                  defaultValue={viewer ? localPhone(viewer.phone) : ""}
                  className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3"
                />
              </label>
              {loi && ERRORS[loi] && <p className="rounded-lg bg-[#fbe7e4] px-3 py-2 text-sm text-[#8a2d22]">{ERRORS[loi]}</p>}
              <button className="h-11 w-full rounded-xl bg-accent font-medium text-accent-fg hover:opacity-90">Tạo mã thanh toán</button>
              <p className="text-xs text-muted">
                Số điện thoại nằm trong nội dung chuyển khoản để mình đối chiếu, và để liên hệ khi cần. Không cần đăng nhập.
              </p>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
