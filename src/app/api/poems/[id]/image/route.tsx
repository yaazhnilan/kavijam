import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";
import { JAM_SELECT, authorTints, photoUrl, withSortedLines } from "@/lib/queries";
import { FORMS } from "@/lib/forms";
import type { Jam } from "@/lib/types";

const TINTS = ["#d2402f", "#127a82", "#6a4bc4", "#b5641c", "#2f7d32", "#c2417a"];

let fonts: Promise<{ serif: Buffer; sans: Buffer }> | null = null;
function loadFonts() {
  fonts ??= (async () => {
    const dir = join(process.cwd(), "assets", "fonts");
    const [serif, sans] = await Promise.all([
      readFile(join(dir, "InstrumentSerif-Regular.ttf")),
      readFile(join(dir, "BricolageGrotesque-SemiBold.ttf")),
    ]);
    return { serif, sans };
  })();
  return fonts;
}

/** The poem's photo as a data URL, read here so the drawer never fetches addresses itself. */
async function photoData(path: string | null): Promise<string | null> {
  const url = photoUrl(path);
  if (!url || !/\.(jpg|png)$/.test(path!)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const type = path!.endsWith(".png") ? "image/png" : "image/jpeg";
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

/**
 * A finished poem as a picture to share (1080 × 1350). Finished poems don't
 * change, so each picture is drawn once and then served from the CDN.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // ?size=print gives an A-series page at 300 dpi for print orders.
  const print = new URL(req.url).searchParams.get("size") === "print";
  const k = print ? 2480 / 1080 : 1;
  const W = Math.round(1080 * k);
  const H = print ? 3508 : 1350;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await db.from("jams").select(JAM_SELECT).eq("id", id).eq("status", "finished").maybeSingle();
  if (!data) return new Response("Not found", { status: 404 });
  const jam = withSortedLines(data as unknown as Jam);
  const tints = authorTints(jam);
  const [{ serif, sans }, photo] = await Promise.all([loadFonts(), photoData(jam.photo_path)]);

  const ink = photo ? "#ffffff" : "#16163f";
  const soft = photo ? "rgba(255,255,255,0.8)" : "#46477a";
  const longest = Math.max(...jam.lines.map((l) => l.body.length), 1);
  const size = jam.lines.length > 8 || longest > 90 ? 44 : jam.lines.length > 5 || longest > 50 ? 54 : 64;
  const poets = [...new Map(jam.lines.filter((l) => l.author).map((l) => [l.author!.id, l.author!.pen_name])).values()];
  const title = jam.title || `Untitled ${FORMS[jam.form].name.toLowerCase()}`;

  const image = new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", position: "relative", background: "#f3f2f8", fontFamily: "Sans" }}>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" width={W} height={H} style={{ position: "absolute", top: 0, left: 0, width: W, height: H, objectFit: "cover" }} />
        )}
        {photo && <div style={{ position: "absolute", top: 0, left: 0, width: W, height: H, background: "linear-gradient(180deg, rgba(12,12,36,0.5), rgba(12,12,36,0.75))" }} />}
        <div style={{ display: "flex", flexDirection: "column", width: "100%", padding: `${96 * k}px ${88 * k}px`, position: "relative", color: ink }}>
          <div style={{ display: "flex", fontSize: 40 * k, fontWeight: 600 }}>{title}</div>
          {jam.prompt && <div style={{ display: "flex", fontSize: 28 * k, color: soft, marginTop: 12 * k }}>{jam.prompt}</div>}
          <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", gap: 26 * k }}>
            {jam.lines.map((l) => (
              <div key={l.id} style={{ display: "flex", alignItems: "flex-start", gap: 26 * k }}>
                <div style={{ display: "flex", width: 18 * k, height: 18 * k, borderRadius: 9 * k, marginTop: size * 0.38 * k, flexShrink: 0, background: TINTS[((tints.get(l.author_id ?? "gone") ?? 1) - 1) % 6] }} />
                <div style={{ display: "flex", fontFamily: "Serif", fontSize: size * k, lineHeight: 1.15 }}>{l.body}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", fontSize: 26 * k, color: soft }}>
            <div style={{ display: "flex", maxWidth: 680 * k }}>{poets.length ? `by ${poets.join(", ")}` : ""}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 * k, color: ink, fontSize: 34 * k, fontWeight: 600 }}>
              <div style={{ display: "flex", width: 16 * k, height: 16 * k, borderRadius: 8 * k, background: "#f2b21b" }} />
              kavijam
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        { name: "Serif", data: serif, weight: 400, style: "normal" },
        { name: "Sans", data: sans, weight: 600, style: "normal" },
      ],
    },
  );
  image.headers.set("Cache-Control", "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
  return image;
}
