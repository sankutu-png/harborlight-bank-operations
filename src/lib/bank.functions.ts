import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  accountInput,
  customerInput,
  moveMoneyInput,
  statusInput,
  transferInput,
  type Result,
} from "./bank.schemas";
import * as bank from "./bank.server";

// Writes return a result instead of throwing, so the screen can show why a rule refused them.
async function attempt<T>(run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    if (error instanceof bank.BankError) return { ok: false, error: error.message };
    console.error("[bank]", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export const getSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => bank.getSummary(context.supabase));

export const listCustomers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ search: z.string().max(100).optional() }).parse(d))
  .handler(async ({ context, data }) => bank.listCustomers(context.supabase, data.search));

export const createCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => customerInput.parse(d))
  .handler(async ({ context, data }) => attempt(() => bank.createCustomer(context.supabase, data)));

export const listAccounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => bank.listAccounts(context.supabase));

export const getAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string() }).parse(d))
  .handler(async ({ context, data }) => {
    const account = await bank.getAccount(context.supabase, data.id);
    if (!account) return null;
    return { account, transactions: await bank.listTransactions(context.supabase, account.id) };
  });

export const openAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => accountInput.parse(d))
  .handler(async ({ context, data }) => attempt(() => bank.openAccount(context.supabase, data)));

export const setAccountStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => statusInput.extend({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) =>
    attempt(() => bank.setAccountStatus(context.supabase, data.id, data.status)),
  );

export const moveMoney = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    moveMoneyInput
      .extend({ account_id: z.string().uuid(), kind: z.enum(["deposit", "withdrawal"]) })
      .parse(d),
  )
  .handler(async ({ context, data }) =>
    attempt(() =>
      bank.moveMoney(context.supabase, data.account_id, data.kind, data.amount_paise, data.note),
    ),
  );

export const makeTransfer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => transferInput.parse(d))
  .handler(async ({ context, data }) =>
    attempt(() =>
      bank.transfer(
        context.supabase,
        data.from_account_id,
        data.to_account_id,
        data.amount_paise,
        data.note,
      ),
    ),
  );

export const listTransactions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => bank.listTransactions(context.supabase));
