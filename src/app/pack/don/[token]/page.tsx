import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExpiryCountdown } from "@/app/thanh-toan/[code]/OrderPoller";
import { PauseNotice } from "@/components/PauseNotice";
import { formatPhone } from "@/lib/account";
import {
  type PackFile,
  canZip,
  formatSize,
  getPackOrderByToken,
  packFiles,
  packOrderExpired,
  packOrderExpiresAt,
  packTransferNote,
} from "@/lib/packs";
import { ORDER_TTL_MINUTES, bankAccount, bankQrUrl } from "@/lib/payments";
import { getPaymentPause } from "@/lib/payment-pause";
import { formatDateTime, formatVnd } from "@/lib/plans";
import { zalo } from "@/lib/site";
import { PackPoller } from "./PackPoller";

export const metadata: Metadata = { title: "Đơn pack tiếng", robots: { index: false } };

export default async function PackOrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const order = await getPackOrderByToken(token);
  if (!order) notFound();
  const expired = packOrderExpired(order);
  const expiresAt = packOrderExpiresAt(order);
  const note = packTransferNote(order);
  const bank = bankAccount();
  const pause = order.status === "pending" && !expired ? await getPaymentPause() : null;
  const files: PackFile[] | null =
    order.status === "sent" && order.sent_pack_id ? await packFiles(order.sent_pack_id).catch(() => null) : null;
  const support = zalo();

  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <div className="rounded-2xl border border-border bg-surface p-6">
        <p className="text-center text-sm text-muted">
          Đơn pack #{order.id} · {formatPhone(order.phone)} · tạo lúc {formatDateTime(order.created_at)}
        </p>
        <h1 className="mt-1 text-center text-xl font-bold">
          {order.sent_pack_name ?? order.pack_name} · {formatVnd(order.amount)}
        </h1>
        <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-center text-xs text-muted">
          Lưu lại link trang này (bookmark): đây là nơi bạn tải pack sau khi được gửi.
        </p>

        {order.status === "pending" && !expired && (
          <div className="text-center">
            {pause && (
              <PauseNotice
                message={`${pause.message} Nếu bạn đã chuyển khoản rồi thì đừng lo: nhắn Zalo cho mình để được gửi pack.`}
                className="mt-4 text-left"
              />
            )}
            <PackPoller until={expiresAt} />
            <ExpiryCountdown expiresAt={expiresAt} />
            <p className="mt-4 text-sm text-muted">Quét mã bằng app ngân hàng bất kỳ (đã có sẵn số tiền và nội dung):</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- VietQR card image */}
            <img
              src={bankQrUrl(order.amount, note)}
              alt={`Mã VietQR chuyển ${formatVnd(order.amount)}, nội dung ${note}`}
              className="mx-auto mt-3 w-full max-w-[300px] rounded-lg border border-border bg-white p-2"
            />
            <dl className="mt-4 space-y-1 text-left text-sm">
              <Row label="Ngân hàng" value={bank.bank} />
              <Row label="Số tài khoản" value={bank.number} />
              {bank.name && <Row label="Chủ tài khoản" value={bank.name} />}
              <Row label="Số tiền" value={formatVnd(order.amount)} />
              <Row label="Nội dung" value={note} highlight />
            </dl>
            <p className="mt-3 text-sm text-muted">
              Giữ nguyên nội dung chuyển khoản (mã đơn và số điện thoại của bạn) để mình đối chiếu. Chuyển xong nhắn Zalo cho mình,
              pack sẽ được gửi sau khi mình kiểm tra tiền về.
            </p>
            <a
              href={support.url}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex h-11 items-center rounded-xl bg-[#0068ff] px-5 font-medium text-white hover:opacity-90"
            >
              Nhắn Zalo báo đã chuyển khoản
            </a>
            <p className="mt-5 flex items-center justify-center gap-2 text-sm text-muted">
              <span className="size-2 animate-pulse rounded-full bg-accent" />
              Đang chờ xác nhận… trang sẽ tự cập nhật.
            </p>
          </div>
        )}

        {expired && (
          <div className="mt-6 text-center">
            <p className="font-semibold">Mã QR đã hết hạn</p>
            <p className="mt-1 text-sm text-muted">
              Mã QR chỉ dùng được trong {ORDER_TTL_MINUTES} phút. Nếu bạn đã chuyển khoản trước khi hết hạn, nhắn Zalo cho mình (kèm mã
              đơn #{order.id}) để được gửi pack.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link href={`/pack/${order.pack_id}`} className="inline-flex h-11 items-center rounded-xl bg-accent px-5 font-medium text-accent-fg">
                Tạo mã mới
              </Link>
              <a href={support.url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center rounded-xl border border-border px-5 hover:border-accent">
                Nhắn Zalo
              </a>
            </div>
          </div>
        )}

        {order.status === "paid" && (
          <div className="mt-6 text-center">
            <PackPoller />
            <p className="text-4xl">✅</p>
            <p className="mt-2 font-semibold">Đã nhận tiền, cảm ơn bạn!</p>
            <p className="mt-1 text-sm text-muted">Mình đang kiểm tra và gửi pack, trang này sẽ tự hiện nút tải khi xong.</p>
          </div>
        )}

        {order.status === "cancelled" && (
          <div className="mt-6 text-center">
            <p className="font-semibold">Đơn đã bị hủy</p>
            <Link href="/pack" className="mt-4 inline-flex h-11 items-center rounded-xl border border-border px-5 hover:border-accent">
              Xem các pack
            </Link>
          </div>
        )}

        {order.status === "sent" && (
          <div className="mt-6">
            <p className="text-center text-4xl">🎸</p>
            <p className="mt-2 text-center font-semibold">Pack đã sẵn sàng, tải về thôi!</p>
            {files === null ? (
              <p className="mt-3 text-center text-sm text-muted">Chưa đọc được danh sách file, bạn tải lại trang sau ít phút hoặc nhắn Zalo cho mình.</p>
            ) : (
              <>
                {canZip(files) && (
                  <a
                    href={`/api/pack/${order.token}/zip`}
                    download
                    className="mx-auto mt-4 flex h-11 w-fit items-center rounded-xl bg-accent px-5 font-medium text-accent-fg hover:opacity-90"
                  >
                    Tải tất cả ({files.length} file, .zip)
                  </a>
                )}
                <ul className="mt-4 divide-y divide-border rounded-xl border border-border text-sm">
                {files.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate">
                        {f.path.length > 0 && <span className="text-muted">{f.path.join(" / ")} / </span>}
                        {f.name}
                      </span>
                      <span className="text-xs text-muted">{formatSize(f.size)}</span>
                    </span>
                    <a
                      href={`/api/pack/${order.token}/${f.id}`}
                      download
                      className="inline-flex h-9 shrink-0 items-center rounded-lg bg-accent px-3 text-sm font-medium text-accent-fg hover:opacity-90"
                    >
                      Tải
                    </a>
                  </li>
                ))}
                </ul>
              </>
            )}
            <p className="mt-3 text-center text-xs text-muted">Pack chỉ dành cho bạn, vui lòng không chia sẻ link này.</p>
          </div>
        )}
      </div>
    </main>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex justify-between gap-4 rounded-lg bg-surface-2 px-3 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className={`font-mono ${highlight ? "font-bold text-accent" : ""}`}>{value}</dd>
    </div>
  );
}
