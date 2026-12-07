"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/session";
import { back, errorText, fail } from "@/lib/flash";

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

async function requireAdmin() {
  const session = await requireProfile();
  if (!session.profile.is_admin) return fail("Admins only", "/feed");
  return session;
}

export async function setReportStatus(formData: FormData) {
  const { supabase } = await requireAdmin();
  const status = str(formData.get("status")) === "dismissed" ? "dismissed" : "resolved";
  const { error } = await supabase
    .from("reports")
    .update({ status, resolved_at: new Date().toISOString() })
    .eq("id", str(formData.get("report_id")));
  if (error) return fail(errorText(error));
  revalidatePath("/admin");
  return back();
}

export async function removeContent(formData: FormData) {
  const { supabase } = await requireAdmin();
  const type = str(formData.get("target_type"));
  const id = str(formData.get("target_id"));
  if (type === "comment") {
    const { error } = await supabase.from("comments").delete().eq("id", id);
    if (error) return fail(errorText(error));
    return back("Removed");
  }
  const fn = type === "line" ? "admin_remove_line" : type === "message" ? "admin_remove_message" : null;
  if (!fn) return fail("Only lines, messages and comments can be removed");
  const { error } = await supabase.rpc(fn, { [type === "line" ? "p_line" : "p_message"]: id });
  if (error) return fail(errorText(error));
  return back("Removed");
}

export async function setSuspended(formData: FormData) {
  const { supabase } = await requireAdmin();
  const suspend = formData.get("suspend") === "1";
  const { error } = await supabase
    .from("profiles")
    .update({ suspended_at: suspend ? new Date().toISOString() : null })
    .eq("id", str(formData.get("user_id")));
  if (error) return fail(errorText(error));
  return back(suspend ? "Account suspended" : "Account restored");
}

/** Admins move a paid order along: being printed, shipped (with tracking), or refunded. */
export async function updateOrder(formData: FormData) {
  const { supabase, profile } = await requireProfile();
  if (!profile.is_admin) return fail("You can't do that");
  const status = String(formData.get("status") ?? "");
  if (!["in_production", "shipped", "refunded", "cancelled"].includes(status)) return fail("Choose a status");
  const tracking = String(formData.get("tracking") ?? "").trim().slice(0, 120) || null;
  const { error } = await supabase.from("orders").update({ status, ...(tracking ? { tracking } : {}) }).eq("id", String(formData.get("order_id")));
  if (error) return fail(errorText(error));
  return back("Order updated");
}
