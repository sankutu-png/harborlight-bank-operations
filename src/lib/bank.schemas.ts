import { z } from "zod";

import { MAX_AMOUNT_PAISE } from "./money";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

export const customerInput = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(120),
  email: z
    .union([z.literal(""), z.string().trim().email("Enter a valid email").max(255)])
    .optional()
    .transform((v) => (v ? v : null)),
  phone: optionalText(30),
  address: optionalText(500),
});

export const accountInput = z.object({
  customer_id: z.string().uuid(),
  account_type: z.enum(["savings", "current"]).default("savings"),
});

export const statusInput = z.object({
  status: z.enum(["active", "frozen", "closed"]),
});

const amountPaise = z
  .number()
  .int("Amount must be in whole paise")
  .positive("Amount must be more than zero")
  .max(MAX_AMOUNT_PAISE, "Amount is too large");

export const moveMoneyInput = z.object({
  amount_paise: amountPaise,
  note: optionalText(200),
});

export const transferInput = z.object({
  from_account_id: z.string().uuid(),
  to_account_id: z.string().uuid(),
  amount_paise: amountPaise,
  note: optionalText(200),
});

export type AccountStatus = z.infer<typeof statusInput>["status"];

export type Customer = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  created_at: string;
};

export type Account = {
  id: string;
  account_number: string;
  customer_id: string;
  customer_name: string;
  account_type: string;
  balance_paise: number;
  status: string;
  created_at: string;
};

export type Transaction = {
  id: string;
  account_id: string;
  account_number: string;
  kind: string;
  amount_paise: number;
  balance_after_paise: number;
  related_account_number: string | null;
  transfer_id: string | null;
  note: string | null;
  created_at: string;
};

export type Summary = {
  customers: number;
  accounts: number;
  total_balance_paise: number;
  deposits_30d_paise: number;
  withdrawals_30d_paise: number;
};

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
