"use client";

import { useEffect, useState } from "react";
import { browserClient, myId } from "@/lib/supabase/client";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function keyBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type State = "loading" | "unsupported" | "unconfigured" | "denied" | "off" | "on" | "busy";

/** Turn push notifications on or off for this device. */
export function PushToggle() {
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("unsupported");
      if (!KEY) return setState("unconfigured");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })();
  }, []);

  async function turnOn() {
    setError("");
    setState("busy");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState(permission === "denied" ? "denied" : "off");
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY!) });
      const json = sub.toJSON();
      const { error: dbError } = await browserClient()
        .from("push_subscriptions")
        .upsert({ user_id: await myId(), endpoint: json.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth }, { onConflict: "endpoint" });
      if (dbError) throw dbError;
      setState("on");
    } catch (e) {
      setError((e as Error).message || "Couldn't turn on notifications");
      setState("off");
    }
  }

  async function turnOff() {
    setState("busy");
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await browserClient().from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      await sub.unsubscribe();
    }
    setState("off");
  }

  if (state === "loading") return null;
  if (state === "unsupported")
    return <p className="text-sm text-ink-soft">This browser can&apos;t show notifications. On iPhone, install Kavijam to your home screen first, then open it from there.</p>;
  if (state === "unconfigured") return <p className="text-sm text-muted">Push notifications aren&apos;t set up on this server yet.</p>;
  if (state === "denied") return <p className="text-sm text-ink-soft">Notifications are blocked for Kavijam. Allow them in your browser&apos;s site settings, then come back.</p>;
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          role="switch"
          checked={state === "on"}
          disabled={state === "busy"}
          onChange={(e) => (e.target.checked ? turnOn() : turnOff())}
          className="h-5 w-5 accent-[var(--marigold)]"
        />
        <span className="text-sm">Notify me on this device about new lines, messages, follows and comments</span>
      </label>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
