import Link from "next/link";

export const metadata = { title: "Terms" };

export default function Terms() {
  return (
    <main id="content" tabIndex={-1} className="mx-auto max-w-2xl space-y-4 px-6 py-12 leading-relaxed">
      <Link href="/" className="text-sm text-muted">← Kavijam</Link>
      <h1 className="text-3xl font-semibold">Terms of use</h1>
      <p className="rounded-xl bg-paper-2 p-3 text-sm text-ink-soft">Draft for review before launch.</p>
      <ol className="list-decimal space-y-3 pl-5">
        <li>You must be 13 or older to use Kavijam.</li>
        <li>Be kind. No harassment, hate, threats, sexual content involving minors, spam, or sharing other people&apos;s private information.</li>
        <li>You own what you write. By adding a line to a jam, you let Kavijam show the finished poem publicly with every poet credited.</li>
        <li>Moderators may remove content or suspend accounts that break these rules.</li>
        <li>Kavijam is provided as is, without guarantees.</li>
      </ol>
    </main>
  );
}
