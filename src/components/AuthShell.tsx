import Link from "next/link";
import { Wordmark } from "./Logo";

export function AuthShell({ title, intro, children }: { title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main id="content" tabIndex={-1} className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-6 py-12">
      <Link href="/" aria-label="Kavijam home">
        <Wordmark />
      </Link>
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">{title}</h1>
        {intro && <p className="text-ink-soft">{intro}</p>}
      </div>
      {children}
    </main>
  );
}

