"use server";

import { redirect } from "next/navigation";
import { normalizePhone } from "@/lib/account";
import { forSale, getPack, newPackToken, packOrderExpired, purgeStalePackOrders, type PackOrder } from "@/lib/packs";
import { getPaymentPause } from "@/lib/payment-pause";
import { createAdminClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";

/**
 * Starts a pack order: no account needed, just a phone number (prefilled for signed-in buyers), which goes into
 * the transfer note. Buying the same pack again with the same phone while its QR is still open reopens that order.
 */
export async function buyPack(formData: FormData) {
  const packId = String(formData.get("pack") ?? "");
  const back = `/pack/${encodeURIComponent(packId)}`;
  if (await getPaymentPause()) redirect(back);
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!phone) redirect(`${back}?loi=sdt`);
  const pack = await getPack(packId, true); // fresh: the price and sale status as set right now
  if (!pack || !forSale(pack)) redirect("/pack");

  const admin = createAdminClient();
  await purgeStalePackOrders();
  const { data: open } = await admin
    .from("pack_orders")
    .select("*")
    .eq("phone", phone)
    .eq("pack_id", pack.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const reuse = open as PackOrder | null;
  if (reuse && !packOrderExpired(reuse) && reuse.amount === pack.price) redirect(`/pack/don/${reuse.token}`);

  const viewer = await getViewer();
  const token = newPackToken();
  const row = { token, pack_id: pack.id, pack_name: pack.name, phone, user_id: viewer?.id ?? null, amount: pack.price };
  let { error } = await admin.from("pack_orders").insert(row);
  // The account is only a convenience (their orders listed on /pack): if it can't be linked, sell anyway.
  if (error?.code === "23503") ({ error } = await admin.from("pack_orders").insert({ ...row, user_id: null }));
  if (error) {
    console.error("buyPack", error);
    redirect(`${back}?loi=luu`);
  }
  redirect(`/pack/don/${token}`);
}
