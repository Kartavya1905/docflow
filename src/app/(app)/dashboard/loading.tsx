// Skeleton while the document lists load.
export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:px-8" aria-busy="true" aria-label="Loading documents">
      <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
      {[0, 1].map((i) => (
        <div key={i} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="h-4 w-32 animate-pulse rounded bg-slate-200" />
          <div className="h-10 animate-pulse rounded bg-slate-100" />
          <div className="h-10 animate-pulse rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}
