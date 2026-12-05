import { requireProfile } from "@/lib/session";
import { NewJamForm } from "@/components/NewJamForm";

export const metadata = { title: "New jam" };

export default async function NewJam({ searchParams }: { searchParams: Promise<{ prompt?: string }> }) {
  await requireProfile();
  const prompt = ((await searchParams).prompt ?? "").slice(0, 140);
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl font-semibold">Start a jam</h1>
      <NewJamForm prompt={prompt} />
    </div>
  );
}
