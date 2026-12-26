import Link from "next/link";

export function LeadsOnlyCard() {
  return (
    <section
      role="alert"
      className="rounded-2xl border border-vermilion/60 bg-stone-surface p-8 text-center shadow-lg shadow-black/25"
    >
      <div
        className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-vermilion/60 bg-vermilion/20 text-gold"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-6 w-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="11" width="18" height="10" rx="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      </div>
      <h1 className="mt-4 text-xl font-semibold text-stone-text">Leads only</h1>
      <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-stone-muted">
        This page is available only to TCC leads and admins. You can still view
        your own attendance history and QR code.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2.5">
        <Link
          href="/attendance"
          className="inline-flex min-h-10 items-center justify-center rounded-xl bg-vermilion px-4 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover"
        >
          My attendance
        </Link>
        <Link
          href="/profile"
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-stone-border bg-stone-bg px-4 text-sm font-medium text-stone-text transition hover:border-gold/50"
        >
          Back to profile
        </Link>
      </div>
    </section>
  );
}
