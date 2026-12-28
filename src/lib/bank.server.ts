// Bank operations shared by the app's server functions and the REST API.
// Every function takes a database client that acts as the signed-in staff member.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";

import type { Database } from "@/integrations/supabase/types";

import {
  UUID_RE,
  type Account,
  type AccountStatus,
  type Customer,
  type Summary,
  type Transaction,
  type accountInput,
  type customerInput,
} from "./bank.schemas";

export type Db = SupabaseClient<Database>;

export class BankError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

type DbError = { code?: string; message: string };

// Rule violations raised by the database (P0001) carry a message meant for people.
function fail(error: DbError, fallback: string): never {
  if (error.code === "P0001") throw new BankError(error.message, 422);
  if (error.code === "P0002") throw new BankError(error.message, 404);
  if (error.code === "42501") throw new BankError("You don't have access to do this", 403);
  if (error.code === "23503") throw new BankError("That customer or account doesn't exist", 422);
  console.error("[bank]", fallback, error);
  throw new BankError(fallback, 500);
}

const CUSTOMER_COLUMNS = "id, full_name, email, phone, address, created_at";
const ACCOUNT_COLUMNS =
  "id, account_number, customer_id, account_type, balance_paise, status, created_at, customers(full_name)";
const TRANSACTION_COLUMNS =
  "id, account_id, kind, amount_paise, balance_after_paise, transfer_id, note, created_at, account:accounts!transactions_account_id_fkey(account_number), related:accounts!transactions_related_account_id_fkey(account_number)";

type AccountRow = Omit<Account, "customer_name"> & { customers: { full_name: string } | null };
type TransactionRow = Omit<Transaction, "account_number" | "related_account_number"> & {
  account: { account_number: string } | null;
  related: { account_number: string } | null;
};

function toAccount(row: AccountRow): Account {
  const { customers, ...rest } = row;
  return { ...rest, customer_name: customers?.full_name ?? "Unknown" };
}

function toTransaction(row: TransactionRow): Transaction {
  const { account, related, ...rest } = row;
  return {
    ...rest,
    account_number: account?.account_number ?? "",
    related_account_number: related?.account_number ?? null,
  };
}

export async function getSummary(db: Db): Promise<Summary> {
  const { data, error } = await db.rpc("bank_summary");
  if (error) fail(error, "Could not load the overview");
  return data as unknown as Summary;
}

export async function listCustomers(db: Db, search?: string): Promise<Customer[]> {
  let query = db.from("customers").select(CUSTOMER_COLUMNS);
  // Keep only characters that are safe inside a filter expression.
  const term = (search ?? "").replace(/[^\p{L}\p{N} @.+-]/gu, "").trim();
  if (term) {
    query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%,phone.ilike.%${term}%`);
  }
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .limit(200);
  if (error) fail(error, "Could not load customers");
  return data;
}

export async function createCustomer(
  db: Db,
  input: z.infer<typeof customerInput>,
): Promise<Customer> {
  const { data, error } = await db.from("customers").insert(input).select(CUSTOMER_COLUMNS).single();
  if (error) fail(error, "Could not add the customer");
  return data;
}

export async function listAccounts(db: Db, customerId?: string): Promise<Account[]> {
  let query = db.from("accounts").select(ACCOUNT_COLUMNS);
  if (customerId) {
    if (!UUID_RE.test(customerId)) return [];
    query = query.eq("customer_id", customerId);
  }
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .limit(200);
  if (error) fail(error, "Could not load accounts");
  return (data as unknown as AccountRow[]).map(toAccount);
}

export async function getAccount(db: Db, id: string): Promise<Account | null> {
  if (!UUID_RE.test(id)) return null;
  const { data, error } = await db.from("accounts").select(ACCOUNT_COLUMNS).eq("id", id).maybeSingle();
  if (error) fail(error, "Could not load the account");
  return data ? toAccount(data as unknown as AccountRow) : null;
}

async function requireAccount(db: Db, id: string): Promise<Account> {
  const account = await getAccount(db, id);
  if (!account) throw new BankError("Account not found", 404);
  return account;
}

export async function openAccount(db: Db, input: z.infer<typeof accountInput>): Promise<Account> {
  const { data, error } = await db.from("accounts").insert(input).select("id").single();
  if (error) fail(error, "Could not open the account");
  return requireAccount(db, data.id);
}

export async function setAccountStatus(
  db: Db,
  id: string,
  status: AccountStatus,
): Promise<Account> {
  await requireAccount(db, id);
  const { error } = await db.from("accounts").update({ status }).eq("id", id);
  if (error) fail(error, "Could not change the account status");
  return requireAccount(db, id);
}

export async function moveMoney(
  db: Db,
  accountId: string,
  kind: "deposit" | "withdrawal",
  amountPaise: number,
  note: string | null,
): Promise<{ account: Account; transaction_id: string }> {
  if (!UUID_RE.test(accountId)) throw new BankError("Account not found", 404);
  const { data, error } = await db.rpc("bank_move_money", {
    p_account_id: accountId,
    p_amount_paise: amountPaise,
    p_direction: kind === "deposit" ? 1 : -1,
    ...(note ? { p_note: note } : {}),
  });
  if (error) fail(error, kind === "deposit" ? "Could not make the deposit" : "Could not make the withdrawal");
  return { account: await requireAccount(db, accountId), transaction_id: data.id };
}

export async function transfer(
  db: Db,
  fromId: string,
  toId: string,
  amountPaise: number,
  note: string | null,
): Promise<{ transfer_id: string; from: Account; to: Account }> {
  const { data, error } = await db.rpc("bank_transfer", {
    p_from_account_id: fromId,
    p_to_account_id: toId,
    p_amount_paise: amountPaise,
    ...(note ? { p_note: note } : {}),
  });
  if (error) fail(error, "Could not make the transfer");
  const [from, to] = await Promise.all([requireAccount(db, fromId), requireAccount(db, toId)]);
  return { transfer_id: data, from, to };
}

export async function listTransactions(db: Db, accountId?: string): Promise<Transaction[]> {
  let query = db.from("transactions").select(TRANSACTION_COLUMNS);
  if (accountId) {
    if (!UUID_RE.test(accountId)) return [];
    query = query.eq("account_id", accountId);
  }
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .limit(100);
  if (error) fail(error, "Could not load transactions");
  return (data as unknown as TransactionRow[]).map(toTransaction);
}
