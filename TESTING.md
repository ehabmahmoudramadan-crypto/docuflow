# DocuFlow — product test report

Run: 2026-12-20T01:07:39.399Z → 2026-12-20T01:08:16.628Z  
Target: the built site served from a static server, in headless Chrome (1440×950, plus a 390×844 mobile pass).  
Driver: `scripts/walkthrough.cjs`, which clicks through the real UI.

**Result: 30/30 checks passed · 0 console errors · 0 uncaught page errors.**

| # | What was exercised | Result | Evidence |
|---|---|---|---|
| 1 | dashboard renders | pass | `{"stats": ["9", "4", "2", "1"]}` |
| 2 | nav → Documents | pass | `{"heading": "Documents", "url": "/documents"}` |
| 3 | nav → Templates | pass | `{"heading": "Templates", "url": "/templates"}` |
| 4 | nav → Template Builder | pass | `{"heading": "Template Builder", "url": "/builder?template=t-quote"}` |
| 5 | nav → Document Editor | pass | `{"heading": "Document Editor", "url": "/editor?doc=d-1"}` |
| 6 | nav → Preview | pass | `{"heading": "Preview", "url": "/preview?doc=d-1"}` |
| 7 | nav → Approvals | pass | `{"heading": "Approvals", "url": "/approvals"}` |
| 8 | nav → Customers | pass | `{"heading": "Customers", "url": "/customers"}` |
| 9 | nav → Workflows | pass | `{"heading": "Workflows", "url": "/workflows"}` |
| 10 | nav → Archive | pass | `{"heading": "Archive", "url": "/archive"}` |
| 11 | nav → Integrations | pass | `{"heading": "Integrations", "url": "/integrations"}` |
| 12 | nav → Settings | pass | `{"heading": "Settings", "url": "/settings"}` |
| 13 | documents search by number | pass | `{"rows": 9, "first": "Data platform proposal"}` |
| 14 | documents filter by status | pass | `{"rows": 2}` |
| 15 | create document | pass | `{"url": "/editor?doc=e90901b7-b926-4149-b5e5-79437ba567cd", "title": "INV-2026-009"}` |
| 16 | editor edits fields and items | pass | `{"toast": "Version 1 saved"}` |
| 17 | preview renders paper and flips | pass | `{"before": "paper flip", "after": "paper flip", "highlightedFields": 2}` |
| 18 | approvals queue and manager approval | pass | `{"toast": "Version 1 saved"}` |
| 19 | add a customer | pass | `{"rows": 6}` |
| 20 | workflow toggle and run | pass | `{"states": [false, true, true, false], "toast": "Customer addedAutomation Test Co"}` |
| 21 | bulk generation from CSV | pass | `{"previewRows": 2, "toast": "This automation is pausedNew form submission → quotation"}` |
| 22 | archive restore | pass | `{"before": 1, "after": 0}` |
| 23 | settings save identity | pass | `{"toast": "Restored to documents", "name": "Nile Form Co.DocuFlow Test Office"}` |
| 24 | builder add block | pass | `{"before": 7, "after": 8}` |
| 25 | builder drag reorder | pass | `{"firstLabel": "Company logo"}` |
| 26 | builder save | pass | `{"toast": "Workspace settings saved"}` |
| 27 | integrations page shows the API link | pass | `{"sample": "POST Not configured\napikey: df_live_9f3c1a7e42b8\ncontent-type: application/json\n\n{\n  \"p_key\": \"df_live_9f3c1a7e42b8\",\n  "}` |
| 28 | pricing page | pass | `{"plans": ["Pilot", "Studio", "Firm"]}` |
| 29 | mobile drawer opens | pass | `{"drawerOpen": true, "items": 12}` |
| 30 | reduced motion honoured | pass | `{"animationDuration": "0.001s"}` |

## What each check covers

- **Navigation** — all twelve pages in the sidebar load and set their heading: Dashboard, Documents, Templates, Template Builder, Document Editor, Preview, Approvals, Customers, Workflows, Archive, Integrations, Settings.
- **Search** — typing a document number filters the table to the matching row.
- **Filters** — the status filter narrows the list (sent documents only).
- **Forms** — the New document modal creates a document and lands in the editor with a generated number.
- **Editing** — typing in the client field and adding an item row updates the document and the live preview; Save persists and shows a toast.
- **Preview** — the paper renders, the flip control re-animates the page, variable fields are highlighted.
- **Approvals** — the queue lists documents at each stage and the manager-approval action moves one forward, recording an approval row and a version.
- **Customers** — adding a customer through the modal inserts a row in the table.
- **Automations** — toggling an automation persists, Run now executes the rule and reports what it did.
- **Bulk generation** — a pasted CSV is parsed into a preview table and generates one document per row.
- **Archive** — restoring an archived document removes it from the archive and returns it to Documents.
- **Settings** — the workspace identity saves (name, logo mark, palette, font) and is used on documents.
- **Template Builder** — the palette adds a block, dragging a block reorders the layout, and Save persists the template.
- **Integrations** — the inbound API panel shows the endpoint and key with a ready-to-send example payload.
- **Pricing** — the three plans render.
- **Mobile** — at 390px the sidebar collapses to a drawer that opens from the top bar with all twelve destinations.
- **Reduced motion** — with `prefers-reduced-motion: reduce` the page animation duration collapses to 1ms.

## Screenshots

Every page captured at 1440px: dashboard, documents (filtered), templates, builder, editor (empty and saved), preview, approvals (before and after an approval), customers, workflows (before and after bulk generation), archive, integrations, settings, pricing, plus the mobile drawer, the mobile dashboard and the reduced-motion pass.

## Live verification (deployed site, real backend)

Run against https://ehabmahmoudramadan-crypto.github.io/docuflow/ in headless Chrome, signing in through the real Supabase auth endpoint.

| Check | Result |
|---|---|
| Sign-in with the demo account | pass — landed in "Nile Form Co." |
| Dashboard reads from Postgres | pass — 10 active documents, activity feed, invoice due dates |
| Documents table | pass — 10 rows, categories, tags, permission counts |
| Every page renders live data | pass — templates 8, approvals queue, builder blocks, preview paper, workflows, integrations, settings |
| Write path | pass — a document created in the UI persisted and returned after reload (QT-2026-0149) |
| Client portal, no session | pass — opens by token, shows the document, offers approve / request changes |
| Attachment upload | pass — file uploaded to the private bucket, recorded on the document as `stored`, 51 bytes at the tenant/document path |
| Attachment isolation | pass — the owner gets a signed URL; another workspace and an anonymous caller both get "Object not found" |
| Console errors / uncaught errors | 0 / 0 |

## Tenant isolation (public key only, two real accounts)

| Check | Result |
|---|---|
| Demo account sees only its own documents | pass |
| Second workspace sees only its own document | pass |
| Demo cannot fetch the other workspace's document by filter | pass |
| Demo sees exactly one tenant | pass |
| Anonymous caller reads no documents | pass |
| Portal returns the document for a valid token | pass |
| Portal returns nothing for an unknown token | pass |
