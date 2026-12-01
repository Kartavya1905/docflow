import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-lg font-semibold text-slate-900">Document not found</h1>
      <p className="mt-2 text-sm text-slate-500">It doesn’t exist, or you don’t have access to it.</p>
      <Link href="/dashboard" className="mt-6 inline-block rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
        Back to documents
      </Link>
    </main>
  );
}
