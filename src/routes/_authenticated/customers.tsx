import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Search, UserPlus } from "lucide-react";

import { NewCustomerDialog, OpenAccountDialog } from "@/components/bank/dialogs";
import { ListState, PageHeader, Panel, formatDate } from "@/components/bank/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { lovable } from "@/integrations/lovable-client";
import { listCustomers } from "@/lib/bank.functions";

export const Route = createFileRoute("/_authenticated/customers")({
  validateSearch: (s: Record<string, unknown>): { q?: string } => {
    const q = s["q"];
    return typeof q === "string" && q ? { q: q.slice(0, 100) } : {};
  },
  head: () => ({
    meta: [
      { title: "Customers — Ledgerline" },
      { name: "description", content: "Find, add and manage the bank's customers." },
      { property: "og:title", content: "Customers — Ledgerline" },
      { property: "og:description", content: "Find, add and manage the bank's customers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Customers,
});

function Customers() {
  const { q = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: session } = lovable.auth.useSession();
  const fetchCustomers = useServerFn(listCustomers);
  const customers = useQuery({
    queryKey: ["customers", q],
    queryFn: () => fetchCustomers({ data: q ? { search: q } : {} }),
    enabled: !!session,
    placeholderData: keepPreviousData,
  });
  const rows = customers.data ?? [];

  return (
    <>
      <PageHeader
        title="Customers"
        description="Everyone who banks with you."
        actions={
          <NewCustomerDialog
            trigger={
              <Button>
                <UserPlus aria-hidden />
                New customer
              </Button>
            }
          />
        }
      />
      <div className="relative mb-4 max-w-sm">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          aria-label="Search customers"
          placeholder="Search by name, email or phone"
          className="bg-card pl-9"
          value={q}
          onChange={(e) =>
            void navigate({
              to: ".",
              search: e.target.value ? { q: e.target.value } : {},
              replace: true,
            })
          }
        />
      </div>
      <Panel>
        <ListState
          isPending={customers.isPending}
          isError={customers.isError}
          isEmpty={rows.length === 0}
          emptyTitle={q ? "No customers match that search" : "No customers yet"}
          {...(q ? {} : { emptyHint: "Add your first customer to open an account for them." })}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="hidden sm:table-cell">Phone</TableHead>
                <TableHead className="hidden lg:table-cell">Added</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.full_name}</TableCell>
                  <TableCell className="text-muted-foreground">{c.email ?? "—"}</TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">
                    {c.phone ?? "—"}
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">
                    {formatDate(c.created_at)}
                  </TableCell>
                  <TableCell className="text-right">
                    <OpenAccountDialog
                      customerId={c.id}
                      trigger={
                        <Button variant="outline" size="sm" aria-label={`Open account for ${c.full_name}`}>
                          <Plus aria-hidden />
                          Open account
                        </Button>
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ListState>
      </Panel>
    </>
  );
}
