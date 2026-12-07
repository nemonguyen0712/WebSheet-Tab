import { getPackOrderByToken, packFiles } from "@/lib/packs";
import { driveDownload } from "@/lib/source";

/**
 * Downloads one file of a sent pack order. The order's token is the key; the file must be inside the pack that
 * was sent. Streamed straight from Drive, so big audio files never sit in the Worker's memory.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string; file: string }> }) {
  const { token, file } = await params;
  const order = await getPackOrderByToken(token);
  if (!order || order.status !== "sent" || !order.sent_pack_id) return new Response("Đơn chưa được gửi pack", { status: 403 });
  const entry = (await packFiles(order.sent_pack_id)).find((f) => f.id === file);
  if (!entry) return new Response("Không tìm thấy file", { status: 404 });

  const res = await driveDownload(entry.id);
  if (!res.ok || !res.body) return new Response("Không tải được file, thử lại sau ít phút", { status: 502 });
  const headers = new Headers({
    "content-type": entry.mimeType || "application/octet-stream",
    "content-disposition": `attachment; filename="${entry.name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(entry.name)}`,
    "cache-control": "private, no-store",
  });
  const length = res.headers.get("content-length");
  if (length) headers.set("content-length", length);
  return new Response(res.body, { headers });
}
