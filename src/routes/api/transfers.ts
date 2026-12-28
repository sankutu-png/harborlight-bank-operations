import { createFileRoute } from "@tanstack/react-router";

import { transferInput } from "@/lib/bank.schemas";

export const Route = createFileRoute("/api/transfers")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleApi, readBody } = await import("@/lib/bank-api.server");
        const bank = await import("@/lib/bank.server");
        return handleApi(
          request,
          async (db) => {
            const body = await readBody(request, transferInput);
            return bank.transfer(
              db,
              body.from_account_id,
              body.to_account_id,
              body.amount_paise,
              body.note,
            );
          },
          201,
        );
      },
    },
  },
});
