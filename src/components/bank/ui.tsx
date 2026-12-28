import { format } from "date-fns";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-lg border border-border bg-card shadow-card", className)}>
      {children}
    </div>
  );
}

/** Shows the loading, failed and empty states of a list where its data would appear. */
export function ListState({
  isPending,
  isError,
  isEmpty,
  emptyTitle,
  emptyHint,
  children,
}: {
  isPending: boolean;
  isError: boolean;
  isEmpty: boolean;
  emptyTitle: string;
  emptyHint?: string;
  children: ReactNode;
}) {
  if (isPending) {
    return (
      <div className="space-y-3 p-6" aria-busy="true">
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-5 w-1/2" />
      </div>
    );
  }
  if (isError) {
    return (
      <p role="alert" className="p-6 text-sm text-destructive">
        This couldn't be loaded. Refresh the page to try again.
      </p>
    );
  }
  if (isEmpty) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="font-medium text-foreground">{emptyTitle}</p>
        {emptyHint ? <p className="mt-1 text-sm text-muted-foreground">{emptyHint}</p> : null}
      </div>
    );
  }
  return <>{children}</>;
}

const STATUS_STYLES: Record<string, string> = {
  active: "border-success/30 bg-success/10 text-success",
  frozen: "border-brass/50 bg-brass/15 text-accent-foreground",
  closed: "border-border bg-muted text-muted-foreground",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("capitalize", STATUS_STYLES[status])}>
      {status}
    </Badge>
  );
}

export const KIND_LABELS: Record<string, string> = {
  deposit: "Deposit",
  withdrawal: "Withdrawal",
  transfer_in: "Transfer in",
  transfer_out: "Transfer out",
};

export function isCredit(kind: string) {
  return kind === "deposit" || kind === "transfer_in";
}

export function formatDate(iso: string) {
  return format(new Date(iso), "dd MMM yyyy, HH:mm");
}
