import { SignInButton } from "@lovable.dev/lovable-auth-js";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { ArrowLeftRight, Landmark, ShieldCheck, Users } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { error?: string; error_description?: string } => {
    const error = s["error"];
    const description = s["error_description"];
    return {
      ...(typeof error === "string" ? { error } : {}),
      ...(typeof description === "string" ? { error_description: description } : {}),
    };
  },
  beforeLoad: ({ context }) => {
    if (context.session) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "Ledgerline — Bank management for branch staff" },
      {
        name: "description",
        content:
          "Ledgerline keeps customers, accounts, deposits, withdrawals and transfers in one ledger for bank staff.",
      },
      { property: "og:title", content: "Ledgerline — Bank management for branch staff" },
      {
        property: "og:description",
        content:
          "Ledgerline keeps customers, accounts, deposits, withdrawals and transfers in one ledger for bank staff.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  { icon: Users, text: "Customer records and their accounts in one place" },
  { icon: ArrowLeftRight, text: "Deposits, withdrawals and transfers that always balance" },
  { icon: ShieldCheck, text: "Open to invited staff only, with a full transaction trail" },
];

function Index() {
  const router = useRouter();
  const search = Route.useSearch();
  const [signInError, setSignInError] = useState<string | null>(null);
  const failed =
    signInError ?? (search.error ? (search.error_description ?? "Please try again.") : null);

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="flex flex-col justify-between gap-12 bg-sidebar px-8 py-10 text-sidebar-foreground sm:px-14 sm:py-14">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
            <Landmark className="size-5" aria-hidden />
          </span>
          <span className="font-display text-xl font-semibold">Ledgerline</span>
        </div>
        <div>
          <h1 className="max-w-xl font-display text-4xl font-semibold leading-tight text-balance sm:text-5xl">
            The branch ledger, kept exact to the last paisa.
          </h1>
          <ul className="mt-10 space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sidebar-foreground/85">
                <Icon className="mt-0.5 size-5 shrink-0 text-sidebar-primary" aria-hidden />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="font-mono text-xs uppercase tracking-widest text-sidebar-foreground/50">
          Bank management system
        </p>
      </section>

      <section className="flex items-center justify-center px-8 py-14">
        <div className="w-full max-w-sm">
          <h2 className="font-display text-3xl font-semibold tracking-tight">Staff sign in</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in to manage customers, accounts and transactions. Access is by invitation.
          </p>
          {failed ? (
            <p
              role="alert"
              className="mt-6 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
            >
              Sign-in didn't complete. {failed}
            </p>
          ) : null}
          <div className="mt-8">
            <SignInButton
              client={lovable.auth}
              callbackURL="/dashboard"
              errorCallbackURL="/"
              locale="en"
              onSignedIn={() => {
                void router.invalidate();
              }}
              onError={(error: unknown) =>
                setSignInError(error instanceof Error ? error.message : "Please try again.")
              }
            >
              <Button size="lg" className="w-full">
                {failed ? "Try signing in again" : "Sign in"}
              </Button>
            </SignInButton>
          </div>
        </div>
      </section>
    </main>
  );
}
