"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TiptapDoc } from "@/lib/schemas";

// Save pipeline for one document:
// - edits are debounced, then sent one request at a time (no out-of-order responses)
// - every save carries baseVersion; the server rejects stale saves with 409
// - unsaved content is kept in memory and backed up to localStorage until confirmed saved

export type SaveStatus = "saved" | "unsaved" | "saving" | "error" | "conflict";
export const AUTOSAVE_DELAY_MS = 1500;

type Backup = { content: TiptapDoc; baseVersion: number; at: number };
const backupKey = (id: string) => `docflow:unsaved:${id}`;

export function readBackup(id: string): Backup | null {
  try {
    const raw = window.localStorage.getItem(backupKey(id));
    return raw ? (JSON.parse(raw) as Backup) : null;
  } catch {
    return null;
  }
}
function writeBackup(id: string, content: TiptapDoc, baseVersion: number) {
  try {
    window.localStorage.setItem(backupKey(id), JSON.stringify({ content, baseVersion, at: Date.now() }));
  } catch {
    // Storage full or disabled: content is still held in memory.
  }
}
export function clearBackup(id: string) {
  try {
    window.localStorage.removeItem(backupKey(id));
  } catch {}
}

export function useDocumentSave(documentId: string, initialVersion: number) {
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [error, setError] = useState<string | null>(null);

  const version = useRef(initialVersion); // last version confirmed by the server
  const pending = useRef<TiptapDoc | null>(null); // newest unsaved content
  const editSeq = useRef(0); // increments on every edit
  const inFlight = useRef(false);
  const blocked = useRef(false); // true during a conflict until the user decides
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => {});

  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), AUTOSAVE_DELAY_MS);
  }, []);

  // 1. Send the newest pending content (manual save, debounce, retry).
  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (inFlight.current || blocked.current || !pending.current) return;

    const content = pending.current;
    const seq = editSeq.current;
    inFlight.current = true;
    writeBackup(documentId, content, version.current);
    setStatus("saving");
    setError(null);

    try {
      const res = await fetch(`/api/documents/${documentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, baseVersion: version.current }),
      });
      const body = (await res.json().catch(() => ({}))) as { version?: number; error?: string };

      if (res.status === 409) {
        blocked.current = true;
        setStatus("conflict");
        setError(body.error ?? "This document changed since you loaded it.");
        return;
      }
      if (!res.ok || typeof body.version !== "number") throw new Error(body.error ?? `Save failed (${res.status}).`);

      version.current = body.version;
      if (editSeq.current === seq) {
        pending.current = null;
        clearBackup(documentId);
        setStatus("saved");
      } else {
        setStatus("unsaved"); // newer edits arrived while saving
        schedule();
      }
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Couldn’t reach the server.");
    } finally {
      inFlight.current = false;
    }
  }, [documentId, schedule]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  // 2. Called by the editor on every change.
  const onChange = useCallback(
    (content: TiptapDoc) => {
      pending.current = content;
      editSeq.current += 1;
      if (!blocked.current) {
        setStatus((s) => (s === "saving" ? s : "unsaved"));
        schedule();
      }
    },
    [schedule],
  );

  // 3. Conflict: keep my version by saving it on top of the latest server version.
  const overwrite = useCallback(async () => {
    const res = await fetch(`/api/documents/${documentId}`);
    const body = (await res.json().catch(() => ({}))) as { version?: number; error?: string };
    if (!res.ok || typeof body.version !== "number") {
      setError(body.error ?? "Couldn’t load the latest version.");
      return;
    }
    version.current = body.version;
    blocked.current = false;
    await flush();
  }, [documentId, flush]);

  // 4. Conflict: drop local changes and load the server copy.
  const discardAndReload = useCallback(() => {
    pending.current = null;
    clearBackup(documentId);
    window.location.reload();
  }, [documentId]);

  // 5. Safety nets: retry when back online, back up + warn before leaving with unsaved work.
  useEffect(() => {
    const onOnline = () => void flushRef.current();
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!pending.current && !inFlight.current) return;
      if (pending.current) writeBackup(documentId, pending.current, version.current);
      e.preventDefault();
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [documentId]);

  return { status, error, onChange, save: flush, overwrite, discardAndReload };
}
