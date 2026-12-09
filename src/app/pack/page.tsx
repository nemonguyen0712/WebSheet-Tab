import type { Metadata } from "next";
import Link from "next/link";
import { PauseNotice } from "@/components/PauseNotice";
import { forSale, listPacks, type PackOrder } from "@/lib/packs";
import { getPaymentPause } from "@/lib/payment-pause";
import { formatDateTime, formatVnd } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";
import { PackCover } from "./PackCover";
import { PackStatus } from "./PackStatus";

export const metadata: Metadata = { title: "Pack tiếng fuzz" };

export default async function PacksPage() {
  const [{ packs }, pause, viewer] = await Promise.all([listPacks(), getPaymentPause(), getViewer()]);
  const onSale = packs.filter(forSale);
  // A signed-in buyer sees their own pack orders here (anyone else keeps the link of their order page).
  const mine = viewer
    ? (((
        await createAdminClient()
          .from("pack_orders")
          .select("token, id, pack_name, sent_pack_name, amount, status, created_at")
          .eq("user_id", viewer.id)
          .neq("status", "cancelled")
          .order("created_at", { ascending: false })
          .limit(20)
      ).data ?? []) as Pick<PackOrder, "token" | "id" | "pack_name" | "sent_pack_name" | "amount" | "status" | "created_at">[])
    : [];

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="rounded-2xl bg-surface/95 px-5 py-4 backdrop-blur-sm">
        <h1 className="text-2xl font-bold tracking-tight text-deep">Pack tiếng fuzz</h1>
        <p className="mt-1 max-w-2xl text-muted">
        Preset và pack tiếng cho từng loại fuzz. Chọn pack, nhập số điện thoại rồi chuyển khoản theo mã QR; không cần tài khoản.
          Sau khi mình kiểm tra tiền về, pack sẽ được gửi và bạn tải ngay trên trang đơn hàng.
        </p>
      </div>
      {pause && <PauseNotice message={pause.message} className="mt-4" />}

      {onSale.length ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {onSale.map((p) => (
            <Link
              key={p.id}
              href={`/pack/${p.id}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition hover:border-accent"
            >
              <PackCover pack={p} className="transition duration-300 group-hover:scale-[1.03]" />
              <div className="flex flex-1 flex-col p-5">
                <h2 className="text-lg font-semibold group-hover:text-accent">{p.name}</h2>
                {p.description && <p className="mt-1 line-clamp-3 text-sm text-muted">{p.description}</p>}
                <div className="mt-auto flex items-center justify-between pt-4">
                  <span className="text-lg font-bold">{formatVnd(p.price ?? 0)}</span>
                  <span className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-accent-fg">Xem & mua</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <p className="mt-6 rounded-2xl border border-border bg-surface p-5 text-muted">Chưa có pack nào đang bán, bạn quay lại sau nhé.</p>
      )}

      {mine.length > 0 && (
        <section className="mt-10">
          <h2 className="w-fit rounded-md bg-surface/95 px-3 py-1.5 font-semibold backdrop-blur-sm">Pack bạn đã đặt</h2>
          <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
            {mine.map((o) => (
              <li key={o.token}>
                <Link href={`/pack/don/${o.token}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-surface-2">
                  <span>
                    <span className="font-medium">{o.sent_pack_name ?? o.pack_name}</span>
                    <span className="ml-2 text-sm text-muted">
                      #{o.id} · {formatDateTime(o.created_at)} · {formatVnd(o.amount)}
                    </span>
                  </span>
                  <PackStatus order={o} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
