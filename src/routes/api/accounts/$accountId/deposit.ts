import { createFileRoute } from "@tanstack/react-router";

import { moveMoneyInput } from "@/lib/bank.schemas";

export const Route = createFileRoute("/api/accounts/$accountId/deposit")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const { handleApi, readBody } = await import("@/lib/bank-api.server");
        const bank = await import("@/lib/bank.server");
        return handleApi(
          request,
          async (db) => {
            const body = await readBody(request, moveMoneyInput);
            return bank.moveMoney(db, params.accountId, "deposit", body.amount_paise, body.note);
          },
          201,
        );
      },
    },
  },
});
