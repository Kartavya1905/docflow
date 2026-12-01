import { cache } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { getDocument } from "@/lib/documents";
import { uuidSchema } from "@/lib/schemas";
import { DocumentEditor } from "@/components/editor/document-editor";

// One access-checked load per request, shared by metadata and the page.
const load = cache(async (id: string) => {
  if (!uuidSchema.safeParse(id).success) return { signedIn: true, doc: null };
  const { supabase, user } = await getSessionUser();
  if (!user) return { signedIn: false, doc: null };
  return { signedIn: true, doc: await getDocument(supabase, id, user.id) };
});

export async function generateMetadata({ params }: PageProps<"/doc/[id]">): Promise<Metadata> {
  const { doc } = await load((await params).id);
  return { title: doc ? `${doc.title} · DocFlow` : "Document not found · DocFlow" };
}

// Missing and forbidden documents both 404.
export default async function DocumentPage({ params }: PageProps<"/doc/[id]">) {
  const { signedIn, doc } = await load((await params).id);
  if (!signedIn) redirect("/login");
  if (!doc) notFound();
  // key: remount the editor if navigation lands on another document.
  return <DocumentEditor key={doc.id} doc={doc} />;
}
