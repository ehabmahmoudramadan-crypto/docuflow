-- DocuFlow demo seed. Runs after schema.sql and after the demo auth user exists.
-- Everything is scoped to one tenant (fixed id) so the demo workspace is coherent.

do $$
declare
  t uuid := '11111111-1111-4111-8111-111111111111';
  u uuid;
  c_mona uuid := 'c0000001-0000-4000-8000-000000000001';
  c_omar uuid := 'c0000001-0000-4000-8000-000000000002';
  c_hala uuid := 'c0000001-0000-4000-8000-000000000003';
  c_tarek uuid := 'c0000001-0000-4000-8000-000000000004';
  c_nour uuid := 'c0000001-0000-4000-8000-000000000005';
  t_quote uuid := '7e000001-0000-4000-8000-000000000001';
  t_inv uuid := '7e000001-0000-4000-8000-000000000002';
  t_po uuid := '7e000001-0000-4000-8000-000000000003';
  t_prop uuid := '7e000001-0000-4000-8000-000000000004';
  t_cont uuid := '7e000001-0000-4000-8000-000000000005';
  t_del uuid := '7e000001-0000-4000-8000-000000000006';
  t_rep uuid := '7e000001-0000-4000-8000-000000000007';
  t_cert uuid := '7e000001-0000-4000-8000-000000000008';
  d uuid;
  brand jsonb := jsonb_build_object('primary','#4F46E5','accent','#C7D2FE','gold','#D8A65A','font','DM Sans','logoText','NF');
  std_blocks jsonb := '[
    {"id":"b-logo","type":"logo","label":"Company logo"},
    {"id":"b-head","type":"heading","label":"Document title","value":"Quotation"},
    {"id":"b-client","type":"field","label":"Client name","variable":"client_name"},
    {"id":"b-date","type":"field","label":"Issue date","variable":"date"},
    {"id":"b-items","type":"items_table","label":"Items and prices"},
    {"id":"b-totals","type":"totals","label":"Totals"},
    {"id":"b-sign","type":"signature","label":"Signature"}
  ]'::jsonb;
begin
  if exists (select 1 from public.df_tenants where id = t) then
    raise notice 'DocuFlow demo tenant already present, skipping seed';
    return;
  end if;

  insert into public.df_tenants (id, name, brand, plan)
  values (t, 'Nile Form Co.', brand, 'Growth');

  select id into u from auth.users where email = 'demo@docuflow.app' limit 1;

  insert into public.df_members (tenant_id, user_id, email, full_name, role)
  values
    (t, coalesce(u, gen_random_uuid()), 'demo@docuflow.app', 'Ehab Mahmoud', 'owner'),
    (t, gen_random_uuid(), 'sara@nileform.co', 'Sara Adel', 'manager'),
    (t, gen_random_uuid(), 'khaled@nileform.co', 'Khaled Mostafa', 'agent'),
    (t, gen_random_uuid(), 'finance@nileform.co', 'Rania Fouad', 'viewer');

  insert into public.df_customers (id, tenant_id, name, company, email, phone, notes, created_at) values
    (c_mona, t, 'Mona Khalil', 'Nile Studio', 'mona@nilestudio.co', '+20 100 000 1122', 'Retainer client, invoices on the 1st.', now() - interval '120 days'),
    (c_omar, t, 'Omar Selim', 'Delta Contracting', 'omar@delta-contracting.com', '+20 122 553 8890', 'Requires purchase orders on every order.', now() - interval '96 days'),
    (c_hala, t, 'Hala Fahmy', 'Fahmy Consulting', 'hala@fahmyconsulting.com', '+20 111 204 7712', null, now() - interval '64 days'),
    (c_tarek, t, 'Tarek Nabil', 'Bluewave Software', 'tarek@bluewave.dev', '+20 128 774 3311', 'Two-week payment terms.', now() - interval '40 days'),
    (c_nour, t, 'Nour Adel', 'Cedar Interiors', 'nour@cedarinteriors.eg', '+20 106 445 9902', null, now() - interval '18 days');

  insert into public.df_templates (id, tenant_id, name, type, description, blocks, brand, created_at, updated_at) values
    (t_quote, t, 'Quotation — standard', 'Quotation', 'Client-ready pricing for a scoped piece of work.', std_blocks, brand, now() - interval '30 days', now() - interval '4 days'),
    (t_inv, t, 'Invoice — standard', 'Invoice', 'Payment request against a completed milestone.', std_blocks, brand, now() - interval '30 days', now() - interval '4 days'),
    (t_po, t, 'Purchase Order', 'Purchase Order', 'Order confirmation sent to a supplier.', std_blocks, brand, now() - interval '30 days', now() - interval '4 days'),
    (t_prop, t, 'Proposal — project', 'Proposal', 'Scope, approach and commercials in one document.', std_blocks, brand, now() - interval '30 days', now() - interval '4 days'),
    (t_cont, t, 'Contract — services', 'Contract', 'Signed terms for an engagement.', std_blocks, brand, now() - interval '30 days', now() - interval '4 days'),
    (t_del, t, 'Delivery Note', 'Delivery Note', 'What was delivered, when, and to whom.', std_blocks, brand, now() - interval '30 days', now() - interval '4 days'),
    (t_rep, t, 'Report — monthly', 'Report', 'Period reporting with a written summary.', std_blocks, brand, now() - interval '30 days', now() - interval '4 days'),
    (t_cert, t, 'Project Completion Certificate', 'Project Completion Certificate', 'Formal sign-off that a project is complete.', std_blocks, brand, now() - interval '30 days', now() - interval '4 days');

  insert into public.df_documents (tenant_id, number, title, type, customer_id, template_id, status, data, items, tags, allowed_roles, portal_token, created_at, updated_at, archived_at)
  values
    (t, 'QT-2026-0148', 'Website redesign — Nile Studio', 'Quotation', c_mona, t_quote, 'sent',
     jsonb_build_object('client_name','Mona Khalil','client_company','Nile Studio','date', to_char(now() - interval '9 days','YYYY-MM-DD'),'project','Website redesign','currency','USD','discount',0),
     '[{"description":"Discovery and content audit","qty":1,"unit_price":1200,"tax_rate":0},{"description":"UI design, 9 screens","qty":9,"unit_price":180,"tax_rate":0},{"description":"Front-end build","qty":1,"unit_price":3400,"tax_rate":0}]'::jsonb,
     array['design','priority'], array['owner','admin','manager','agent'], 'tok-qt-0148', now() - interval '9 days', now() - interval '1 day', null),
    (t, 'INV-2026-0091', 'Retainer — November', 'Invoice', c_mona, t_inv, 'client_approved',
     jsonb_build_object('client_name','Mona Khalil','date', to_char(now() - interval '24 days','YYYY-MM-DD'),'due_date', to_char(now() - interval '2 days','YYYY-MM-DD'),'currency','USD'),
     '[{"description":"Monthly retainer — November","qty":1,"unit_price":2400,"tax_rate":0}]'::jsonb,
     array['retainer'], array['owner','admin','manager'], 'tok-inv-0091', now() - interval '24 days', now() - interval '6 days', null),
    (t, 'PO-2026-0034', 'Fit-out materials order', 'Purchase Order', c_omar, t_po, 'manager_approved',
     jsonb_build_object('client_name','Omar Selim','date', to_char(now() - interval '14 days','YYYY-MM-DD'),'currency','USD'),
     '[{"description":"Oak veneer panels","qty":24,"unit_price":96,"tax_rate":0},{"description":"Aluminium profiles","qty":40,"unit_price":22,"tax_rate":0}]'::jsonb,
     array['materials'], array['owner','admin','manager','agent'], 'tok-po-0034', now() - interval '14 days', now() - interval '3 days', null),
    (t, 'PR-2026-0012', 'Data platform proposal', 'Proposal', c_tarek, t_prop, 'in_review',
     jsonb_build_object('client_name','Tarek Nabil','client_company','Bluewave Software','project','Reporting data platform','date', to_char(now() - interval '5 days','YYYY-MM-DD'),'currency','USD'),
     '[{"description":"Discovery workshops","qty":3,"unit_price":900,"tax_rate":0},{"description":"Pipeline build","qty":1,"unit_price":6200,"tax_rate":0}]'::jsonb,
     array['data'], array['owner','admin','manager','agent'], 'tok-pr-0012', now() - interval '5 days', now(), null),
    (t, 'CT-2026-0007', 'Services agreement — Cedar Interiors', 'Contract', c_nour, t_cont, 'changes_requested',
     jsonb_build_object('client_name','Nour Adel','date', to_char(now() - interval '11 days','YYYY-MM-DD'),'currency','USD'),
     '[{"description":"Interior styling engagement","qty":1,"unit_price":8600,"tax_rate":0}]'::jsonb,
     array['contract'], array['owner','admin','manager'], 'tok-ct-0007', now() - interval '11 days', now() - interval '1 day', null),
    (t, 'DN-2026-0056', 'Delivery — phase 1 assets', 'Delivery Note', c_hala, t_del, 'draft',
     jsonb_build_object('client_name','Hala Fahmy','date', to_char(now() - interval '2 days','YYYY-MM-DD'),'currency','USD'),
     '[{"description":"Brand asset pack (phase 1)","qty":1,"unit_price":0,"tax_rate":0}]'::jsonb,
     array[]::text[], array['owner','admin','manager','agent'], 'tok-dn-0056', now() - interval '2 days', now(), null),
    (t, 'INV-2026-0088', 'Consulting — October', 'Invoice', c_hala, t_inv, 'archived',
     jsonb_build_object('client_name','Hala Fahmy','date', to_char(now() - interval '58 days','YYYY-MM-DD'),'due_date', to_char(now() - interval '28 days','YYYY-MM-DD'),'currency','USD'),
     '[{"description":"Consulting hours — October","qty":22,"unit_price":95,"tax_rate":0}]'::jsonb,
     array['consulting'], array['owner','admin','manager'], 'tok-inv-0088', now() - interval '58 days', now() - interval '40 days', now() - interval '40 days'),
    (t, 'INV-2026-0094', 'Milestone 2 — Bluewave', 'Invoice', c_tarek, t_inv, 'sent',
     jsonb_build_object('client_name','Tarek Nabil','date', to_char(now() - interval '12 days','YYYY-MM-DD'),'due_date', to_char(now() + interval '5 days','YYYY-MM-DD'),'currency','USD'),
     '[{"description":"Milestone 2 — pipeline build","qty":1,"unit_price":3100,"tax_rate":0}]'::jsonb,
     array['milestone'], array['owner','admin','manager','agent'], 'tok-inv-0094', now() - interval '12 days', now() - interval '4 days', null),
    (t, 'RP-2026-0003', 'Monthly report — November', 'Report', c_mona, t_rep, 'draft',
     jsonb_build_object('client_name','Mona Khalil','date', to_char(now() - interval '7 days','YYYY-MM-DD'),'currency','USD'),
     '[]'::jsonb, array['reporting'], array['owner','admin','manager','agent'], 'tok-rp-0003', now() - interval '7 days', now() - interval '1 day', null),
    (t, 'PC-2026-0002', 'Completion — Nile Studio redesign', 'Project Completion Certificate', c_mona, t_cert, 'manager_approved',
     jsonb_build_object('client_name','Mona Khalil','project','Website redesign','date', to_char(now() - interval '3 days','YYYY-MM-DD'),'currency','USD'),
     '[]'::jsonb, array['handover'], array['owner','admin','manager','agent'], 'tok-pc-0002', now() - interval '3 days', now(), null);

  -- versions for the documents that have left draft
  insert into public.df_document_versions (tenant_id, document_id, version, snapshot, note, actor, created_at)
  select t, d.id, 1, jsonb_build_object('doc', jsonb_build_object('title', d.title, 'items', d.items, 'status','draft')),
         'Created from template', 'Ehab Mahmoud', d.created_at
  from public.df_documents d where d.tenant_id = t and d.status <> 'draft';

  insert into public.df_document_versions (tenant_id, document_id, version, snapshot, note, actor, created_at)
  select t, d.id, 2, jsonb_build_object('doc', jsonb_build_object('title', d.title, 'items', d.items, 'status', d.status)),
         'Client wording applied', 'Ehab Mahmoud', d.updated_at
  from public.df_documents d where d.tenant_id = t and d.status in ('sent','client_approved','manager_approved','changes_requested');

  insert into public.df_approvals (tenant_id, document_id, step, status, actor, comment, created_at)
  select t, d.id,
    case d.status when 'in_review' then 'review' when 'manager_approved' then 'manager'
                  when 'sent' then 'client' when 'client_approved' then 'final' else 'review' end,
    case d.status when 'changes_requested' then 'changes_requested' when 'in_review' then 'pending'
                  when 'sent' then 'pending' else 'approved' end,
    case when d.status = 'changes_requested' then 'Nour Adel' else 'Ehab Mahmoud' end,
    case when d.status = 'changes_requested' then 'Please add the payment schedule to section 4.' else null end,
    d.updated_at
  from public.df_documents d
  where d.tenant_id = t and d.status in ('in_review','manager_approved','sent','client_approved','changes_requested');

  insert into public.df_workflows (tenant_id, name, trigger, action, config, enabled, runs, last_run_at, created_at) values
    (t, 'New form submission → quotation', 'form_submission', 'create_document', '{"template":"Quotation — standard"}'::jsonb, true, 34, now() - interval '6 hours', now() - interval '60 days'),
    (t, 'Project completes → invoice', 'project_completed', 'create_document', '{"template":"Invoice — standard"}'::jsonb, true, 12, now() - interval '2 days', now() - interval '60 days'),
    (t, 'Payment due in 7 days → alert', 'payment_due', 'send_alert', '{"days":7}'::jsonb, true, 48, now() - interval '1 day', now() - interval '60 days'),
    (t, 'Bulk generation from CSV', 'bulk_csv', 'create_documents', '{}'::jsonb, false, 3, now() - interval '21 days', now() - interval '45 days');

  insert into public.df_integrations (tenant_id, name, kind, endpoint, api_key, enabled, created_at) values
    (t, 'Inbound form endpoint', 'api', 'rpc/df_ingest', 'df_live_demo0001form', true, now() - interval '60 days'),
    (t, 'Accounting sync', 'webhook', 'https://hooks.example.com/docuflow', 'df_live_demo0002acct', false, now() - interval '30 days');

  insert into public.df_activity (tenant_id, document_id, kind, message, actor, created_at)
  select t, d.id,
    case d.status when 'in_review' then 'review' when 'changes_requested' then 'changes'
                  when 'sent' then 'sent' when 'client_approved' then 'approved' else 'updated' end,
    d.number || ' — ' || d.title, 'Ehab Mahmoud', d.updated_at
  from public.df_documents d where d.tenant_id = t order by d.updated_at desc limit 6;

  -- A second workspace, used to prove tenant isolation: its rows must never be
  -- visible to the demo account.
  insert into public.df_tenants (id, name, brand, plan)
  values ('22222222-2222-4222-8222-222222222222', 'Other Office Ltd', brand, 'Pilot');

  insert into public.df_members (tenant_id, user_id, email, full_name, role)
  select '22222222-2222-4222-8222-222222222222', u2.id, 'other@docuflow.app', 'Other Owner', 'owner'
  from auth.users u2 where u2.email = 'other@docuflow.app' limit 1;

  insert into public.df_customers (tenant_id, name, company, email)
  values ('22222222-2222-4222-8222-222222222222', 'Confidential Client', 'Other Office Ltd', 'private@otheroffice.example');

  insert into public.df_documents (tenant_id, number, title, type, status, data, items, tags, portal_token)
  values ('22222222-2222-4222-8222-222222222222', 'QT-2026-9001', 'Other office private quotation', 'Quotation', 'draft',
          jsonb_build_object('client_name','Confidential Client','currency','USD'), '[]'::jsonb, array[]::text[], 'tok-other-9001');

  raise notice 'DocuFlow demo seeded';
end $$;
