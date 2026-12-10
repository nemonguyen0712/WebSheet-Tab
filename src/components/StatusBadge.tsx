export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    paid: ["Đã thanh toán", "badge-ok"],
    pending: ["Chờ thanh toán", "badge-pending"],
    cancelled: ["Đã hủy", "badge-muted"],
    expired: ["Hết hạn", "badge-muted"],
  };
  const [label, cls] = map[status] ?? [status, "badge-muted"];
  return <span className={`badge ${cls}`}>{label}</span>;
}
