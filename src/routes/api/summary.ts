import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/summary")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { handleApi } = await import("@/lib/bank-api.server");
        const bank = await import("@/lib/bank.server");
        return handleApi(request, (db) => bank.getSummary(db));
      },
    },
  },
});
