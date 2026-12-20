# DocuFlow

Document automation for an office that issues the same paperwork every week: templates with a company identity, variable fields, an approval workflow that keeps every version, and a client portal.

Built to the Dec 19 brief: twelve pages, the brief's palette and typefaces, the shared layout and motion rules used across the product suite.

## Stack

- React 19 + TypeScript + Vite, static export served from GitHub Pages.
- Supabase Postgres for data, with row-level security for tenant isolation.
- Supabase Auth for accounts; a demo workspace signs in with one click.
- `html2canvas` + `jsPDF` for real PDF export.

## Pages

Dashboard, Documents, Templates, Template Builder, Document Editor, Preview, Approvals, Customers, Workflows, Archive, Integrations, Settings.

Three surfaces sit outside the twelve-page navigation because the work needs them: `/login` (sign in and the demo account), `/pricing` (plans), and `/portal/:token` (the client portal a customer opens from their link).

## Design tokens

Declared once in `src/styles/app.css` and used everywhere, with the same variable names as the other products:

```
--canvas #FAF9F6   --surface #FFFFFF   --ink #252A34
--primary #4F46E5  --accent #C7D2FE    --gold #D8A65A
--sidebar-w 252px  --topbar-h 68px     --content-pad 28px
--radius-card 14px --radius-modal 16px --btn-h 42px --input-h 44px --row-h 56px
--dur-micro 150ms  --dur-dialog 220ms  --dur-page 260ms
```

Inter for UI, DM Sans for display, Alexandria for Arabic. `prefers-reduced-motion` collapses every animation and transition.

## Data model

All tables are prefixed `df_` so the shared Supabase project stays namespaced:

`df_tenants`, `df_members`, `df_customers`, `df_templates`, `df_documents`, `df_document_versions`, `df_approvals`, `df_workflows`, `df_integrations`, `df_activity`.

Every table has row-level security. Reads require membership of the row's tenant (`df_is_member`), writes require a member role that is not `viewer` (`df_can_write`), and workspace settings require `owner` or `admin` (`df_is_admin`).

Two `security definer` functions serve the outside world without a session:

- `df_portal_get(token)` — one document, its versions and the customer, for the client portal link.
- `df_portal_decide(token, decision, comment)` — the client's approve or request-changes, recorded as an approval row.
- `df_ingest(key, payload)` — the inbound API: a system posts form data and a quotation is created.

## Local development

```
npm install
npm run dev        # http://localhost:5173/docuflow/
npm run build      # static export in dist/
```

`.env` holds the Supabase URL and the publishable key. That key is public by design; row-level security is what protects the data.

With no `.env`, the app falls back to a local demo store in `localStorage` so the interface can be exercised without a backend.

## Verification

`scripts/walkthrough.cjs` drives the built site in headless Chrome: it visits every page, exercises search, filters, the document modal, the editor, the preview flip, approvals, customers, automations, bulk CSV generation, archive restore, settings, the builder palette and drag reorder, the mobile drawer and reduced motion. It writes `/tmp/report.json` and a screenshot per page.

```
python3 -m http.server 8124 --directory /tmp/serve &   # with dist copied to /tmp/serve/docuflow
BASE=http://127.0.0.1:8124/docuflow/ OUT=/tmp/shots node scripts/walkthrough.cjs
```
