import { type PackOrder, packOrderExpired } from "@/lib/packs";

/** A pack order's status as the buyer sees it. */
export function PackStatus({ order }: { order: Pick<PackOrder, "status" | "created_at"> }) {
  const [label, cls] =
    order.status === "sent"
      ? ["Đã gửi · tải được", "bg-[#dfede3] text-[#245c3b]"]
      : order.status === "paid"
        ? ["Đã nhận tiền · đang gửi", "bg-[#e3ecf7] text-[#2a4f80]"]
        : order.status === "cancelled"
          ? ["Đã hủy", "bg-[#ede7d7] text-[#5e6b60]"]
          : packOrderExpired(order)
            ? ["Hết hạn QR", "bg-[#ede7d7] text-[#5e6b60]"]
            : ["Chờ thanh toán", "bg-[#f5e9d3] text-[#8a5f1e]"];
  return <span className={`rounded-md px-1.5 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}
