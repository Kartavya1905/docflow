import { z } from "zod";

// Public Supabase settings, validated once. Inlined at build time by Next.js.
const schema = z.object({
  url: z.url(),
  key: z.string().min(1),
});

export const publicEnv = schema.parse({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});
