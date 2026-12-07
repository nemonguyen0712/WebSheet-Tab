import Link from "next/link";
import { formatPhone } from "@/lib/account";
import { monthRangeVN, monthsSince } from "@/lib/money";
import { formatDateTime, formatVnd } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/server";
import { MonthPicker } from "./MonthPicker";

/** Tiền pack tiếng: one month's pack sales (orders confirmed paid, sent or not), apart from plans and donations. */
export async function PackMoneySection({ month }: { month?: string }) {
  const range = monthRangeVN(month);
  const admin = createAdminClient();
  const [orders, first] = await Promise.all([
    admin
      .from("pack_orders")
      .select("id, phone, amount, status, pack_name, sent_pack_name, paid_at")
      .in("status", ["paid", "sent"])
      .gte("paid_at", range.start)
      .lt("paid_at", range.end)
      .order("paid_at", { ascending: false }),
    admin.from("pack_orders").select("paid_at").in("status", ["paid", "sent"]).order("paid_at").limit(1).maybeSingle(),
  ]);
  const rows = orders.data ?? [];
  const months = monthsSince((first.data?.paid_at as string | undefined) ?? null);
  if (!months.includes(range.key)) months.push(range.key);

  const total = rows.reduce((s, o) => s + (o.amount as number), 0);
  const byPack = new Map<string, { count: number; amount: number }>();
  for (const o of rows) {
    const name = (o.sent_pack_name as string | null) ?? (o.pack_name as string);
    const cur = byPack.get(name) ?? { count: 0, amount: 0 };
    byPack.set(name, { count: cur.count + 1, amount: cur.amount + (o.amount as number) });
  }
  const notSent = rows.filter((o) => o.status === "paid").length;

  return (
    <section id="tien-pack" className="scroll-mt-20 rounded-2xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Tiền pack tiếng · tháng {range.label}</h2>
        <div className="flex items-center gap-2">
          <MonthPicker months={months} value={range.key} param="thangpack" hash="tien-pack" />
          {!range.isCurrent && (
            <Link href="/admin#tien-pack" scroll={false} className="h-9 rounded-lg border border-border px-3 text-sm leading-9 hover:border-accent">
              Tháng này
            </Link>
          )}
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-[#e3ecf7] p-3 text-[#2a4f80]">
          <p className="text-xs opacity-80">Tiền pack · {rows.length} đơn</p>
          <p className="mt-0.5 text-xl font-bold tracking-tight">{formatVnd(total)}</p>
        </div>
        <div className="rounded-xl bg-surface-2 p-3 sm:col-span-2">
          <p className="text-xs text-muted">Theo pack{notSent ? ` · ${notSent} đơn đã nhận tiền chưa gửi` : ""}</p>
          {byPack.size ? (
            <ul className="mt-1 space-y-0.5 text-sm">
              {[...byPack].sort((a, b) => b[1].amount - a[1].amount).map(([name, v]) => (
                <li key={name} className="flex justify-between gap-3">
                  <span className="truncate">{name}</span>
                  <span className="shrink-0 tabular-nums">
                    {v.count} đơn · <b>{formatVnd(v.amount)}</b>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted">—</p>
          )}
        </div>
      </div>

      {rows.length > 0 ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-2 font-normal">Nhận tiền lúc</th>
                <th className="py-2 font-normal">Đơn</th>
                <th className="py-2 font-normal">Khách</th>
                <th className="py-2 font-normal">Pack</th>
                <th className="py-2 text-right font-normal">Số tiền</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((o) => (
                <tr key={o.id as number}>
                  <td className="py-2 tabular-nums text-muted">{formatDateTime(o.paid_at as string)}</td>
                  <td className="py-2 font-mono">#{o.id as number}</td>
                  <td className="py-2">{formatPhone(o.phone as string)}</td>
                  <td className="py-2">
                    {(o.sent_pack_name as string | null) ?? (o.pack_name as string)}
                    {o.status === "paid" && <span className="ml-1.5 text-xs text-[#2a4f80]">(chưa gửi)</span>}
                  </td>
                  <td className="py-2 text-right font-medium tabular-nums">{formatVnd(o.amount as number)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">Tháng này chưa bán được pack nào.</p>
      )}
    </section>
  );
}
