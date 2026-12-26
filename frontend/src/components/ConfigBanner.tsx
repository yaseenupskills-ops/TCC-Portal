export function ConfigBanner() {
  return (
    <div
      role="alert"
      className="rounded-xl border border-vermilion/60 bg-vermilion/15 p-4 text-sm text-stone-text"
    >
      <p className="font-semibold text-gold">Supabase environment not configured</p>
      <p className="mt-1.5 leading-relaxed text-stone-text/90">
        Copy <code className="rounded bg-stone-bg px-1.5 py-0.5 font-mono text-xs text-gold">frontend/.env.example</code>{" "}
        to <code className="rounded bg-stone-bg px-1.5 py-0.5 font-mono text-xs text-gold">frontend/.env.local</code>,{" "}
        fill in{" "}
        <code className="rounded bg-stone-bg px-1.5 py-0.5 font-mono text-xs">
          NEXT_PUBLIC_SUPABASE_URL
        </code>{" "}
        and{" "}
        <code className="rounded bg-stone-bg px-1.5 py-0.5 font-mono text-xs">
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
        </code>
        , then restart the dev server.
      </p>
    </div>
  );
}
