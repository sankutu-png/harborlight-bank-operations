import { createFileRoute } from "@tanstack/react-router";

import { customerInput } from "@/lib/bank.schemas";

export const Route = createFileRoute("/api/customers/")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { handleApi } = await import("@/lib/bank-api.server");
        const bank = await import("@/lib/bank.server");
        const search = new URL(request.url).searchParams.get("search") ?? undefined;
        return handleApi(request, (db) => bank.listCustomers(db, search));
      },
      POST: async ({ request }) => {
        const { handleApi, readBody } = await import("@/lib/bank-api.server");
        const bank = await import("@/lib/bank.server");
        return handleApi(
          request,
          async (db) => bank.createCustomer(db, await readBody(request, customerInput)),
          201,
        );
      },
    },
  },
});
