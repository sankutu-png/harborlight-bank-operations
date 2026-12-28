import { Link } from "@tanstack/react-router";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Transaction } from "@/lib/bank.schemas";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

import { KIND_LABELS, formatDate, isCredit } from "./ui";

export function TransactionsTable({
  transactions,
  showAccount = true,
}: {
  transactions: Transaction[];
  showAccount?: boolean;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          {showAccount ? <TableHead>Account</TableHead> : null}
          <TableHead>Type</TableHead>
          <TableHead className="hidden md:table-cell">Details</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead className="hidden text-right sm:table-cell">Balance after</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((tx) => {
          const credit = isCredit(tx.kind);
          const counterparty = tx.related_account_number
            ? `${credit ? "From" : "To"} ${tx.related_account_number}`
            : null;
          return (
            <TableRow key={tx.id}>
              <TableCell className="whitespace-nowrap text-muted-foreground">
                {formatDate(tx.created_at)}
              </TableCell>
              {showAccount ? (
                <TableCell>
                  <Link
                    to="/accounts/$accountId"
                    params={{ accountId: tx.account_id }}
                    className="font-mono text-sm text-primary underline-offset-4 hover:underline"
                  >
                    {tx.account_number}
                  </Link>
                </TableCell>
              ) : null}
              <TableCell>{KIND_LABELS[tx.kind] ?? tx.kind}</TableCell>
              <TableCell className="hidden max-w-xs truncate text-muted-foreground md:table-cell">
                {[counterparty, tx.note].filter(Boolean).join(" · ") || "—"}
              </TableCell>
              <TableCell
                className={cn(
                  "whitespace-nowrap text-right font-mono",
                  credit ? "text-success" : "text-destructive",
                )}
              >
                {credit ? "+" : "−"}
                {formatMoney(tx.amount_paise)}
              </TableCell>
              <TableCell className="hidden whitespace-nowrap text-right font-mono sm:table-cell">
                {formatMoney(tx.balance_after_paise)}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
