import { listPacks, pickCover } from "@/lib/packs";
import { driveDownload, listFolderItems } from "@/lib/source";

const WIDTH = 900;

/** The parts of Cloudflare's Images binding used here (see wrangler.jsonc, "images"). */
interface ImagesBinding {
  input(stream: ReadableStream<Uint8Array>): {
    transform(options: { width: number; fit: "scale-down" }): {
      output(options: { format: "image/webp"; quality: number }): Promise<{ response(): Response }>;
    };
  };
}

async function imagesBinding(): Promise<ImagesBinding | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    return (getCloudflareContext().env as { IMAGES?: ImagesBinding }).IMAGES ?? null;
  } catch {
    return null;
  }
}

/**
 * A pack's cover picture (see pickCover). Phone photos are several MB, so on Cloudflare the Images service scales
 * them to WIDTH px WebP once per picture version, kept in the data centre's cache; browsers keep it a day too
 * (the URL carries the version, so a new picture shows at once).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { packs } = await listPacks();
  if (!packs.some((p) => p.id === id)) return new Response("Không tìm thấy pack", { status: 404 });
  const cover = pickCover(await listFolderItems(id));
  if (!cover) return new Response("Pack chưa có ảnh", { status: 404 });

  const headers = { "cache-control": "public, max-age=86400" };
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const cacheKey = `https://pack-cover.oliu/${cover.id}/${encodeURIComponent(cover.modifiedTime ?? "")}/${WIDTH}`;
  const hit = await cache?.match(cacheKey);
  if (hit) return new Response(hit.body, { headers: { ...headers, "content-type": hit.headers.get("content-type") ?? "image/webp" } });

  const res = await driveDownload(cover.id);
  if (!res.ok || !res.body) return new Response("Không tải được ảnh", { status: 502 });
  const images = await imagesBinding();
  if (!images) return new Response(res.body, { headers: { ...headers, "content-type": cover.mimeType || "image/jpeg" } });
  try {
    const result = await images.input(res.body).transform({ width: WIDTH, fit: "scale-down" }).output({ format: "image/webp", quality: 82 });
    const data = await result.response().arrayBuffer();
    await cache?.put(cacheKey, new Response(data, { headers: { "content-type": "image/webp", "cache-control": "public, max-age=2592000" } }));
    return new Response(data, { headers: { ...headers, "content-type": "image/webp" } });
  } catch (err) {
    console.warn("pack cover transform", err);
    const again = await driveDownload(cover.id);
    return new Response(again.body, { status: again.ok ? 200 : 502, headers: { ...headers, "content-type": cover.mimeType || "image/jpeg" } });
  }
}
