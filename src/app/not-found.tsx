import Link from "next/link";

export default function NotFound() {
  return (
    <main id="content" tabIndex={-1} className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-serif text-2xl">This page drifted away, like a line nobody finished.</p>
      <Link href="/feed" className="btn btn-primary">Back to the feed</Link>
    </main>
  );
}
