import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { Wordmark } from "@/components/Logo";
import { Onboarding } from "@/components/Onboarding";

export const metadata = { title: "Welcome" };

export default async function Welcome({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { user, profile } = await getSession();
  if (!user || !profile) redirect("/");
  if (profile.onboarded_at) redirect("/feed");
  const { next } = await searchParams;

  return (
    <main id="content" tabIndex={-1} className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-6 py-12">
      <Wordmark />
      <Onboarding next={next ?? ""} penName={profile.pen_name} displayName={profile.display_name ?? ""} />
    </main>
  );
}
