import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import { TransactionsTable } from "@/components/bank/transactions-table";
import { ListState, PageHeader, Panel } from "@/components/bank/ui";
import { lovable } from "@/integrations/lovable-client";
import { listTransactions } from "@/lib/bank.functions";

export const Route = createFileRoute("/_authenticated/transactions")({
  head: () => ({
    meta: [
      { title: "Transactions — Ledgerline" },
      { name: "description", content: "The latest deposits, withdrawals and transfers." },
      { property: "og:title", content: "Transactions — Ledgerline" },
      { property: "og:description", content: "The latest deposits, withdrawals and transfers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Transactions,
});

function Transactions() {
  const { data: session } = lovable.auth.useSession();
  const fetchTransactions = useServerFn(listTransactions);
  const transactions = useQuery({
    queryKey: ["transactions"],
    queryFn: () => fetchTransactions(),
    enabled: !!session,
  });
  const rows = transactions.data ?? [];

  return (
    <>
      <PageHeader
        title="Transactions"
        description="The 100 most recent movements across all accounts."
      />
      <Panel>
        <ListState
          isPending={transactions.isPending}
          isError={transactions.isError}
          isEmpty={rows.length === 0}
          emptyTitle="No transactions yet"
          emptyHint="Deposits, withdrawals and transfers appear here."
        >
          <TransactionsTable transactions={rows} />
        </ListState>
      </Panel>
    </>
  );
}
