import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftRight, Plus } from "lucide-react";

import { OpenAccountDialog, TransferDialog } from "@/components/bank/dialogs";
import { ListState, PageHeader, Panel, StatusBadge } from "@/components/bank/ui";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { lovable } from "@/integrations/lovable-client";
import { listAccounts } from "@/lib/bank.functions";
import { formatMoney } from "@/lib/money";

export const Route = createFileRoute("/_authenticated/accounts/")({
  head: () => ({
    meta: [
      { title: "Accounts — Ledgerline" },
      { name: "description", content: "All bank accounts with their balances and status." },
      { property: "og:title", content: "Accounts — Ledgerline" },
      { property: "og:description", content: "All bank accounts with their balances and status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Accounts,
});

function Accounts() {
  const { data: session } = lovable.auth.useSession();
  const fetchAccounts = useServerFn(listAccounts);
  const accounts = useQuery({
    queryKey: ["accounts"],
    queryFn: () => fetchAccounts(),
    enabled: !!session,
  });
  const rows = accounts.data ?? [];

  return (
    <>
      <PageHeader
        title="Accounts"
        description="Open an account to deposit, withdraw or transfer."
        actions={
          <>
            <TransferDialog
              trigger={
                <Button variant="outline">
                  <ArrowLeftRight aria-hidden />
                  Transfer
                </Button>
              }
            />
            <OpenAccountDialog
              trigger={
                <Button>
                  <Plus aria-hidden />
                  Open account
                </Button>
              }
            />
          </>
        }
      />
      <Panel>
        <ListState
          isPending={accounts.isPending}
          isError={accounts.isError}
          isEmpty={rows.length === 0}
          emptyTitle="No accounts yet"
          emptyHint="Open the first account for one of your customers."
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account no.</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden sm:table-cell">Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => (
                <TableRow key={a.id}>
                  <TableCell>
                    <Link
                      to="/accounts/$accountId"
                      params={{ accountId: a.id }}
                      className="font-mono text-primary underline-offset-4 hover:underline"
                    >
                      {a.account_number}
                    </Link>
                  </TableCell>
                  <TableCell className="font-medium">{a.customer_name}</TableCell>
                  <TableCell className="hidden capitalize text-muted-foreground sm:table-cell">
                    {a.account_type}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={a.status} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right font-mono">
                    {formatMoney(a.balance_paise)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ListState>
      </Panel>
    </>
  );
}
