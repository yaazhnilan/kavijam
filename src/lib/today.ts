import { cookies } from "next/headers";
import { promptForDay } from "./prompts";

/** The viewer's time zone, saved in a cookie by the TimeZoneCookie component. */
export async function viewerTimeZone() {
  const tz = (await cookies()).get("tz")?.value;
  return tz && /^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)*$/.test(tz) ? tz : "UTC";
}

/** Today's prompt for the viewer, changing at their local midnight. */
export async function todaysPrompt() {
  return promptForDay(new Date(), await viewerTimeZone());
}
