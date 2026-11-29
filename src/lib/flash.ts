import { headers } from "next/headers";
import { redirect } from "next/navigation";

async function backUrl(fallback = "/feed") {
  const ref = (await headers()).get("referer");
  if (!ref) return new URL(fallback, "http://x");
  try {
    return new URL(ref);
  } catch {
    return new URL(fallback, "http://x");
  }
}

/** Send the person back to the page they came from with an error message. */
export async function fail(message: string, fallback?: string): Promise<never> {
  const url = await backUrl(fallback);
  url.searchParams.delete("ok");
  url.searchParams.set("error", message);
  redirect(url.pathname + url.search);
}

/** Send the person back to the page they came from, optionally with a note. */
export async function back(note?: string, fallback?: string): Promise<never> {
  const url = await backUrl(fallback);
  url.searchParams.delete("error");
  url.searchParams.delete("ok");
  if (note) url.searchParams.set("ok", note);
  redirect(url.pathname + url.search);
}

export function errorText(e: { message?: string } | null | undefined, fallback = "Something went wrong") {
  if (!e?.message) return fallback;
  if (e.message.includes("duplicate key") && e.message.includes("pen_name")) return "That pen name is taken";
  if (e.message.includes("violates check constraint")) return "Please check what you entered";
  if (e.message.includes("row-level security")) return "You can't do that";
  return e.message;
}
