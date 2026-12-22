import { LogoMark } from "@/components/Logo";

export const metadata = { title: "Offline" };

export default function Offline() {
  return (
    <main id="content" tabIndex={-1} className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <LogoMark size={56} />
      <h1 className="text-2xl font-semibold">You&apos;re offline</h1>
      <p className="text-ink-soft">The poems will wait. Kavijam will pick up where you left off when you&apos;re back online.</p>
      <a href="/feed" className="btn btn-primary">Try again</a>
    </main>
  );
}
