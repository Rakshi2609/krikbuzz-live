export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <span className="mb-3 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold tracking-wide text-emerald-400">
        DAY 1 FOUNDATION
      </span>
      <h1 className="text-3xl font-bold tracking-tight">Krikbuzz Live</h1>
      <p className="mt-2 text-sm text-slate-400">
        Unified Next.js + Express + Prisma 7 backend is running. Match centre UI
        arrives on Day 2.
      </p>
      <div className="mt-6 flex gap-3 text-xs text-slate-300">
        <a
          href="/api/health"
          className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 hover:border-slate-700"
        >
          /api/health
        </a>
        <a
          href="/api/matches"
          className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 hover:border-slate-700"
        >
          /api/matches
        </a>
      </div>
    </main>
  );
}
