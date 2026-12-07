import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

// Public, cached endpoints skip the session check so a CDN can serve them.
export const config = {
  matcher: ["/((?!_next/static|_next/image|api/feed|api/health|api/push|api/poems|api/stripe|favicon.ico|icon.svg|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)"],
};
