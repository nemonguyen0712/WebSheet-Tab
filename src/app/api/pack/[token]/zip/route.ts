import { canZip, getPackOrderByToken, packFiles, zipName } from "@/lib/packs";
import { driveDownload } from "@/lib/source";
import { makeZip } from "@/lib/zip";

/** The whole sent pack as one .zip (small packs only, see canZip), its subfolders kept. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const order = await getPackOrderByToken(token);
  if (!order || order.status !== "sent" || !order.sent_pack_id) return new Response("Đơn chưa được gửi pack", { status: 403 });
  const files = await packFiles(order.sent_pack_id);
  if (!canZip(files)) return new Response("Pack này lớn, bạn tải từng file giúp mình nhé", { status: 413 });

  const entries: { name: string; data: Uint8Array }[] = [];
  // One at a time: Workers limits simultaneous outgoing connections.
  for (const f of files) {
    const res = await driveDownload(f.id);
    if (!res.ok) return new Response("Không tải được pack, thử lại sau ít phút", { status: 502 });
    entries.push({ name: [...f.path, f.name].join("/"), data: new Uint8Array(await res.arrayBuffer()) });
  }
  const zip = makeZip(entries);
  const name = zipName(order.sent_pack_name ?? order.pack_name);
  return new Response(zip, {
    headers: {
      "content-type": "application/zip",
      "content-length": String(zip.length),
      "content-disposition": `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "cache-control": "private, no-store",
    },
  });
}
