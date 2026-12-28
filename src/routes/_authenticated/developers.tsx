import { createFileRoute } from "@tanstack/react-router";

import { PageHeader, Panel } from "@/components/bank/ui";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/developers")({
  head: () => ({
    meta: [
      { title: "API — Ledgerline" },
      { name: "description", content: "The REST API behind Ledgerline's bank operations." },
      { property: "og:title", content: "API — Ledgerline" },
      { property: "og:description", content: "The REST API behind Ledgerline's bank operations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Developers,
});

const ENDPOINTS = [
  { method: "GET", path: "/api/summary", about: "Totals for the overview" },
  { method: "GET", path: "/api/customers?search=", about: "List or search customers" },
  { method: "POST", path: "/api/customers", about: "Add a customer", body: '{ "full_name": "Asha Rao", "email": "asha@example.com", "phone": "…", "address": "…" }' },
  { method: "GET", path: "/api/accounts?customer_id=", about: "List accounts, optionally for one customer" },
  { method: "POST", path: "/api/accounts", about: "Open an account", body: '{ "customer_id": "<uuid>", "account_type": "savings" | "current" }' },
  { method: "GET", path: "/api/accounts/{id}", about: "One account with its transactions" },
  { method: "PATCH", path: "/api/accounts/{id}", about: "Freeze, unfreeze or close", body: '{ "status": "active" | "frozen" | "closed" }' },
  { method: "POST", path: "/api/accounts/{id}/deposit", about: "Deposit money", body: '{ "amount_paise": 50000, "note": "…" }' },
  { method: "POST", path: "/api/accounts/{id}/withdraw", about: "Withdraw money", body: '{ "amount_paise": 20000, "note": "…" }' },
  { method: "POST", path: "/api/transfers", about: "Move money between two accounts", body: '{ "from_account_id": "<uuid>", "to_account_id": "<uuid>", "amount_paise": 10000 }' },
  { method: "GET", path: "/api/transactions?account_id=", about: "Latest 100 transactions" },
];

function Developers() {
  return (
    <>
      <PageHeader
        title="API"
        description="Every screen in Ledgerline is also available as a JSON REST endpoint."
      />
      <Panel className="mb-6 space-y-2 p-6 text-sm text-muted-foreground">
        <p>
          Requests must come from a signed-in staff session; without one the API answers{" "}
          <code className="font-mono text-foreground">401</code>. Send bodies as{" "}
          <code className="font-mono text-foreground">application/json</code>.
        </p>
        <p>
          Amounts are whole paise (₹500.00 is <code className="font-mono text-foreground">50000</code>).
          Successful answers look like <code className="font-mono text-foreground">{'{ "data": … }'}</code>;
          refused ones like <code className="font-mono text-foreground">{'{ "error": "Insufficient funds" }'}</code>{" "}
          with status 400, 404 or 422.
        </p>
      </Panel>
      <Panel className="divide-y divide-border">
        {ENDPOINTS.map((e) => (
          <div key={e.method + e.path} className="grid gap-1.5 p-4 sm:grid-cols-[5rem_minmax(0,1fr)]">
            <div>
              <Badge variant={e.method === "GET" ? "secondary" : "default"} className="font-mono">
                {e.method}
              </Badge>
            </div>
            <div className="min-w-0">
              <p className="font-mono text-sm break-all">{e.path}</p>
              <p className="text-sm text-muted-foreground">{e.about}</p>
              {e.body ? (
                <pre className="mt-2 overflow-x-auto rounded-md bg-muted px-3 py-2 font-mono text-xs">
                  {e.body}
                </pre>
              ) : null}
            </div>
          </div>
        ))}
      </Panel>
    </>
  );
}
