import Link from "next/link";
import { FileText } from "lucide-react";
import type { DocumentSummary } from "@/lib/documents";
import { LocalTime } from "@/components/local-time";

type Props = {
  id: string;
  heading: string;
  documents: DocumentSummary[];
  emptyText: string;
  showOwner: boolean;
};

// One dashboard section: a table on desktop, stacked rows on mobile.
export function DocumentList({ id, heading, documents, emptyText, showOwner }: Props) {
  return (
    <section aria-labelledby={id} className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h2 id={id} className="text-sm font-semibold text-slate-900">{heading}</h2>
        <span className="text-xs text-slate-500">{documents.length}</span>
      </div>

      {documents.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-slate-500">{emptyText}</p>
      ) : (
        <table className="w-full text-left text-sm">
          <thead className="sr-only md:not-sr-only">
            <tr className="text-xs uppercase tracking-wide text-slate-500">
              <th scope="col" className="px-4 py-2 font-medium">Title</th>
              <th scope="col" className="hidden px-4 py-2 font-medium md:table-cell">Owner</th>
              <th scope="col" className="hidden px-4 py-2 font-medium md:table-cell">Last updated</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((doc) => (
              <tr key={doc.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link href={`/doc/${doc.id}`} prefetch={false} className="flex items-center gap-2 font-medium text-slate-900 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600">
                    <FileText className="size-4 shrink-0 text-blue-600" aria-hidden />
                    <span className="truncate">{doc.title}</span>
                  </Link>
                  <p className="mt-0.5 pl-6 text-xs text-slate-500 md:hidden">
                    {showOwner ? `${doc.owner.displayName} · ` : ""}<LocalTime iso={doc.updatedAt} />
                  </p>
                </td>
                <td className="hidden px-4 py-3 text-slate-600 md:table-cell">
                  {showOwner ? <span title={doc.owner.email}>{doc.owner.displayName}</span> : "You"}
                </td>
                <td className="hidden whitespace-nowrap px-4 py-3 text-slate-600 md:table-cell">
                  <LocalTime iso={doc.updatedAt} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
