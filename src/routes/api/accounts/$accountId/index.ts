import { createFileRoute } from "@tanstack/react-router";

import { statusInput } from "@/lib/bank.schemas";

export const Route = createFileRoute("/api/accounts/$accountId/")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { handleApi } = await import("@/lib/bank-api.server");
        const bank = await import("@/lib/bank.server");
        return handleApi(request, async (db) => {
          const account = await bank.getAccount(db, params.accountId);
          if (!account) throw new bank.BankError("Account not found", 404);
          return { account, transactions: await bank.listTransactions(db, account.id) };
        });
      },
      PATCH: async ({ request, params }) => {
        const { handleApi, readBody } = await import("@/lib/bank-api.server");
        const bank = await import("@/lib/bank.server");
        return handleApi(request, async (db) => {
          const { status } = await readBody(request, statusInput);
          return bank.setAccountStatus(db, params.accountId, status);
        });
      },
    },
  },
});
