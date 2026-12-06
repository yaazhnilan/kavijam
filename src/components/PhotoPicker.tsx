"use client";

import { useRef, useState } from "react";
import { browserClient, myId } from "@/lib/supabase/client";
import { photoUrl } from "@/lib/queries";

const MAX_SIDE = 1080;

/** Shrinks a picture in the browser so each photo is uploaded once, small, and served from the storage CDN. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // JPEG works everywhere, including the share-image drawer.
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.84));
  if (!blob) throw new Error("could not read that picture");
  return blob;
}

/** Picks a photo for the back of a poem. Puts its storage path in a hidden `photo_path` field. */
export function PhotoPicker({ initial = null, autoSubmit = false }: { initial?: string | null; autoSubmit?: boolean }) {
  const [path, setPath] = useState<string | null>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const hidden = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/")) return setError("Choose a picture");
    if (file.size > 20 * 1024 * 1024) return setError("That picture is too large");
    setBusy(true);
    try {
      const blob = await shrink(file);
      const next = `${await myId()}/${crypto.randomUUID()}.jpg`;
      const { error: upError } = await browserClient().storage.from("jam-photos").upload(next, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (upError) throw upError;
      setPath(next);
      if (autoSubmit && hidden.current) {
        hidden.current.value = next;
        hidden.current.form?.requestSubmit();
      }
    } catch {
      setError("Couldn't upload that picture. Try another one.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  function clear() {
    setPath(null);
    if (autoSubmit && hidden.current) {
      hidden.current.value = "";
      hidden.current.form?.requestSubmit();
    }
  }

  const url = photoUrl(path);
  return (
    <div className="space-y-2">
      <input ref={hidden} type="hidden" name="photo_path" value={path ?? ""} readOnly />
      {url ? (
        <div className="relative h-36 overflow-hidden rounded-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="Chosen photo" className="h-full w-full object-cover" />
          <button type="button" onClick={clear} className="btn btn-ink absolute right-2 top-2 px-3 py-1 text-xs">Remove photo</button>
        </div>
      ) : null}
      <label className={`btn btn-ghost cursor-pointer ${busy ? "opacity-60" : ""}`}>
        <input ref={input} type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} aria-label="Photo for the poem" />
        {busy ? "Uploading…" : url ? "Change photo" : "Add a photo"}
      </label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
