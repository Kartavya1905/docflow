import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/safe-redirect";
import { shareRequestSchema, tiptapDocSchema, updateDocumentSchema } from "@/lib/schemas";

const doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "hi", marks: [{ type: "bold" }] }] }] };

describe("tiptapDocSchema", () => {
  it("accepts allow-listed nodes and marks", () => {
    expect(tiptapDocSchema.safeParse(doc).success).toBe(true);
  });
  it("rejects unknown node types", () => {
    expect(tiptapDocSchema.safeParse({ type: "doc", content: [{ type: "script" }] }).success).toBe(false);
  });
  it("rejects unknown marks", () => {
    const bad = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link" }] }] }] };
    expect(tiptapDocSchema.safeParse(bad).success).toBe(false);
  });
  it("rejects oversized documents", () => {
    const huge = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x".repeat(1_600_000) }] }] };
    expect(tiptapDocSchema.safeParse(huge).success).toBe(false);
  });
});

describe("updateDocumentSchema", () => {
  it("requires baseVersion when saving content", () => {
    expect(updateDocumentSchema.safeParse({ content: doc }).success).toBe(false);
    expect(updateDocumentSchema.safeParse({ content: doc, baseVersion: 3 }).success).toBe(true);
  });
  it("rejects empty bodies and blank titles; trims titles", () => {
    expect(updateDocumentSchema.safeParse({}).success).toBe(false);
    expect(updateDocumentSchema.safeParse({ title: "   " }).success).toBe(false);
    expect(updateDocumentSchema.parse({ title: "  Plan  " }).title).toBe("Plan");
  });
});

describe("shareRequestSchema", () => {
  it("normalizes email case and whitespace", () => {
    expect(shareRequestSchema.parse({ email: "  Bob@Example.COM " }).email).toBe("bob@example.com");
  });
  it("rejects invalid emails", () => {
    expect(shareRequestSchema.safeParse({ email: "not-an-email" }).success).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("allows local paths only", () => {
    expect(safeNextPath("/doc/1")).toBe("/doc/1");
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
    expect(safeNextPath("https://evil.example")).toBe("/dashboard");
    expect(safeNextPath("/\\evil.example")).toBe("/dashboard");
    expect(safeNextPath(null)).toBe("/dashboard");
  });
});
