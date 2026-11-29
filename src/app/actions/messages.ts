"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/session";
import { back, errorText, fail } from "@/lib/flash";

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

export async function startConversation(formData: FormData) {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.rpc("start_conversation", { p_target: str(formData.get("user_id")) });
  if (error) return fail(errorText(error));
  redirect(`/messages/${data}`);
}

export async function acceptConversation(formData: FormData) {
  const { supabase, user } = await requireProfile();
  const id = str(formData.get("conversation_id"));
  const { error } = await supabase
    .from("conversation_members")
    .update({ status: "accepted" })
    .eq("conversation_id", id)
    .eq("user_id", user.id);
  if (error) return fail(errorText(error));
  revalidatePath("/messages", "layout");
  return back();
}

export async function declineConversation(formData: FormData) {
  const { supabase } = await requireProfile();
  const { error } = await supabase.rpc("decline_conversation", { p_conversation: str(formData.get("conversation_id")) });
  if (error) return fail(errorText(error));
  redirect("/messages?tab=requests");
}

export async function toggleMute(formData: FormData) {
  const { supabase, user } = await requireProfile();
  await supabase
    .from("conversation_members")
    .update({ muted: formData.get("muted") !== "1" })
    .eq("conversation_id", str(formData.get("conversation_id")))
    .eq("user_id", user.id);
  revalidatePath("/messages", "layout");
  return back();
}

export async function sharePoem(formData: FormData) {
  const { supabase, user } = await requireProfile();
  const conversationId = str(formData.get("conversation_id"));
  const { error } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    sender_id: user.id,
    shared_jam_id: str(formData.get("jam_id")),
    body: "",
  });
  if (error) return fail(errorText(error));
  redirect(`/messages/${conversationId}`);
}
