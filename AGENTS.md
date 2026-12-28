<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Money is stored and passed as whole paise (integers); convert only at the edges with `src/lib/money.ts`. Why: floats drift.
- Balances change only through the database functions `bank_move_money` and `bank_transfer`; app code never updates `balance_paise` or inserts transactions. Why: the rules (no overdraft, active accounts only) and the audit trail must hold for every caller.
- Bank operations live in `src/lib/bank.server.ts`; server functions (`bank.functions.ts`) and REST routes (`src/routes/api/`) both call it. Why: the screens and the API must behave the same.
- Every REST route goes through `handleApi` in `src/lib/bank-api.server.ts`, which requires a signed-in session. Why: a route guard does not protect `/api`.
