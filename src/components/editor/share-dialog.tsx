"use client";

import { useRef, useState, type FormEvent } from "react";
import { Loader2, UserPlus, Users, X } from "lucide-react";
import type { Person } from "@/lib/documents";

type Share = Person & { sharedAt: string };
type Props = { documentId: string; title: string; owner: Person };

// Owner-only sharing dialog built on native <dialog> (focus trap + Esc for free).
export function ShareDialog({ documentId, title, owner }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shares, setShares] = useState<Share[] | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const base = `/api/documents/${documentId}/shares`;

  async function open() {
    setError(null);
    setMessage(null);
    dialog.current?.showModal();
    try {
      const res = await fetch(base);
      const body = (await res.json()) as { shares?: Share[]; error?: string };
      if (!res.ok || !body.shares) throw new Error(body.error ?? "Couldn’t load sharing settings.");
      setShares(body.shares);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t load sharing settings.");
      setShares([]);
    }
  }

  async function share(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(base, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = (await res.json().catch(() => ({}))) as { share?: Person; error?: string };
      if (!res.ok || !body.share) throw new Error(body.error ?? "Couldn’t share the document.");
      const added = body.share;
      setShares((s) => [...(s ?? []), { ...added, sharedAt: new Date().toISOString() }]);
      setMessage(`Shared with ${added.displayName}. They can now open and edit it.`);
      setEmail("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t share the document.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(person: Share) {
    setError(null);
    setMessage(null);
    const res = await fetch(`${base}/${person.id}`, { method: "DELETE" });
    if (res.ok) {
      setShares((s) => (s ?? []).filter((p) => p.id !== person.id));
      setMessage(`Removed access for ${person.displayName}.`);
    } else {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Couldn’t remove access.");
    }
  }

  return (
    <>
      <button
        type="button" onClick={() => void open()}
        className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      >
        <Users className="size-4" aria-hidden /> Share
      </button>

      <dialog
        ref={dialog} aria-labelledby="share-title"
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-xl border border-slate-200 p-0 shadow-xl backdrop:bg-slate-900/40"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <h2 id="share-title" className="min-w-0 truncate text-base font-semibold text-slate-900">Share “{title}”</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="rounded-md p-1 text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600">
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <form onSubmit={share} className="flex gap-2">
            <label htmlFor="share-email" className="sr-only">Email of an existing DocFlow user</label>
            <input
              id="share-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com" autoComplete="off" autoFocus
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
            <button
              type="submit" disabled={busy}
              className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />} Share
            </button>
          </form>
          <p className="text-xs text-slate-500">People you share with can read and edit. Only you can rename or change sharing.</p>
          {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">{message}</p>}

          <section aria-labelledby="access-heading">
            <h3 id="access-heading" className="text-xs font-semibold uppercase tracking-wide text-slate-500">People with access</h3>
            <ul className="mt-2 divide-y divide-slate-100">
              <li className="flex items-center justify-between py-2 text-sm">
                <span className="min-w-0 truncate">{owner.displayName} <span className="text-slate-500">({owner.email})</span></span>
                <span className="text-xs text-slate-500">Owner</span>
              </li>
              {shares === null ? (
                <li className="flex items-center gap-2 py-2 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" aria-hidden /> Loading…</li>
              ) : (
                shares.map((person) => (
                  <li key={person.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span className="min-w-0 truncate">{person.displayName} <span className="text-slate-500">({person.email})</span></span>
                    <button
                      type="button" onClick={() => void remove(person)} aria-label={`Remove access for ${person.email}`}
                      className="shrink-0 rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-blue-600"
                    >
                      Remove
                    </button>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>
      </dialog>
    </>
  );
}
