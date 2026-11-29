import { requireProfile } from "@/lib/session";
import { NewJamForm } from "@/components/NewJamForm";

export const metadata = { title: "New jam" };

export default async function NewJam() {
  await requireProfile();
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl font-semibold">Start a jam</h1>
      <NewJamForm />
    </div>
  );
}
