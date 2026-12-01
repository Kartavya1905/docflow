import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { LoginForm } from "./login-form";
import { safeNextPath } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Sign in · DocFlow" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-blue-600 text-white">
            <FileText className="size-5" aria-hidden />
          </span>
          <span className="text-lg font-semibold text-slate-900">DocFlow</span>
        </div>
        <h1 className="text-xl font-semibold text-slate-900">Sign in</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">Write, save and share documents.</p>
        <LoginForm next={safeNextPath(next)} />
      </div>
    </main>
  );
}
