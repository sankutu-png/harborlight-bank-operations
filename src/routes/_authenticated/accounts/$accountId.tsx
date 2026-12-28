import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownToLine, ArrowLeft, ArrowLeftRight, ArrowUpFromLine } from "lucide-react";
import { toast } from "sonner";

import { MoveMoneyDialog, TransferDialog } from "@/components/bank/dialogs";
import { TransactionsTable } from "@/components/bank/transactions-table";
import { ListState, Panel, StatusBadge, formatDate } from "@/components/bank/ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";
import { getAccount, setAccountStatus } from "@/lib/bank.functions";
import type { AccountStatus } from "@/lib/bank.schemas";
import { formatMoney } from "@/lib/money";

export const Route = createFileRoute("/_authenticated/accounts/$accountId")({
  head: () => ({
    meta: [
      { title: "Account — Ledgerline" },
      { name: "description", content: "Balance, status and transaction history of one account." },
      { property: "og:title", content: "Account — Ledgerline" },
      {
        property: "og:description",
        content: "Balance, status and transaction history of one account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { accountId } = Route.useParams();
  const { data: session } = lovable.auth.useSession();
  const queryClient = useQueryClient();
  const fetchAccount = useServerFn(getAccount);
  const query = useQuery({
    queryKey: ["account", accountId],
    queryFn: () => fetchAccount({ data: { id: accountId } }),
    enabled: !!session,
  });
  const changeStatus = useServerFn(setAccountStatus);
  const statusMutation = useMutation({
    mutationFn: async (status: AccountStatus) => {
      const result = await changeStatus({ data: { id: accountId, status } });
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    onSuccess: async (account) => {
      await queryClient.invalidateQueries();
      toast.success(`Account is now ${account.status}`);
    },
    onError: (error) => toast.error(error.message),
  });

  const account = query.data?.account;
  const transactions = query.data?.transactions ?? [];
  const active = account?.status === "active";

  return (
    <>
      <Link
        to="/accounts"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All accounts
      </Link>

      {query.isPending ? (
        <Panel>
          <ListState isPending isError={false} isEmpty={false} emptyTitle="">
            {null}
          </ListState>
        </Panel>
      ) : query.isError ? (
        <p role="alert" className="text-sm text-destructive">
          This account couldn't be loaded. Refresh the page to try again.
        </p>
      ) : !account ? (
        <Panel className="px-6 py-12 text-center">
          <h1 className="font-display text-2xl font-semibold">Account not found</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            It may have been mistyped. Go back to the list of accounts to find it.
          </p>
        </Panel>
      ) : (
        <>
          <Panel className="p-6">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-mono text-2xl font-medium tracking-tight">
                    {account.account_number}
                  </h1>
                  <StatusBadge status={account.status} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {account.customer_name} · <span className="capitalize">{account.account_type}</span>{" "}
                  account · opened {formatDate(account.created_at)}
                </p>
                <p className="mt-5 text-sm text-muted-foreground">Balance</p>
                <p className="font-mono text-4xl font-medium tracking-tight" data-testid="balance">
                  {formatMoney(account.balance_paise)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {active ? (
                  <>
                    <MoveMoneyDialog
                      account={account}
                      kind="deposit"
                      trigger={
                        <Button>
                          <ArrowDownToLine aria-hidden />
                          Deposit
                        </Button>
                      }
                    />
                    <MoveMoneyDialog
                      account={account}
                      kind="withdrawal"
                      trigger={
                        <Button variant="outline">
                          <ArrowUpFromLine aria-hidden />
                          Withdraw
                        </Button>
                      }
                    />
                    <TransferDialog
                      fromAccountId={account.id}
                      trigger={
                        <Button variant="outline">
                          <ArrowLeftRight aria-hidden />
                          Transfer
                        </Button>
                      }
                    />
                  </>
                ) : null}
                {account.status !== "closed" ? (
                  <>
                    <Button
                      variant="outline"
                      disabled={statusMutation.isPending}
                      onClick={() => statusMutation.mutate(active ? "frozen" : "active")}
                    >
                      {active ? "Freeze" : "Unfreeze"}
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive" disabled={statusMutation.isPending}>
                          Close account
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Close account {account.account_number}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            A closed account can't be reopened, and it can only be closed once its
                            balance is zero.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Keep open</AlertDialogCancel>
                          <AlertDialogAction onClick={() => statusMutation.mutate("closed")}>
                            Close account
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </>
                ) : null}
              </div>
            </div>
          </Panel>

          <h2 className="mt-10 mb-3 font-display text-xl font-semibold">Transactions</h2>
          <Panel>
            <ListState
              isPending={false}
              isError={false}
              isEmpty={transactions.length === 0}
              emptyTitle="No transactions on this account yet"
            >
              <TransactionsTable transactions={transactions} showAccount={false} />
            </ListState>
          </Panel>
        </>
      )}
    </>
  );
}
