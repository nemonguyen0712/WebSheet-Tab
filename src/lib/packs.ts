import { localPhone } from "./account";
import { folderIdFrom } from "./drive-folders";
import { ORDER_TTL_MINUTES } from "./payments";
import { type DriveItem, listFolderItems } from "./source";
import { createAdminClient, supabaseConfigured } from "./supabase/server";

/**
 * Sound packs (preset/pack tiếng fuzz), sold without an account (supabase/migrations/008_sound_packs.sql).
 * The packs are the subfolders of one Drive folder, shared with the service account like the song folders.
 * The admin sets each pack's price and puts it on sale; a buyer picks a pack, gives a phone number and gets a
 * VietQR with the note "PACK<order> <phone>"; the admin checks the money arrived, confirms, checks the pack
 * and sends it, which unlocks the download on the buyer's order page /pack/don/<token>.
 */

export interface Pack {
  id: string;
  name: string;
  price: number | null;
  description: string;
  active: boolean;
  /** The cover picture (an image at the top of the pack folder): its URL on this site, or null for none. */
  cover: string | null;
}

export interface PackFile {
  id: string;
  name: string;
  /** Subfolders inside the pack, e.g. ["Presets"]; [] for files at its top. */
  path: string[];
  size: number | null;
  mimeType: string;
}

export type PackOrderStatus = "pending" | "paid" | "sent" | "cancelled";

export interface PackOrder {
  id: number;
  token: string;
  pack_id: string;
  pack_name: string;
  phone: string;
  user_id: string | null;
  amount: number;
  status: PackOrderStatus;
  sent_pack_id: string | null;
  sent_pack_name: string | null;
  created_at: string;
  paid_at: string | null;
  sent_at: string | null;
}

const ROOT_KEY = "packs_root";
const MAX_DEPTH = 3;

/** The packs' Drive folder: set in /admin (app_settings), else PACKS_FOLDER_ID on the server; null if neither. */
export async function getPacksRoot(): Promise<{ id: string | null; tableMissing: boolean }> {
  const env = folderIdFrom(process.env.PACKS_FOLDER_ID ?? "");
  if (!supabaseConfigured()) return { id: env, tableMissing: false };
  const { data, error } = await createAdminClient().from("app_settings").select("value").eq("key", ROOT_KEY).maybeSingle();
  return { id: (data?.value as string | undefined) || env, tableMissing: Boolean(error) };
}

export async function setPacksRoot(folderId: string) {
  return createAdminClient()
    .from("app_settings")
    .upsert({ key: ROOT_KEY, value: folderId, updated_at: new Date().toISOString() });
}

/**
 * Every pack folder under the root, with its price and sale status (default: not priced, not on sale).
 * `fresh` reads Drive now instead of the 5-minute cache.
 */
type PackList = { packs: Pack[]; error: string | null; tableMissing: boolean };

/** Kept a minute per server process (Worker isolate), since the home page shows packs on every visit; /admin reads fresh. */
const LIST_TTL_MS = 60_000;
let listMemo: { expires: number; value: Promise<PackList> } | null = null;

export function forgetPacks() {
  listMemo = null;
}

export function listPacks(fresh = false): Promise<PackList> {
  if (!fresh && listMemo && listMemo.expires > Date.now()) return listMemo.value;
  const value = loadPacks(fresh);
  listMemo = { expires: Date.now() + LIST_TTL_MS, value };
  value.then((r) => r.error && (listMemo = null), () => (listMemo = null));
  return value;
}

async function loadPacks(fresh: boolean): Promise<PackList> {
  const root = await getPacksRoot();
  if (!root.id) return { packs: [], error: null, tableMissing: root.tableMissing };
  let folders: DriveItem[];
  try {
    folders = (await listFolderItems(root.id, fresh)).filter((e) => e.isFolder);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      packs: [],
      error: /\b40[34]\b/.test(message) ? "Không đọc được thư mục pack: chưa chia sẻ cho tài khoản dịch vụ, hoặc link sai." : message,
      tableMissing: root.tableMissing,
    };
  }
  const { data, error } = await createAdminClient().from("sound_packs").select("folder_id, price, description, active");
  const rows = new Map((data ?? []).map((r) => [r.folder_id as string, r]));
  // Each pack folder is read for its cover picture (cached like every Drive listing); one at a time, as Workers
  // limits simultaneous connections.
  const covers = new Map<string, DriveItem | null>();
  for (const f of folders) covers.set(f.id, await listFolderItems(f.id, fresh).then(pickCover, () => null));
  const packs = folders
    .map((f) => {
      const row = rows.get(f.id);
      const cover = covers.get(f.id);
      return {
        id: f.id,
        name: f.name.trim(),
        price: (row?.price as number | null) ?? null,
        description: (row?.description as string) ?? "",
        active: Boolean(row?.active),
        cover: cover ? `/api/pack-cover/${f.id}?v=${encodeURIComponent(`${cover.id}.${cover.modifiedTime ?? ""}`)}` : null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "vi", { numeric: true }));
  return { packs, error: null, tableMissing: root.tableMissing || Boolean(error) };
}

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif)$/i;
const COVER_NAME = /cover|bia|bìa|anh|ảnh|thumb|avatar/i;

/**
 * A pack's cover: a picture at the top of its folder (one named "cover", "bìa", "ảnh"… if there are several).
 * It isn't part of what the buyer downloads.
 */
export function pickCover(items: DriveItem[]): DriveItem | null {
  const images = items.filter((e) => !e.isFolder && (e.mimeType.startsWith("image/") || IMAGE_EXT.test(e.name)));
  if (!images.length) return null;
  images.sort((a, b) => a.name.localeCompare(b.name, "vi", { numeric: true }));
  return images.find((e) => COVER_NAME.test(e.name.normalize("NFC"))) ?? images[0];
}

/** On sale: priced and switched on. */
export function forSale(pack: Pack) {
  return pack.active && pack.price !== null && pack.price > 0;
}

export async function getPack(id: string, fresh = false): Promise<Pack | null> {
  const { packs } = await listPacks(fresh);
  return packs.find((p) => p.id === id) ?? null;
}

/** Every downloadable file in a pack, its subfolders included (Google Docs/Sheets can't be downloaded as-is). */
export async function packFiles(folderId: string, fresh = false): Promise<PackFile[]> {
  const out: PackFile[] = [];
  async function walk(id: string, path: string[]) {
    const items = await listFolderItems(id, fresh);
    const cover = path.length === 0 ? pickCover(items) : null;
    for (const e of items) {
      if (e.id === cover?.id) continue;
      if (e.isFolder) {
        if (path.length < MAX_DEPTH) await walk(e.id, [...path, e.name]);
      } else if (!e.mimeType.startsWith("application/vnd.google-apps.")) {
        out.push({ id: e.id, name: e.name, path, size: e.size, mimeType: e.mimeType });
      }
    }
  }
  await walk(folderId, []);
  return out.sort((a, b) => [...a.path, a.name].join("/").localeCompare([...b.path, b.name].join("/"), "vi", { numeric: true }));
}

/** What the buyer writes in the transfer: the order number and their phone, e.g. "PACK12 0901234567". */
export function packTransferNote(order: Pick<PackOrder, "id" | "phone">) {
  return `PACK${order.id} ${localPhone(order.phone)}`;
}

/** An unpaid order's QR is shown for the same 10 minutes as a plan order's. */
export function packOrderExpiresAt(order: Pick<PackOrder, "created_at">) {
  return Date.parse(order.created_at) + ORDER_TTL_MINUTES * 60_000;
}

export function packOrderExpired(order: Pick<PackOrder, "status" | "created_at">) {
  return order.status === "pending" && Date.now() >= packOrderExpiresAt(order);
}

/** Deletes unpaid (pending or cancelled) pack orders older than a day, like purgeStaleOrders. */
export async function purgeStalePackOrders() {
  if (!supabaseConfigured()) return;
  const before = new Date(Date.now() - 24 * 3_600_000).toISOString();
  await createAdminClient().from("pack_orders").delete().in("status", ["pending", "cancelled"]).lt("created_at", before);
}

/** A hard-to-guess order link token (the order page is the buyer's only key to the download). */
export function newPackToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function getPackOrderByToken(token: string): Promise<PackOrder | null> {
  if (!supabaseConfigured() || !/^[0-9a-f]{36}$/.test(token)) return null;
  const { data } = await createAdminClient().from("pack_orders").select("*").eq("token", token).maybeSingle();
  return (data as PackOrder | null) ?? null;
}

/** "12,3 MB" */
export function formatSize(bytes: number | null) {
  if (bytes === null) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} MB`;
}

/**
 * "Tải tất cả (.zip)" is offered for packs up to this size: the zip is built in the Worker's memory, one Drive
 * request per file (the free plan allows 50 requests per visit).
 */
const ZIP_MAX_FILES = 40;
const ZIP_MAX_BYTES = 10 * 1024 * 1024;

export function canZip(files: PackFile[]) {
  return files.length > 1 && files.length <= ZIP_MAX_FILES && files.reduce((s, f) => s + (f.size ?? ZIP_MAX_BYTES), 0) <= ZIP_MAX_BYTES;
}

/** "GP-200" → "Oliu - GP-200.zip" (no characters that trip up file systems). */
export function zipName(packName: string) {
  return `Oliu - ${packName.replace(/[\/:*?"<>|]+/g, " ").trim() || "pack"}.zip`;
}
