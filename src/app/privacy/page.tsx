import Link from "next/link";

export const metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-6 py-12 leading-relaxed">
      <Link href="/" className="text-sm text-muted">← Kavijam</Link>
      <h1 className="font-serif text-3xl font-semibold">Privacy policy</h1>
      <p className="rounded-xl bg-paper-2 p-3 text-sm text-ink-soft">Draft for review. Have this checked before launch, including against India&apos;s Digital Personal Data Protection Act, 2023.</p>
      <h2 className="font-serif text-xl font-semibold">What we collect</h2>
      <p>Your email address (and, if you use Google sign-in, your Google name and photo); a securely hashed password; your pen name and profile details; the lines, poems and messages you write; who you follow and block; and reports you file.</p>
      <h2 className="font-serif text-xl font-semibold">How we use it</h2>
      <p>Only to run Kavijam: showing your poems and profile, delivering messages and notifications, and keeping the community safe. We do not sell your data or show ads.</p>
      <h2 className="font-serif text-xl font-semibold">Who can see what</h2>
      <p>Finished poems are public and credit every poet. A private account hides its profile poems and follower lists from people who don&apos;t follow it. Direct messages are visible only to the people in the chat, and to moderators reviewing a report.</p>
      <h2 className="font-serif text-xl font-semibold">Your choices</h2>
      <p>You can edit your profile, make your account private, limit who can message you, download your data, and delete your account at any time from Settings. Deleting removes your profile and messages; lines you wrote in shared poems stay, credited to &quot;former poet&quot;.</p>
      <h2 className="font-serif text-xl font-semibold">Contact</h2>
      <p>Questions or requests: add a contact email here before launch.</p>
    </main>
  );
}
