import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/transactions")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { handleApi } = await import("@/lib/bank-api.server");
        const bank = await import("@/lib/bank.server");
        const accountId = new URL(request.url).searchParams.get("account_id") ?? undefined;
        return handleApi(request, (db) => bank.listTransactions(db, accountId));
      },
    },
  },
});
