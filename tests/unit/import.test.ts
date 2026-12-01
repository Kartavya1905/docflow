import { describe, expect, it } from "vitest";
import { MAX_IMPORT_BYTES, parseTextImport, textToTiptapDoc, titleFromFilename } from "@/lib/import";

const enc = new TextEncoder();
const file = (name: string, body: Uint8Array | string, type = "text/plain") => {
  const bytes = typeof body === "string" ? enc.encode(body) : body;
  return { name, type, size: bytes.byteLength, bytes };
};

describe("titleFromFilename", () => {
  it("strips the extension and path", () => {
    expect(titleFromFilename("C:\\notes\\Meeting notes.TXT")).toBe("Meeting notes");
  });
  it("collapses whitespace and falls back when empty", () => {
    expect(titleFromFilename("  a   b .txt")).toBe("a b");
    expect(titleFromFilename(".txt")).toBe("Imported document");
  });
  it("caps titles at 200 characters", () => {
    expect(titleFromFilename(`${"x".repeat(300)}.txt`)).toHaveLength(200);
  });
});

describe("textToTiptapDoc", () => {
  it("turns blank-line blocks into paragraphs and newlines into hard breaks", () => {
    expect(textToTiptapDoc("one\r\ntwo\r\n\r\nthree")).toEqual({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "one" }, { type: "hardBreak" }, { type: "text", text: "two" }] },
        { type: "paragraph", content: [{ type: "text", text: "three" }] },
      ],
    });
  });
  it("keeps HTML as literal text (never markup)", () => {
    const doc = textToTiptapDoc("<script>alert(1)</script><b>x</b>");
    expect(doc.content).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "<script>alert(1)</script><b>x</b>" }] },
    ]);
  });
  it("drops a BOM and control characters", () => {
    expect(textToTiptapDoc("\uFEFFa\u0007b").content[0]).toEqual({ type: "paragraph", content: [{ type: "text", text: "ab" }] });
  });
  it("returns one empty paragraph for whitespace-only text", () => {
    expect(textToTiptapDoc("\n\n  \n")).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
  });
});

describe("parseTextImport", () => {
  it("accepts a valid UTF-8 .txt file", () => {
    const result = parseTextImport(file("Plan.txt", "héllo wörld"));
    expect(result).toMatchObject({ ok: true, title: "Plan" });
  });
  it("accepts an empty MIME type (some browsers send none)", () => {
    expect(parseTextImport(file("a.txt", "hi", "")).ok).toBe(true);
  });
  it("rejects non-.txt extensions (415)", () => {
    expect(parseTextImport(file("a.md", "hi"))).toMatchObject({ ok: false, status: 415 });
  });
  it("rejects a .txt name with a non-text MIME type (415)", () => {
    expect(parseTextImport(file("a.txt", "hi", "text/html"))).toMatchObject({ ok: false, status: 415 });
  });
  it("rejects empty files (400)", () => {
    expect(parseTextImport(file("a.txt", ""))).toMatchObject({ ok: false, status: 400 });
  });
  it("rejects files over 1 MB (413) and accepts exactly 1 MB", () => {
    expect(parseTextImport(file("a.txt", new Uint8Array(MAX_IMPORT_BYTES + 1).fill(97)))).toMatchObject({ ok: false, status: 413 });
    expect(parseTextImport(file("a.txt", new Uint8Array(MAX_IMPORT_BYTES).fill(97))).ok).toBe(true);
  });
  it("rejects invalid UTF-8 (400)", () => {
    expect(parseTextImport(file("a.txt", new Uint8Array([0x66, 0xff, 0xfe])))).toMatchObject({
      ok: false,
      status: 400,
      error: expect.stringContaining("UTF-8"),
    });
  });
  it("rejects binary content with NUL bytes (400)", () => {
    expect(parseTextImport(file("a.txt", new Uint8Array([0x41, 0x00, 0x42])))).toMatchObject({ ok: false, status: 400 });
  });
});
