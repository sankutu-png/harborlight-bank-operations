CREATE SEQUENCE public.account_number_seq START 1000000001;

CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 1 AND 120),
  email text CHECK (email IS NULL OR char_length(email) <= 255),
  phone text CHECK (phone IS NULL OR char_length(phone) <= 30),
  address text CHECK (address IS NULL OR char_length(address) <= 500),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX customers_created_at_idx ON public.customers (created_at DESC, id);

CREATE TABLE public.accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_number text NOT NULL UNIQUE DEFAULT nextval('public.account_number_seq')::text,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  account_type text NOT NULL DEFAULT 'savings' CHECK (account_type IN ('savings', 'current')),
  balance_paise bigint NOT NULL DEFAULT 0 CHECK (balance_paise >= 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'frozen', 'closed')),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX accounts_customer_id_idx ON public.accounts (customer_id);
CREATE INDEX accounts_created_at_idx ON public.accounts (created_at DESC, id);

CREATE TABLE public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('deposit', 'withdrawal', 'transfer_in', 'transfer_out')),
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  balance_after_paise bigint NOT NULL CHECK (balance_after_paise >= 0),
  related_account_id uuid REFERENCES public.accounts(id) ON DELETE RESTRICT,
  transfer_id uuid,
  note text CHECK (note IS NULL OR char_length(note) <= 200),
  performed_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX transactions_account_created_idx ON public.transactions (account_id, created_at DESC, id);
CREATE INDEX transactions_created_at_idx ON public.transactions (created_at DESC, id);
CREATE INDEX transactions_related_account_idx ON public.transactions (related_account_id);

GRANT SELECT, INSERT ON public.customers TO authenticated;
GRANT UPDATE (full_name, email, phone, address) ON public.customers TO authenticated;
GRANT SELECT ON public.accounts TO authenticated;
GRANT INSERT (customer_id, account_type) ON public.accounts TO authenticated;
GRANT UPDATE (status) ON public.accounts TO authenticated;
GRANT SELECT ON public.transactions TO authenticated;
GRANT USAGE ON SEQUENCE public.account_number_seq TO authenticated;
GRANT ALL ON public.customers, public.accounts, public.transactions TO service_role;
GRANT ALL ON SEQUENCE public.account_number_seq TO service_role;

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view customers" ON public.customers
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Staff can add customers" ON public.customers
  FOR INSERT TO authenticated WITH CHECK (created_by = (select auth.uid()));
CREATE POLICY "Staff can edit customers" ON public.customers
  FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "Staff can view accounts" ON public.accounts
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Staff can open accounts" ON public.accounts
  FOR INSERT TO authenticated WITH CHECK (created_by = (select auth.uid()) AND balance_paise = 0 AND status = 'active');
CREATE POLICY "Staff can change account status" ON public.accounts
  FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "Staff can view transactions" ON public.transactions
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- An account can only be closed with a zero balance, and a closed account stays closed.
CREATE FUNCTION public.accounts_guard_status() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status = 'closed' THEN
      RAISE EXCEPTION 'A closed account cannot be reopened';
    END IF;
    IF NEW.status = 'closed' AND NEW.balance_paise <> 0 THEN
      RAISE EXCEPTION 'Withdraw the remaining balance before closing this account';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER accounts_guard_status BEFORE UPDATE ON public.accounts
  FOR EACH ROW EXECUTE FUNCTION public.accounts_guard_status();

-- Deposit (direction = 1) or withdrawal (direction = -1) on one account.
CREATE FUNCTION public.bank_move_money(p_account_id uuid, p_amount_paise bigint, p_direction int, p_note text DEFAULT NULL)
RETURNS public.transactions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid := auth.uid();
  v_account public.accounts;
  v_new_balance bigint;
  v_tx public.transactions;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  IF p_direction NOT IN (1, -1) THEN
    RAISE EXCEPTION 'Invalid direction';
  END IF;
  IF p_amount_paise IS NULL OR p_amount_paise <= 0 THEN
    RAISE EXCEPTION 'Amount must be more than zero';
  END IF;
  SELECT * INTO v_account FROM public.accounts WHERE id = p_account_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Account not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_account.status <> 'active' THEN
    RAISE EXCEPTION 'Account % is %', v_account.account_number, v_account.status;
  END IF;
  v_new_balance := v_account.balance_paise + p_direction * p_amount_paise;
  IF v_new_balance < 0 THEN
    RAISE EXCEPTION 'Insufficient funds';
  END IF;
  UPDATE public.accounts SET balance_paise = v_new_balance WHERE id = p_account_id;
  INSERT INTO public.transactions (account_id, kind, amount_paise, balance_after_paise, note, performed_by)
  VALUES (p_account_id, CASE WHEN p_direction = 1 THEN 'deposit' ELSE 'withdrawal' END,
          p_amount_paise, v_new_balance, NULLIF(btrim(p_note), ''), v_user)
  RETURNING * INTO v_tx;
  RETURN v_tx;
END $$;

CREATE FUNCTION public.bank_transfer(p_from_account_id uuid, p_to_account_id uuid, p_amount_paise bigint, p_note text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid := auth.uid();
  v_from public.accounts;
  v_to public.accounts;
  v_transfer_id uuid := gen_random_uuid();
  v_note text := NULLIF(btrim(p_note), '');
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  IF p_amount_paise IS NULL OR p_amount_paise <= 0 THEN
    RAISE EXCEPTION 'Amount must be more than zero';
  END IF;
  IF p_from_account_id = p_to_account_id THEN
    RAISE EXCEPTION 'Choose two different accounts';
  END IF;
  -- Lock both rows in a fixed order so two opposite transfers cannot deadlock.
  PERFORM 1 FROM public.accounts WHERE id IN (p_from_account_id, p_to_account_id) ORDER BY id FOR UPDATE;
  SELECT * INTO v_from FROM public.accounts WHERE id = p_from_account_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Source account not found' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO v_to FROM public.accounts WHERE id = p_to_account_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Destination account not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_from.status <> 'active' THEN
    RAISE EXCEPTION 'Account % is %', v_from.account_number, v_from.status;
  END IF;
  IF v_to.status <> 'active' THEN
    RAISE EXCEPTION 'Account % is %', v_to.account_number, v_to.status;
  END IF;
  IF v_from.balance_paise < p_amount_paise THEN
    RAISE EXCEPTION 'Insufficient funds';
  END IF;
  UPDATE public.accounts SET balance_paise = balance_paise - p_amount_paise WHERE id = p_from_account_id;
  UPDATE public.accounts SET balance_paise = balance_paise + p_amount_paise WHERE id = p_to_account_id;
  INSERT INTO public.transactions (account_id, kind, amount_paise, balance_after_paise, related_account_id, transfer_id, note, performed_by)
  VALUES
    (p_from_account_id, 'transfer_out', p_amount_paise, v_from.balance_paise - p_amount_paise, p_to_account_id, v_transfer_id, v_note, v_user),
    (p_to_account_id, 'transfer_in', p_amount_paise, v_to.balance_paise + p_amount_paise, p_from_account_id, v_transfer_id, v_note, v_user);
  RETURN v_transfer_id;
END $$;

REVOKE EXECUTE ON FUNCTION public.bank_move_money(uuid, bigint, int, text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.bank_transfer(uuid, uuid, bigint, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.bank_move_money(uuid, bigint, int, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.bank_transfer(uuid, uuid, bigint, text) TO authenticated, service_role;

-- Totals for the overview screen; runs with the caller's own access.
CREATE FUNCTION public.bank_summary() RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'customers', (SELECT count(*) FROM public.customers),
    'accounts', (SELECT count(*) FROM public.accounts WHERE status <> 'closed'),
    'total_balance_paise', (SELECT coalesce(sum(balance_paise), 0) FROM public.accounts),
    'deposits_30d_paise', (SELECT coalesce(sum(amount_paise), 0) FROM public.transactions
                           WHERE kind = 'deposit' AND created_at > now() - interval '30 days'),
    'withdrawals_30d_paise', (SELECT coalesce(sum(amount_paise), 0) FROM public.transactions
                              WHERE kind = 'withdrawal' AND created_at > now() - interval '30 days')
  );
$$;
REVOKE EXECUTE ON FUNCTION public.bank_summary() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.bank_summary() TO authenticated, service_role;