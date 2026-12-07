import { requireProfile } from "@/lib/session";
import { NewJamForm } from "@/components/NewJamForm";
import { QuickMatch } from "@/components/QuickMatch";
import { cachedChallenges } from "@/lib/public-feed";

export const metadata = { title: "New jam" };

export default async function NewJam({ searchParams }: { searchParams: Promise<{ prompt?: string; matched?: string; challenge?: string; circle?: string }> }) {
  const { supabase } = await requireProfile();
  const params = await searchParams;
  const challenge = params.challenge === "1" ? (await cachedChallenges()).current : null;
  const circleId = params.circle && /^[0-9a-f-]{36}$/.test(params.circle) ? params.circle : null;
  const { data: circle } = circleId ? await supabase.from("circles").select("id, name").eq("id", circleId).maybeSingle() : { data: null };
  const prompt = challenge?.prompt ?? (params.prompt ?? "").slice(0, 140);
  const noMatch = params.matched === "none";
  return (
    <div className="space-y-6">
      {challenge ? (
        <p className="sheet p-4 text-sm">For this week&apos;s challenge, <strong>{challenge.title}</strong>. The prompt is filled in for you.</p>
      ) : circle ? (
        <p className="sheet p-4 text-sm">A private jam for <strong>{circle.name}</strong>. Only the circle&apos;s poets can see and join it.</p>
      ) : noMatch ? (
        <p role="status" className="sheet p-4 text-sm">
          Every open jam is full right now. Start one below and the next poet who taps Jam now will join you.
        </p>
      ) : (
        <QuickMatch />
      )}
      <h1 className="text-2xl font-semibold">Start a jam</h1>
      <NewJamForm prompt={prompt} challenge={!!challenge} circleId={circle?.id ?? null} />
    </div>
  );
}
