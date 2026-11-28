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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Fridge data lives in `public.fridge_items` (status: pending → in_fridge → consumed); only server code touches it via `supabaseAdmin`, because the app has no sign-in yet (single shared household).
- Shelf-life estimates, days-left colours and savings maths live in `src/lib/shelf-life.ts` with tests in `src/test/shelf-life.test.ts`; keep UI and server using these helpers so numbers agree.
- AI (image extraction, rescue recipes) uses `@lovable.dev/ai-gateway` Responses with strict JSON schemas in `src/lib/fridge.server.ts`.
- `/api/fridge-event` requires header `x-fridge-secret` = `FRIDGE_WEBHOOK_SECRET`; it is an outside-caller endpoint, so it must keep verifying the caller.
- Device alert reads use a separate authenticated `/api/public/fridge-alerts` GET handler with a dedicated secret; keep its Singapore-calendar urgency helpers separate from the existing UI rules so device requirements do not change frontend behavior.
