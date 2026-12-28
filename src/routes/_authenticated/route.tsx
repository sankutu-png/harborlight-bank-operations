import { ManageAccountButton, SignOutButton } from "@lovable.dev/lovable-auth-js";
import { Link, Outlet, createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  Code2,
  Landmark,
  LayoutDashboard,
  LogOut,
  UserCog,
  Users,
  WalletCards,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";

// Signed-in staff only. The pages' data is checked again on the server.
export const Route = createFileRoute("/_authenticated")({
  beforeLoad: ({ context }) => {
    if (!context.session) throw redirect({ to: "/" });
  },
  component: StaffLayout,
});

const NAV = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/accounts", label: "Accounts", icon: WalletCards },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/developers", label: "API", icon: Code2 },
] as const;

function StaffLayout() {
  const router = useRouter();
  const { data: session } = lovable.auth.useSession();
  const user = session?.user;
  const displayName = user?.name ?? user?.email ?? "Staff";

  return (
    <div className="min-h-screen md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="flex flex-col bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:h-screen">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <span className="flex size-8 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
            <Landmark className="size-4" aria-hidden />
          </span>
          <span className="font-display text-lg font-semibold">Ledgerline</span>
        </div>
        <nav
          aria-label="Main"
          className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:overflow-visible"
        >
          {NAV.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              activeProps={{
                className: "bg-sidebar-accent text-sidebar-accent-foreground font-medium",
              }}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
        <div className="hidden border-t border-sidebar-border p-3 md:block">
          <div className="flex items-center gap-2.5 px-2 py-2">
            <Avatar className="size-8">
              {user?.image ? <AvatarImage src={user.image} alt="" /> : null}
              <AvatarFallback className="bg-sidebar-accent text-xs text-sidebar-accent-foreground">
                {displayName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span className="min-w-0 truncate text-sm">{displayName}</span>
          </div>
          <AccountControls onSignedOut={() => void router.invalidate()} />
        </div>
      </aside>

      <div className="min-w-0">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2 md:hidden">
          <span className="min-w-0 truncate text-sm text-muted-foreground">{displayName}</span>
          <AccountControls compact onSignedOut={() => void router.invalidate()} />
        </div>
        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function AccountControls({ compact, onSignedOut }: { compact?: boolean; onSignedOut: () => void }) {
  const style = compact
    ? "h-8 px-2 text-xs"
    : "w-full justify-start text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
  return (
    <div className={compact ? "flex shrink-0 gap-1" : "mt-1 space-y-0.5"}>
      <ManageAccountButton client={lovable.auth} locale="en">
        <Button variant="ghost" size="sm" className={style}>
          <UserCog aria-hidden />
          Manage account
        </Button>
      </ManageAccountButton>
      <SignOutButton client={lovable.auth} callbackURL="/" onSignedOut={onSignedOut}>
        <Button variant="ghost" size="sm" className={style}>
          <LogOut aria-hidden />
          Sign out
        </Button>
      </SignOutButton>
    </div>
  );
}
