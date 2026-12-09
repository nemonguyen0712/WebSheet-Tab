"use client";

import { useState } from "react";

interface PackOption {
  id: string;
  name: string;
  files: { id: string; label: string; size: string }[];
}

/**
 * Sends a pack: the one the buyer ordered is preselected, its files a click away, so the admin can check it's the
 * right one (or pick another); sending asks once more, naming the pack and the buyer. `confirmLead` (the money
 * check, for an order not yet confirmed) comes first in that question: then one click confirms the money and sends.
 */
export function PackSendForm({
  action,
  orderId,
  orderedId,
  orderedName,
  phone,
  packs,
  buttonLabel = "Gửi pack cho khách",
  confirmLead,
}: {
  action: (formData: FormData) => Promise<void>;
  orderId: number;
  orderedId: string;
  orderedName: string;
  phone: string;
  packs: PackOption[];
  buttonLabel?: string;
  confirmLead?: string;
}) {
  const [packId, setPackId] = useState(packs.some((p) => p.id === orderedId) ? orderedId : (packs[0]?.id ?? ""));
  const pack = packs.find((p) => p.id === packId);
  const other = packId !== orderedId;

  return (
    <form
      action={action}
      className="mt-2 w-full space-y-2 rounded-lg border border-border bg-bg p-3 text-left"
      onSubmit={(e) => {
        const send = `gửi pack “${pack?.name ?? "?"}” cho ${phone} (đơn #${orderId})`;
        const msg =
          (confirmLead
            ? `${confirmLead}\n\nOK = ghi nhận đã nhận tiền và ${send} ngay.`
            : `${send[0].toUpperCase()}${send.slice(1)}?`) +
          (other ? `\n\nCHÚ Ý: khách đặt “${orderedName}”, bạn đang gửi pack khác.` : "") +
          "\n\nKhách tải được pack ngay trên trang đơn của họ.";
        if (!window.confirm(msg)) e.preventDefault();
      }}
    >
      <input type="hidden" name="order" value={orderId} />
      <label className="block text-xs text-muted">
        Pack sẽ gửi
        <select
          name="pack"
          value={packId}
          onChange={(e) => setPackId(e.target.value)}
          className="mt-1 h-9 w-full rounded-lg border border-border bg-surface px-2 text-sm text-fg"
        >
          {packs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.id === orderedId ? " (khách đặt)" : ""}
            </option>
          ))}
        </select>
      </label>
      {other && (
        <p className="rounded-md bg-[#fde3c8] px-2 py-1 text-xs font-medium text-[#9a4a0b]">
          Khác pack khách đặt (“{orderedName}”)
        </p>
      )}
      {pack && (
        <details>
          <summary className="cursor-pointer text-xs text-muted hover:text-fg">Xem {pack.files.length} file trong pack</summary>
          <ul className="mt-1 max-h-40 overflow-y-auto rounded-md border border-border bg-surface text-xs">
            {pack.files.length ? (
              pack.files.map((f) => (
                <li key={f.id} className="flex justify-between gap-2 border-b border-border px-2 py-1 last:border-0">
                  <span className="min-w-0 truncate">{f.label}</span>
                  <span className="shrink-0 text-muted">{f.size}</span>
                </li>
              ))
            ) : (
              <li className="px-2 py-1 text-[#8a2d22]">Thư mục trống: kiểm tra lại trên Drive trước khi gửi.</li>
            )}
          </ul>
        </details>
      )}
      <button
        disabled={!pack || !pack.files.length}
        className="h-10 w-full rounded-lg bg-accent px-3 text-sm font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
      >
        {buttonLabel}
      </button>
    </form>
  );
}
