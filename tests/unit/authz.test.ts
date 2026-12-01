import { describe, expect, it } from "vitest";
import { canEditContent, canManageSharing, canRename, checkShare, resolveRole } from "@/lib/authz";

const OWNER = "owner-id";
const EDITOR = "editor-id";
const STRANGER = "stranger-id";

describe("resolveRole", () => {
  it("gives the owner the owner role", () => {
    expect(resolveRole(OWNER, OWNER, false)).toBe("owner");
  });
  it("gives a shared user the editor role", () => {
    expect(resolveRole(OWNER, EDITOR, true)).toBe("editor");
  });
  it("gives an unshared user no access", () => {
    expect(resolveRole(OWNER, STRANGER, false)).toBeNull();
  });
});

describe("permissions by role", () => {
  it("owner can edit, rename and manage sharing", () => {
    expect([canEditContent("owner"), canRename("owner"), canManageSharing("owner")]).toEqual([true, true, true]);
  });
  it("shared editor can edit content but not rename or manage sharing", () => {
    expect([canEditContent("editor"), canRename("editor"), canManageSharing("editor")]).toEqual([true, false, false]);
  });
  it("no role can do nothing", () => {
    expect([canEditContent(null), canRename(null), canManageSharing(null)]).toEqual([false, false, false]);
  });
});

describe("checkShare", () => {
  const base = { role: "owner" as const, ownerId: OWNER, targetUserId: EDITOR, existingShareUserIds: [] as string[] };

  it("allows the owner to share with a new user", () => {
    expect(checkShare(base)).toEqual({ ok: true });
  });
  it("rejects a shared editor managing sharing (403)", () => {
    expect(checkShare({ ...base, role: "editor" })).toMatchObject({ ok: false, status: 403 });
  });
  it("rejects users without access (403)", () => {
    expect(checkShare({ ...base, role: null })).toMatchObject({ ok: false, status: 403 });
  });
  it("rejects an unknown email (404)", () => {
    expect(checkShare({ ...base, targetUserId: null })).toMatchObject({ ok: false, status: 404 });
  });
  it("prevents self-sharing (400)", () => {
    expect(checkShare({ ...base, targetUserId: OWNER })).toMatchObject({ ok: false, status: 400 });
  });
  it("prevents duplicate sharing (409)", () => {
    expect(checkShare({ ...base, existingShareUserIds: [EDITOR] })).toMatchObject({ ok: false, status: 409 });
  });
});
