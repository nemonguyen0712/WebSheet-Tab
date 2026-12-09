"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { folderIdFrom } from "@/lib/drive-folders";
import { parseVnd } from "@/lib/money";
import { forgetPacks, getPack, setPacksRoot } from "@/lib/packs";
import { listFolderItems } from "@/lib/source";
import { createAdminClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";

async function requireAdmin() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) notFound();
}

function done(message: string): never {
  forgetPacks();
  revalidatePath("/admin");
  redirect(`/admin?pack=${message}#pack`);
}

/** The Drive folder whose subfolders are the packs. */
export async function savePacksRoot(formData: FormData) {
  await requireAdmin();
  const id = folderIdFrom(String(formData.get("folder") ?? ""));
  if (!id) done("sai");
  try {
    await listFolderItems(id, true);
  } catch {
    done("khongdoc");
  }
  const { error } = await setPacksRoot(id);
  done(error ? "loi" : "thumuc");
}

/** A pack's price, description and whether it's on sale. */
export async function savePack(formData: FormData) {
  await requireAdmin();
  const folderId = String(formData.get("folder_id") ?? "");
  const priceText = String(formData.get("price") ?? "").trim();
  const price = priceText ? parseVnd(priceText) : null;
  if (priceText && !price) done("gia");
  const active = formData.get("active") === "on";
  if (active && !price) done("chuagia");
  const { error } = await createAdminClient()
    .from("sound_packs")
    .upsert({
      folder_id: folderId,
      price,
      description: String(formData.get("description") ?? "").trim().slice(0, 500),
      active,
      updated_at: new Date().toISOString(),
    });
  done(error ? "loi" : "luu");
}

async function setStatus(id: number, from: string, change: Record<string, unknown>) {
  const { error } = await createAdminClient().from("pack_orders").update(change).eq("id", id).eq("status", from);
  if (error) done("loi");
}

/** Money for a pending order seen in the bank app. */
export async function confirmPackPaid(formData: FormData) {
  await requireAdmin();
  await setStatus(Number(formData.get("order")), "pending", { status: "paid", paid_at: new Date().toISOString() });
  done("danhan");
}

export async function undoPackPaid(formData: FormData) {
  await requireAdmin();
  await setStatus(Number(formData.get("order")), "paid", { status: "pending", paid_at: null });
  done("hoantac");
}

/** Sends the pack the admin picked (normally the one ordered): the buyer's order page then shows the downloads. */
export async function sendPack(formData: FormData) {
  await requireAdmin();
  const pack = await getPack(String(formData.get("pack") ?? ""), true);
  if (!pack) done("khongthaypack");
  await setStatus(Number(formData.get("order")), "paid", {
    status: "sent",
    sent_pack_id: pack.id,
    sent_pack_name: pack.name,
    sent_at: new Date().toISOString(),
  });
  done("dagui");
}

/**
 * The usual way: the money is seen in the bank app, and one click records it and sends the pack (normally the one
 * ordered, or another the admin picked), so the buyer can download it at once.
 */
export async function confirmAndSendPack(formData: FormData) {
  await requireAdmin();
  const pack = await getPack(String(formData.get("pack") ?? ""), true);
  if (!pack) done("khongthaypack");
  const now = new Date().toISOString();
  await setStatus(Number(formData.get("order")), "pending", {
    status: "sent",
    paid_at: now,
    sent_pack_id: pack.id,
    sent_pack_name: pack.name,
    sent_at: now,
  });
  done("guinhan");
}

/** Confirmed and sent by mistake (no money came): back to "Chưa nhận tiền", the download taken back. */
export async function undoPackOrder(formData: FormData) {
  await requireAdmin();
  await setStatus(Number(formData.get("order")), "sent", {
    status: "pending",
    paid_at: null,
    sent_pack_id: null,
    sent_pack_name: null,
    sent_at: null,
  });
  done("hoantac");
}

/** Takes the download back (sent by mistake, or the wrong pack): the order is paid again, ready to resend. */
export async function undoPackSent(formData: FormData) {
  await requireAdmin();
  await setStatus(Number(formData.get("order")), "sent", { status: "paid", sent_pack_id: null, sent_pack_name: null, sent_at: null });
  done("thuhoi");
}

export async function cancelPackOrder(formData: FormData) {
  await requireAdmin();
  await setStatus(Number(formData.get("order")), "pending", { status: "cancelled" });
  done("huy");
}
