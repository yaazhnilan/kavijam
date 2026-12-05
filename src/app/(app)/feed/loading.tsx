import { FeedSkeleton } from "@/components/FeedList";

export default function Loading() {
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <span className="skeleton h-8 w-20 rounded-full" />
        <span className="skeleton h-8 w-24 rounded-full" />
      </div>
      <FeedSkeleton count={2} />
    </div>
  );
}
