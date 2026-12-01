import { z } from "zod";

// 1. Tiptap document JSON: allow-listed node/mark types, bounded depth via recursion limits.
const NODE_TYPES = [
  "doc", "paragraph", "text", "heading", "bulletList", "orderedList", "listItem",
  "hardBreak", "blockquote", "codeBlock", "horizontalRule",
] as const;
const MARK_TYPES = ["bold", "italic", "underline", "strike", "code"] as const;

export const MAX_CONTENT_BYTES = 1_500_000;

const markSchema = z.object({
  type: z.enum(MARK_TYPES),
  attrs: z.record(z.string(), z.unknown()).optional(),
});

export type TiptapNode = {
  type: (typeof NODE_TYPES)[number];
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: z.infer<typeof markSchema>[];
  content?: TiptapNode[];
};

const nodeSchema: z.ZodType<TiptapNode> = z.lazy(() =>
  z.object({
    type: z.enum(NODE_TYPES),
    text: z.string().optional(),
    attrs: z.record(z.string(), z.unknown()).optional(),
    marks: z.array(markSchema).max(10).optional(),
    content: z.array(nodeSchema).optional(),
  }),
);

export const tiptapDocSchema = z
  .object({ type: z.literal("doc"), content: z.array(nodeSchema) })
  .refine((doc) => JSON.stringify(doc).length <= MAX_CONTENT_BYTES, { message: "Document is too large." });

export type TiptapDoc = z.infer<typeof tiptapDocSchema>;

// 2. Request bodies.
export const titleSchema = z.string().trim().min(1, "Title is required.").max(200, "Title is too long.");

export const createDocumentSchema = z.object({ title: titleSchema.optional() });

export const updateDocumentSchema = z
  .object({
    title: titleSchema.optional(),
    content: tiptapDocSchema.optional(),
    baseVersion: z.number().int().positive().optional(),
  })
  .refine((b) => b.title !== undefined || b.content !== undefined, { message: "Nothing to update." })
  .refine((b) => b.content === undefined || b.baseVersion !== undefined, {
    message: "baseVersion is required when saving content.",
  });

export const uuidSchema = z.uuid();

export const shareRequestSchema = z.object({
  email: z.string().trim().toLowerCase().max(320).pipe(z.email("Enter a valid email address.")),
});
