import { NextResponse } from "next/server";
import type { z } from "zod";
import { getSessionUser } from "@/lib/supabase/server";

// Small helpers so every route handler answers errors the same way.

export function jsonError(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

/** Authenticated route context, or a 401 response to return directly. */
export async function requireUser() {
  const session = await getSessionUser();
  if (!session.user) return { ok: false as const, response: jsonError(401, "Sign in to continue.") };
  return { ok: true as const, supabase: session.supabase, user: session.user };
}

/** Parses a JSON body with a Zod schema; returns data or a 400 response. */
export async function parseJson<T extends z.ZodType>(request: Request, schema: T) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { ok: false as const, response: jsonError(400, "Request body must be valid JSON.") };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return { ok: false as const, response: jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.") };
  }
  return { ok: true as const, data: parsed.data as z.infer<T> };
}

/** Maps Postgres/PostgREST error codes raised by RLS, triggers and constraints. */
export function dbErrorResponse(error: { code?: string; message?: string }) {
  switch (error.code) {
    case "42501":
      return jsonError(403, "You do not have permission to do that.");
    case "23505":
      return jsonError(409, "That already exists.");
    case "23514":
      return jsonError(400, error.message?.includes("owner") ? "You already own this document." : "Invalid value.");
    default:
      console.error("Database error", error);
      return jsonError(500, "Something went wrong. Please try again.");
  }
}
