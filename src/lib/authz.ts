// Pure authorization rules shared by route handlers and tests.
// Postgres RLS + triggers enforce the same rules as a second layer.

export type DocumentRole = "owner" | "editor";

/** Role of `userId` on a document, or null when they have no access. */
export function resolveRole(ownerId: string, userId: string, isSharedWithUser: boolean): DocumentRole | null {
  if (ownerId === userId) return "owner";
  return isSharedWithUser ? "editor" : null;
}

export const canEditContent = (role: DocumentRole | null): boolean => role === "owner" || role === "editor";
export const canRename = (role: DocumentRole | null): boolean => role === "owner";
export const canManageSharing = (role: DocumentRole | null): boolean => role === "owner";

export type ShareCheck =
  | { ok: true }
  | { ok: false; status: 400 | 403 | 404 | 409; error: string };

/** Validates a share request before it reaches the database. */
export function checkShare(input: {
  role: DocumentRole | null;
  ownerId: string;
  targetUserId: string | null;
  existingShareUserIds: readonly string[];
}): ShareCheck {
  if (!canManageSharing(input.role)) return { ok: false, status: 403, error: "Only the owner can share this document." };
  if (!input.targetUserId) return { ok: false, status: 404, error: "No DocFlow user has that email." };
  if (input.targetUserId === input.ownerId) return { ok: false, status: 400, error: "You already own this document." };
  if (input.existingShareUserIds.includes(input.targetUserId)) {
    return { ok: false, status: 409, error: "This document is already shared with that user." };
  }
  return { ok: true };
}
