import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { lovable } from "@/integrations/lovable-client";
import {
  createCustomer,
  listAccounts,
  listCustomers,
  makeTransfer,
  moveMoney,
  openAccount,
} from "@/lib/bank.functions";
import type { Account, Result } from "@/lib/bank.schemas";
import { formatMoney, toPaise } from "@/lib/money";

/** Runs a write and throws its refusal, so useMutation reports it as an error. */
async function unwrap<T>(result: Promise<Result<T>>): Promise<T> {
  const r = await result;
  if (!r.ok) throw new Error(r.error);
  return r.data;
}

function FormDialog({
  trigger,
  title,
  description,
  submitLabel,
  pending,
  error,
  open,
  onOpenChange,
  onSubmit,
  children,
}: {
  trigger: ReactNode;
  title: string;
  description?: string;
  submitLabel: string;
  pending: boolean;
  error: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            onSubmit();
          }}
          className="space-y-4"
        >
          <DialogHeader>
            <DialogTitle className="font-display text-xl">{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          {children}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

export function NewCustomerDialog({ trigger }: { trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", address: "" });
  const queryClient = useQueryClient();
  const create = useServerFn(createCustomer);
  const mutation = useMutation({
    mutationFn: () => unwrap(create({ data: form })),
    onSuccess: async (customer) => {
      await queryClient.invalidateQueries();
      toast.success(`${customer.full_name} added`);
      setForm({ full_name: "", email: "", phone: "", address: "" });
      setOpen(false);
    },
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <FormDialog
      trigger={trigger}
      title="New customer"
      submitLabel="Add customer"
      pending={mutation.isPending}
      error={mutation.error?.message ?? null}
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        mutation.reset();
      }}
      onSubmit={() => mutation.mutate()}
    >
      <Field id="customer-name" label="Full name">
        <Input id="customer-name" required maxLength={120} value={form.full_name} onChange={set("full_name")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="customer-email" label="Email">
          <Input id="customer-email" type="email" maxLength={255} value={form.email} onChange={set("email")} />
        </Field>
        <Field id="customer-phone" label="Phone">
          <Input id="customer-phone" maxLength={30} value={form.phone} onChange={set("phone")} />
        </Field>
      </div>
      <Field id="customer-address" label="Address">
        <Textarea id="customer-address" maxLength={500} rows={2} value={form.address} onChange={set("address")} />
      </Field>
    </FormDialog>
  );
}

export function OpenAccountDialog({
  trigger,
  customerId,
}: {
  trigger: ReactNode;
  customerId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [customer, setCustomer] = useState(customerId ?? "");
  const [type, setType] = useState<"savings" | "current">("savings");
  const [localError, setLocalError] = useState<string | null>(null);
  const { data: session } = lovable.auth.useSession();
  const queryClient = useQueryClient();
  const fetchCustomers = useServerFn(listCustomers);
  const customers = useQuery({
    queryKey: ["customers", ""],
    queryFn: () => fetchCustomers({ data: {} }),
    enabled: !!session && open,
  });
  const create = useServerFn(openAccount);
  const mutation = useMutation({
    mutationFn: () => unwrap(create({ data: { customer_id: customer, account_type: type } })),
    onSuccess: async (account) => {
      await queryClient.invalidateQueries();
      toast.success(`Account ${account.account_number} opened`);
      setOpen(false);
    },
  });

  return (
    <FormDialog
      trigger={trigger}
      title="Open account"
      description="The account starts with a zero balance. Make a deposit to fund it."
      submitLabel="Open account"
      pending={mutation.isPending}
      error={localError ?? mutation.error?.message ?? null}
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        setLocalError(null);
        mutation.reset();
      }}
      onSubmit={() => {
        if (!customer) return setLocalError("Choose a customer");
        setLocalError(null);
        mutation.mutate();
      }}
    >
      <Field id="account-customer" label="Customer">
        <Select value={customer} onValueChange={setCustomer}>
          <SelectTrigger id="account-customer">
            <SelectValue placeholder={customers.isPending ? "Loading…" : "Choose a customer"} />
          </SelectTrigger>
          <SelectContent>
            {(customers.data ?? []).map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.full_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {customers.data?.length === 0 ? (
          <p className="text-sm text-muted-foreground">Add a customer first.</p>
        ) : null}
      </Field>
      <Field id="account-type" label="Account type">
        <Select value={type} onValueChange={(v) => setType(v === "current" ? "current" : "savings")}>
          <SelectTrigger id="account-type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="savings">Savings</SelectItem>
            <SelectItem value="current">Current</SelectItem>
          </SelectContent>
        </Select>
      </Field>
    </FormDialog>
  );
}

function AmountField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Field id="amount" label="Amount (₹)">
      <Input
        id="amount"
        inputMode="decimal"
        placeholder="0.00"
        className="font-mono"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

function NoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Field id="note" label="Note (optional)">
      <Input id="note" maxLength={200} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export function MoveMoneyDialog({
  trigger,
  account,
  kind,
}: {
  trigger: ReactNode;
  account: Account;
  kind: "deposit" | "withdrawal";
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const move = useServerFn(moveMoney);
  const label = kind === "deposit" ? "Deposit" : "Withdraw";
  const mutation = useMutation({
    mutationFn: (amount_paise: number) =>
      unwrap(move({ data: { account_id: account.id, kind, amount_paise, note } })),
    onSuccess: async (result, amount_paise) => {
      await queryClient.invalidateQueries();
      toast.success(
        `${kind === "deposit" ? "Deposited" : "Withdrew"} ${formatMoney(amount_paise)}. New balance ${formatMoney(result.account.balance_paise)}`,
      );
      setAmount("");
      setNote("");
      setOpen(false);
    },
  });

  return (
    <FormDialog
      trigger={trigger}
      title={`${label} · ${account.account_number}`}
      description={`Available balance ${formatMoney(account.balance_paise)}`}
      submitLabel={label}
      pending={mutation.isPending}
      error={localError ?? mutation.error?.message ?? null}
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        setLocalError(null);
        mutation.reset();
      }}
      onSubmit={() => {
        const paise = toPaise(amount);
        if (paise === null) return setLocalError("Enter an amount more than zero, like 500 or 1250.50");
        setLocalError(null);
        mutation.mutate(paise);
      }}
    >
      <AmountField value={amount} onChange={setAmount} />
      <NoteField value={note} onChange={setNote} />
    </FormDialog>
  );
}

export function TransferDialog({ trigger, fromAccountId }: { trigger: ReactNode; fromAccountId?: string }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(fromAccountId ?? "");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const { data: session } = lovable.auth.useSession();
  const queryClient = useQueryClient();
  const fetchAccounts = useServerFn(listAccounts);
  const accounts = useQuery({
    queryKey: ["accounts"],
    queryFn: () => fetchAccounts(),
    enabled: !!session && open,
  });
  const active = (accounts.data ?? []).filter((a) => a.status === "active");
  const send = useServerFn(makeTransfer);
  const mutation = useMutation({
    mutationFn: (amount_paise: number) =>
      unwrap(send({ data: { from_account_id: from, to_account_id: to, amount_paise, note } })),
    onSuccess: async (result, amount_paise) => {
      await queryClient.invalidateQueries();
      toast.success(
        `Transferred ${formatMoney(amount_paise)} from ${result.from.account_number} to ${result.to.account_number}`,
      );
      setAmount("");
      setNote("");
      setTo("");
      setOpen(false);
    },
  });

  const picker = (id: string, value: string, onChange: (v: string) => void, exclude: string) => (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id}>
        <SelectValue placeholder={accounts.isPending ? "Loading…" : "Choose an account"} />
      </SelectTrigger>
      <SelectContent>
        {active
          .filter((a) => a.id !== exclude)
          .map((a) => (
            <SelectItem key={a.id} value={a.id}>
              {a.account_number} · {a.customer_name} · {formatMoney(a.balance_paise)}
            </SelectItem>
          ))}
      </SelectContent>
    </Select>
  );

  return (
    <FormDialog
      trigger={trigger}
      title="Transfer money"
      description="Moves money between two active accounts in one step."
      submitLabel="Transfer"
      pending={mutation.isPending}
      error={localError ?? mutation.error?.message ?? null}
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        setLocalError(null);
        mutation.reset();
      }}
      onSubmit={() => {
        if (!from || !to) return setLocalError("Choose both accounts");
        const paise = toPaise(amount);
        if (paise === null) return setLocalError("Enter an amount more than zero, like 500 or 1250.50");
        setLocalError(null);
        mutation.mutate(paise);
      }}
    >
      <Field id="transfer-from" label="From account">
        {picker("transfer-from", from, setFrom, to)}
      </Field>
      <Field id="transfer-to" label="To account">
        {picker("transfer-to", to, setTo, from)}
      </Field>
      <AmountField value={amount} onChange={setAmount} />
      <NoteField value={note} onChange={setNote} />
    </FormDialog>
  );
}
