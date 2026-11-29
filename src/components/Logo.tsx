export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="var(--ink)" />
      <path
        d="M46 10C30 12 18 24 16 42c-.4 3.6-.6 7-.6 10 3-.2 6.4-.6 10-1.2C42.6 48 52 34 52 16c0-2.2-.4-4.2-1-6-1.6 0-3.2 0-5 0z"
        fill="var(--marigold)"
      />
      <path d="M15.4 52 40 22" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
      <path d="M28 36l8 1M24 42l7 .5M33 29l7 .8" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" opacity=".55" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark size={30} />
      <span className="font-serif text-xl font-semibold tracking-tight">Kavijam</span>
    </span>
  );
}
