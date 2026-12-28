import { createFileRoute } from "@tanstack/react-router";

import { accountInput } from "@/lib/bank.schemas";

export const Route = createFileRoute("/api/accounts/")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { handleApi } = await import("@/lib/bank-api.server");
        const bank = await import("@/lib/bank.server");
        const customerId = new URL(request.url).searchParams.get("customer_id") ?? undefined;
        return handleApi(request, (db) => bank.listAccounts(db, customerId));
      },
      POST: async ({ request }) => {
        const { handleApi, readBody } = await import("@/lib/bank-api.server");
        const bank = await import("@/lib/bank.server");
        return handleApi(
          request,
          async (db) => bank.openAccount(db, await readBody(request, accountInput)),
          201,
        );
      },
    },
  },
});
