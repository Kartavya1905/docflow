import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { listDocuments } from "@/lib/documents";
import { DocumentList } from "@/components/document-list";
import { ImportButton } from "@/components/import-button";

export const metadata: Metadata = { title: "Documents · DocFlow" };

export default async function DashboardPage() {
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login");
  const { owned, shared } = await listDocuments(supabase, user.id);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Documents</h1>
          <p className="mt-1 text-sm text-slate-500">Create a document or reopen one you own or that was shared with you.</p>
        </div>
        <ImportButton />
      </header>
      <DocumentList
        id="my-docs" heading="My documents" documents={owned} showOwner={false}
        emptyText="No documents yet. Use “New document” to start writing."
      />
      <DocumentList
        id="shared-docs" heading="Shared with me" documents={shared} showOwner
        emptyText="Nothing has been shared with you yet."
      />
    </div>
  );
}
