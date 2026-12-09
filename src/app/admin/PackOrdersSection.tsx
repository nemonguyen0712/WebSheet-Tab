import { ConfirmButton } from "@/components/ConfirmButton";
import { formatPhone } from "@/lib/account";
import {
  type PackOrder,
  forSale,
  formatSize,
  getPacksRoot,
  listPacks,
  packFiles,
  packOrderExpired,
  packTransferNote,
  purgeStalePackOrders,
} from "@/lib/packs";
import { siteUrl } from "@/lib/origin";
import { ORDER_TTL_MINUTES } from "@/lib/payments";
import { formatDateTime, formatVnd } from "@/lib/plans";
import { serviceAccountEmail } from "@/lib/source";
import { createAdminClient } from "@/lib/supabase/server";
import { PackCover } from "@/app/pack/PackCover";
import { PackSendForm } from "./PackSendForm";
import {
  cancelPackOrder,
  confirmAndSendPack,
  savePack,
  savePacksRoot,
  sendPack,
  undoPackOrder,
  undoPackPaid,
  undoPackSent,
} from "./pack-actions";

const MESSAGES: Record<string, string> = {
  thumuc: "Đã lưu thư mục pack.",
  sai: "Link thư mục Drive không đúng.",
  khongdoc: "Không đọc được thư mục: chia sẻ nó (Người xem) cho email tài khoản dịch vụ bên dưới rồi thử lại.",
  luu: "Đã lưu pack.",
  gia: "Giá không đúng: nhập như 50000, 50.000 hoặc 50k.",
  chuagia: "Đặt giá trước khi mở bán pack.",
  guinhan: "Đã ghi nhận tiền và gửi pack: khách tải được ngay trên trang đơn của họ.",
  hoantac: "Đã hoàn tác: đơn trở lại “Chưa nhận tiền”, khách không tải được nữa.",
  dagui: "Đã gửi pack: khách tải được ngay trên trang đơn của họ.",
  thuhoi: "Đã thu hồi pack: khách không tải được nữa, đơn trở lại “Đã nhận tiền”.",
  huy: "Đã hủy đơn.",
  khongthaypack: "Không thấy pack đó trên Drive nữa.",
  loi: "Chưa lưu được. Đã chạy supabase/migrations/008_sound_packs.sql trong Supabase chưa?",
};

/**
 * Đơn pack tiếng: pack orders (no account, the buyer's phone in the transfer note), confirmed by hand after checking
 * the bank app, then checked and sent; plus the packs themselves (Drive folder, price, on sale).
 */
export async function PackOrdersSection({ message }: { message?: string }) {
  await purgeStalePackOrders();
  const [root, { packs, error: driveError, tableMissing }, orders] = await Promise.all([
    getPacksRoot(),
    listPacks(true),
    createAdminClient().from("pack_orders").select("*").order("created_at", { ascending: false }).limit(40),
  ]);
  const rows = (orders.data ?? []) as PackOrder[];
  const missing = tableMissing || Boolean(orders.error);

  // Only when an order waits for its money or its pack: each pack's files, to check before sending.
  const paid = rows.filter((o) => o.status === "paid");
  const options = rows.some((o) => o.status === "pending" || o.status === "paid")
    ? await Promise.all(
        packs.map(async (p) => ({
          id: p.id,
          name: p.name,
          files: (await packFiles(p.id).catch(() => [])).map((f) => ({
            id: f.id,
            label: [...f.path, f.name].join(" / "),
            size: formatSize(f.size),
          })),
        })),
      )
    : [];
  const waiting = rows.filter((o) => o.status === "pending" && !packOrderExpired(o)).length;
  const saEmail = serviceAccountEmail();
  const origin = await siteUrl();

  return (
    <section id="pack" className="scroll-mt-20 rounded-2xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Đơn pack tiếng</h2>
        <span className="text-sm text-muted">
          {paid.length > 0 && <span className="mr-2 font-semibold text-[#2a4f80]">{paid.length} đơn chờ gửi pack</span>}
          {waiting} đơn đang chờ chuyển khoản
        </span>
      </div>
      <p className="mt-1 text-sm text-muted">
        Khách không cần tài khoản: nội dung chuyển khoản là <b>PACK + mã đơn + số điện thoại</b> (vd. PACK12 0901234567). Thấy khoản
        đúng số tiền, đúng nội dung trong app ngân hàng thì bấm “Đã nhận tiền · Gửi pack”: tiền được ghi nhận và khách tải pack ngay trên
        trang đơn (trang tự cập nhật). Pack khách đặt được chọn sẵn; bấm “Xem file” để kiểm tra trước nếu cần. Muốn gửi link qua Zalo thì copy link đơn. QR hết hạn sau{" "}
        {ORDER_TTL_MINUTES} phút nhưng đơn vẫn xác nhận được trong 24 giờ.
      </p>

      {message && MESSAGES[message] && <p className="mt-3 rounded-lg bg-accent-soft px-3 py-2 text-sm">{MESSAGES[message]}</p>}
      {missing && (
        <p className="mt-3 rounded-lg bg-[#fbe7e4] px-3 py-2 text-sm text-[#8a2d22]">
          Chưa tạo bảng pack: mở Supabase → SQL Editor, chạy file <code>supabase/migrations/008_sound_packs.sql</code>.
        </p>
      )}

      <details className="mt-3 rounded-xl border border-border p-3 text-sm" open={!packs.some(forSale)}>
        <summary className="cursor-pointer font-medium">Cài đặt pack & giá ({packs.filter(forSale).length} pack đang bán)</summary>
        <form action={savePacksRoot} className="mt-2 flex flex-wrap gap-2">
          <input
            name="folder"
            required
            defaultValue={root.id ? `https://drive.google.com/drive/folders/${root.id}` : ""}
            placeholder="Link thư mục Drive chứa các pack (mỗi pack 1 thư mục con)"
            className={`${input} flex-1`}
          />
          <button className="h-9 rounded-lg bg-accent px-4 text-sm font-medium text-accent-fg hover:bg-deep">Lưu thư mục</button>
        </form>
        {saEmail && (
          <p className="mt-1 text-xs text-muted">
            Chia sẻ thư mục (Người xem) cho <code className="select-all">{saEmail}</code>. Ảnh bìa: bỏ 1 ảnh (jpg/png/webp) vào
            thư mục của pack (nhiều ảnh thì đặt tên ảnh có chữ “cover” hoặc “bia”); ảnh này không nằm trong file khách tải.
          </p>
        )}
        {driveError && <p className="mt-2 rounded-lg bg-[#fbe7e4] px-3 py-2 text-[#8a2d22]">{driveError}</p>}
        {root.id && !driveError && !packs.length && <p className="mt-2 text-muted">Thư mục chưa có thư mục con nào (mỗi pack là 1 thư mục con).</p>}

        {packs.length > 0 && (
          <div className="mt-3 space-y-2">
            {packs.map((p) => (
              <form key={p.id} action={savePack} className="grid items-center gap-2 rounded-lg bg-surface-2 p-2 sm:grid-cols-[4rem_11rem_7rem_1fr_auto_auto]">
                <input type="hidden" name="folder_id" value={p.id} />
                <PackCover pack={p} className="hidden w-16 rounded-md sm:flex [&>span]:hidden" />
                <a
                  href={`https://drive.google.com/drive/folders/${p.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate font-medium hover:text-accent"
                  title="Mở thư mục trên Drive"
                >
                  {p.name}
                </a>
                <input name="price" defaultValue={p.price ?? ""} placeholder="Giá (50k)" inputMode="numeric" autoComplete="off" className={input} />
                <input name="description" defaultValue={p.description} placeholder="Mô tả ngắn (không bắt buộc)" maxLength={500} className={input} />
                <label className="flex items-center gap-1.5 whitespace-nowrap">
                  <input type="checkbox" name="active" defaultChecked={p.active} className="size-4 accent-[var(--color-accent)]" />
                  Đang bán
                </label>
                <button className="h-9 rounded-lg border border-border px-3 hover:border-accent">Lưu</button>
              </form>
            ))}
          </div>
        )}
      </details>

      {rows.length > 0 ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-2 font-normal">Đơn</th>
                <th className="py-2 font-normal">Khách · nội dung CK</th>
                <th className="py-2 font-normal">Pack</th>
                <th className="py-2 font-normal">Số tiền</th>
                <th className="py-2 font-normal">Thời gian</th>
                <th className="w-72 py-2 text-right font-normal">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((o) => {
                const note = packTransferNote(o);
                return (
                  <tr key={o.id} className="align-top">
                    <td className="py-2 font-mono">#{o.id}</td>
                    <td className="py-2">
                      <div className="font-medium">{formatPhone(o.phone)}</div>
                      <div className="font-mono text-xs">{note}</div>
                    </td>
                    <td className="py-2">
                      {o.sent_pack_name ?? o.pack_name}
                      {o.sent_pack_name && o.sent_pack_id !== o.pack_id && <div className="text-xs text-muted">Khách đặt: {o.pack_name}</div>}
                    </td>
                    <td className="py-2">{formatVnd(o.amount)}</td>
                    <td className="py-2 tabular-nums">
                      <div>Tạo {formatDateTime(o.created_at)}</div>
                      {o.paid_at && <div className="text-xs text-muted">Nhận {formatDateTime(o.paid_at)}</div>}
                      {o.sent_at && <div className="text-xs text-muted">Gửi {formatDateTime(o.sent_at)}</div>}
                    </td>
                    <td className="py-2 text-right">
                      {o.status === "pending" ? (
                        <div className="inline-flex w-72 flex-col items-end gap-1.5">
                          <span className="rounded-md bg-[#fde3c8] px-1.5 py-0.5 text-xs font-bold uppercase text-[#9a4a0b]">
                            Chưa nhận tiền{packOrderExpired(o) ? " · hết hạn QR" : ""}
                          </span>
                          <PackSendForm
                            action={confirmAndSendPack}
                            orderId={o.id}
                            orderedId={o.pack_id}
                            orderedName={o.pack_name}
                            phone={formatPhone(o.phone)}
                            packs={options}
                            buttonLabel="Đã nhận tiền · Gửi pack"
                            confirmLead={
                              `Mở app ngân hàng kiểm tra trước: đã có khoản ${formatVnd(o.amount)}, nội dung “${note}”, ` +
                              `chuyển sau ${formatDateTime(o.created_at)} chưa?`
                            }
                          />
                          <form action={cancelPackOrder}>
                            <input type="hidden" name="order" value={o.id} />
                            <ConfirmButton message={`Hủy đơn pack #${o.id} của ${formatPhone(o.phone)}?`} className="text-xs text-muted underline underline-offset-2 hover:text-[#b33a28]">
                              Hủy đơn
                            </ConfirmButton>
                          </form>
                        </div>
                      ) : o.status === "paid" ? (
                        <div className="inline-flex w-72 flex-col items-end gap-1.5">
                          <span className="rounded-md bg-[#e3ecf7] px-1.5 py-0.5 text-xs font-bold uppercase text-[#2a4f80]">Đã nhận tiền · chưa gửi</span>
                          <details className="w-full" open>
                            <summary className="cursor-pointer text-xs font-medium text-accent">Kiểm tra & gửi pack</summary>
                            <PackSendForm
                              action={sendPack}
                              orderId={o.id}
                              orderedId={o.pack_id}
                              orderedName={o.pack_name}
                              phone={formatPhone(o.phone)}
                              packs={options}
                            />
                          </details>
                          <form action={undoPackPaid}>
                            <input type="hidden" name="order" value={o.id} />
                            <ConfirmButton
                              message={`Hoàn tác đơn pack #${o.id}? Đơn trở lại “Chưa nhận tiền” (chỉ làm khi lỡ xác nhận nhầm).`}
                              className="text-xs text-muted underline underline-offset-2 hover:text-[#b33a28]"
                            >
                              Hoàn tác
                            </ConfirmButton>
                          </form>
                        </div>
                      ) : o.status === "sent" ? (
                        <div className="inline-flex w-72 flex-col items-end gap-1.5">
                          <span className="rounded-md bg-[#dfede3] px-1.5 py-0.5 text-xs font-medium text-[#245c3b]">Đã gửi pack</span>
                          <input
                            readOnly
                            value={`${origin}/pack/don/${o.token}`}
                            title="Link đơn của khách, copy để gửi qua Zalo"
                            className="h-8 w-full rounded-md border border-border bg-bg px-2 font-mono text-xs select-all"
                          />
                          <a href={`/pack/don/${o.token}`} target="_blank" rel="noreferrer" className="text-xs text-accent underline underline-offset-2">
                            Mở trang đơn của khách
                          </a>
                          <div className="flex gap-3">
                            <form action={undoPackSent}>
                              <input type="hidden" name="order" value={o.id} />
                              <ConfirmButton
                                message={`Gửi nhầm pack cho đơn #${o.id}? Khách sẽ không tải được pack này nữa; tiền vẫn ghi nhận, đơn chờ bạn gửi lại đúng pack.`}
                                className="text-xs text-muted underline underline-offset-2 hover:text-[#b33a28]"
                              >
                                Gửi lại pack khác
                              </ConfirmButton>
                            </form>
                            <form action={undoPackOrder}>
                              <input type="hidden" name="order" value={o.id} />
                              <ConfirmButton
                                message={`Hoàn tác đơn pack #${o.id}? Chỉ làm khi lỡ bấm nhầm, khách chưa chuyển tiền: đơn trở lại “Chưa nhận tiền” và khách không tải được nữa.`}
                                className="text-xs text-muted underline underline-offset-2 hover:text-[#b33a28]"
                              >
                                Hoàn tác
                              </ConfirmButton>
                            </form>
                          </div>
                        </div>
                      ) : (
                        <span className="rounded-md bg-[#ede7d7] px-1.5 py-0.5 text-xs font-medium text-[#5e6b60]">Đã hủy</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        !missing && <p className="mt-3 text-sm text-muted">Chưa có đơn pack nào.</p>
      )}
    </section>
  );
}

const input = "h-9 min-w-0 rounded-lg border border-border bg-bg px-3 text-sm";
