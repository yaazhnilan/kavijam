import { requireProfile } from "@/lib/session";
import { NewJamForm } from "@/components/NewJamForm";
import { QuickMatch } from "@/components/QuickMatch";

export const metadata = { title: "New jam" };

export default async function NewJam({ searchParams }: { searchParams: Promise<{ prompt?: string; matched?: string }> }) {
  await requireProfile();
  const params = await searchParams;
  const prompt = (params.prompt ?? "").slice(0, 140);
  const noMatch = params.matched === "none";
  return (
    <div className="space-y-6">
      {noMatch ? (
        <p role="status" className="sheet p-4 text-sm">
          Every open jam is full right now. Start one below and the next poet who taps Jam now will join you.
        </p>
      ) : (
        <QuickMatch />
      )}
      <h1 className="text-2xl font-semibold">Start a jam</h1>
      <NewJamForm prompt={prompt} />
    </div>
  );
}
