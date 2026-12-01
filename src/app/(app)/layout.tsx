import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText, LogOut } from "lucide-react";
import { getSessionUser } from "@/lib/supabase/server";
import { signOut } from "@/app/login/actions";
import { NewDocumentButton } from "@/components/new-document-button";

// Authenticated workspace shell: sidebar on desktop, compact top bar on mobile.
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { user } = await getSessionUser();
  if (!user) redirect("/login");

  const signOutButton = (
    <form action={signOut}>
      <button
        className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
        aria-label="Sign out"
      >
        <LogOut className="size-4" aria-hidden />
        <span className="hidden md:inline">Sign out</span>
      </button>
    </form>
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 md:flex-row">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:shadow">
        Skip to content
      </a>

      <aside className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 md:sticky md:top-0 md:h-screen md:w-60 md:flex-col md:items-stretch md:justify-start md:border-b-0 md:border-r md:px-3 md:py-4">
        <Link href="/dashboard" className="flex items-center gap-2 rounded-md px-2 py-1 focus-visible:outline-2 focus-visible:outline-blue-600">
          <span className="flex size-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <FileText className="size-4" aria-hidden />
          </span>
          <span className="font-semibold text-slate-900">DocFlow</span>
        </Link>

        <div className="flex items-center gap-2 md:mt-6 md:flex-col md:items-stretch">
          <NewDocumentButton />
          <nav aria-label="Main" className="hidden md:mt-4 md:block">
            <Link href="/dashboard" className="flex items-center gap-2 rounded-md bg-blue-50 px-2 py-1.5 text-sm font-medium text-blue-700">
              <FileText className="size-4" aria-hidden /> Documents
            </Link>
          </nav>
          <div className="md:hidden">{signOutButton}</div>
        </div>

        <div className="mt-auto hidden border-t border-slate-200 pt-3 md:block">
          <p className="truncate px-2 text-xs text-slate-500" title={user.email}>{user.email}</p>
          <div className="mt-1">{signOutButton}</div>
        </div>
      </aside>

      <main id="main" className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
