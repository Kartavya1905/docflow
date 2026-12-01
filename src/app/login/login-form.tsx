"use client";

import { useActionState, useRef } from "react";
import { Loader2 } from "lucide-react";
import { signIn, type LoginState } from "./actions";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/demo-accounts";

const initialState: LoginState = { error: null };

export function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(signIn, initialState);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // Fill the form with a demo account (reviewers need no sign-up).
  const fillDemo = (email: string) => {
    if (emailRef.current) emailRef.current.value = email;
    if (passwordRef.current) passwordRef.current.value = DEMO_PASSWORD;
    passwordRef.current?.focus();
  };

  return (
    <div className="space-y-6">
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <div className="space-y-1.5">
          <label htmlFor="email" className="text-sm font-medium text-slate-700">Email</label>
          <input
            ref={emailRef} id="email" name="email" type="email" autoComplete="email" required
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="password" className="text-sm font-medium text-slate-700">Password</label>
          <input
            ref={passwordRef} id="password" name="password" type="password" autoComplete="current-password" required
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
        {state.error && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
        )}
        <button
          type="submit" disabled={pending}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <section aria-labelledby="demo-heading" className="rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h2 id="demo-heading" className="text-sm font-semibold text-slate-800">Demo accounts</h2>
        <p className="mt-1 text-xs text-slate-500">
          Password for all: <code className="rounded bg-white px-1 py-0.5 text-slate-700">{DEMO_PASSWORD}</code>
        </p>
        <ul className="mt-3 space-y-2">
          {DEMO_ACCOUNTS.map((account) => (
            <li key={account.email} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm text-slate-800">{account.email}</p>
                <p className="truncate text-xs text-slate-500">{account.role}</p>
              </div>
              <button
                type="button" onClick={() => fillDemo(account.email)}
                className="shrink-0 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600"
                aria-label={`Use demo account ${account.email}`}
              >
                Use
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
