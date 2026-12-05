"use client";

import { useEffect, useState } from "react";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** Registers the service worker (production only, so it never caches during development). */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

function useInstall() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    setInstalled(window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    setPrompt(null);
  };
  return { prompt, installed, ios, install };
}

/** Settings card: install button on Android/desktop Chrome, steps on iPhone. */
export function InstallCard() {
  const { prompt, installed, ios, install } = useInstall();
  if (installed) return <p className="text-sm text-ok">Kavijam is installed on this device.</p>;
  if (prompt) return <button onClick={install} className="btn btn-primary">Install Kavijam</button>;
  if (ios) return <p className="text-sm text-ink-soft">In Safari, tap the Share button, then “Add to Home Screen”.</p>;
  return <p className="text-sm text-ink-soft">Open Kavijam in Chrome or Edge and choose “Install app” or “Add to Home screen” from the browser menu.</p>;
}

const DISMISS_KEY = "kavijam-install-dismissed";

/** A small, dismissible banner on the feed when the browser offers installing. */
export function InstallBanner() {
  const { prompt, installed, install } = useInstall();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try {
      setHidden(localStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setHidden(false);
    }
  }, []);
  if (!prompt || installed || hidden) return null;
  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* private mode */
    }
  };
  return (
    <div className="card poem-enter flex items-center gap-3 p-3">
      <p className="flex-1 text-sm">Add Kavijam to your home screen for a full-screen app.</p>
      <button onClick={install} className="btn btn-primary px-3 py-1.5 text-xs">Install</button>
      <button onClick={dismiss} className="text-xs text-muted" aria-label="Dismiss">Not now</button>
    </div>
  );
}
