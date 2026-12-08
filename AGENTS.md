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

## Architecture
- Keep the patient monitoring experience in TanStack Start with browser-safe clinical state and DSP modules; the uploaded Tauri backend is unavailable, so all preview telemetry must remain explicitly simulated.
- Keep the full roster visible on entry; patient details use a drawer below wide-desktop widths so observation columns remain readable.
- Use the shared Button component for monitoring controls; its plain variant preserves specialized clinical layouts without introducing competing button styles.
- Theme appearance uses semantic CSS tokens and a root dark class; restore the browser-local preference after mounting to keep SSR hydration consistent.
- Staff identity uses Cloud Auth profiles with separate protected roles; every staff-management server function revalidates the session and administrator role before privileged account operations.
- Monitoring lives under the authenticated layout and requires an assigned role; public sign-in and password recovery remain outside the gate so account links can complete.
- Keep simulated patient state in the authenticated clinical session so overview totals and patient alert acknowledgements stay synchronized across views; disconnected departments never show fabricated statistics.
