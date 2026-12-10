import { type PackOrder, packOrderExpired } from "@/lib/packs";

/** A pack order's status as the buyer sees it. */
export function PackStatus({ order }: { order: Pick<PackOrder, "status" | "created_at"> }) {
  const [label, cls] =
    order.status === "sent"
      ? ["Đã gửi · tải được", "badge-ok"]
      : order.status === "paid"
        ? ["Đã nhận tiền · đang gửi", "badge-info"]
        : order.status === "cancelled"
          ? ["Đã hủy", "badge-muted"]
          : packOrderExpired(order)
            ? ["Hết hạn QR", "badge-muted"]
            : ["Chờ thanh toán", "badge-pending"];
  return <span className={`badge ${cls}`}>{label}</span>;
}
