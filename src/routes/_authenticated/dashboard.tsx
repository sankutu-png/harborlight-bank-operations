import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftRight, Plus, UserPlus } from "lucide-react";

import { NewCustomerDialog, OpenAccountDialog, TransferDialog } from "@/components/bank/dialogs";
import { TransactionsTable } from "@/components/bank/transactions-table";
import { ListState, PageHeader, Panel } from "@/components/bank/ui";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { lovable } from "@/integrations/lovable-client";
import { getSummary, listTransactions } from "@/lib/bank.functions";
import { formatMoney } from "@/lib/money";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Overview — Ledgerline" },
      { name: "description", content: "Totals and recent activity across the bank." },
      { property: "og:title", content: "Overview — Ledgerline" },
      { property: "og:description", content: "Totals and recent activity across the bank." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { data: session } = lovable.auth.useSession();
  const fetchSummary = useServerFn(getSummary);
  const fetchTransactions = useServerFn(listTransactions);
  const summary = useQuery({
    queryKey: ["summary"],
    queryFn: () => fetchSummary(),
    enabled: !!session,
  });
  const transactions = useQuery({
    queryKey: ["transactions"],
    queryFn: () => fetchTransactions(),
    enabled: !!session,
  });
  const s = summary.data;
  const stats = [
    { label: "Total deposits held", value: s ? formatMoney(s.total_balance_paise) : null, wide: true },
    { label: "Customers", value: s ? String(s.customers) : null },
    { label: "Open accounts", value: s ? String(s.accounts) : null },
    { label: "Deposited, last 30 days", value: s ? formatMoney(s.deposits_30d_paise) : null },
    { label: "Withdrawn, last 30 days", value: s ? formatMoney(s.withdrawals_30d_paise) : null },
  ];
  const recent = (transactions.data ?? []).slice(0, 8);

  return (
    <>
      <PageHeader
        title="Overview"
        description="Where the bank stands right now."
        actions={
          <>
            <NewCustomerDialog
              trigger={
                <Button variant="outline">
                  <UserPlus aria-hidden />
                  New customer
                </Button>
              }
            />
            <OpenAccountDialog
              trigger={
                <Button variant="outline">
                  <Plus aria-hidden />
                  Open account
                </Button>
              }
            />
            <TransferDialog
              trigger={
                <Button>
                  <ArrowLeftRight aria-hidden />
                  Transfer
                </Button>
              }
            />
          </>
        }
      />

      {summary.isError ? (
        <p role="alert" className="mb-6 text-sm text-destructive">
          The totals couldn't be loaded. Refresh the page to try again.
        </p>
      ) : null}
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Panel
            key={stat.label}
            className={
              stat.wide
                ? "border-primary bg-primary p-5 text-primary-foreground sm:col-span-2 lg:col-span-4"
                : "p-5"
            }
          >
            <dt className={stat.wide ? "text-sm text-primary-foreground/75" : "text-sm text-muted-foreground"}>
              {stat.label}
            </dt>
            <dd
              className={
                stat.wide
                  ? "mt-2 font-mono text-4xl font-medium tracking-tight"
                  : "mt-2 font-mono text-2xl font-medium tracking-tight"
              }
            >
              {stat.value ?? <Skeleton className="h-8 w-28 bg-muted-foreground/20" />}
            </dd>
          </Panel>
        ))}
      </dl>

      <div className="mt-10 mb-3 flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">Recent transactions</h2>
        <Link to="/transactions" className="text-sm text-primary underline-offset-4 hover:underline">
          View all
        </Link>
      </div>
      <Panel>
        <ListState
          isPending={transactions.isPending}
          isError={transactions.isError}
          isEmpty={recent.length === 0}
          emptyTitle="No transactions yet"
          emptyHint="Add a customer, open an account and make the first deposit."
        >
          <TransactionsTable transactions={recent} />
        </ListState>
      </Panel>
    </>
  );
}
