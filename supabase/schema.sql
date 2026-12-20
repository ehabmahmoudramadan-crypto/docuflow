-- DocuFlow schema — real Postgres with row-level tenant isolation.
-- Runs in the shared Supabase project; every table is prefixed df_ so the
-- suite's other products keep their own namespace.

create extension if not exists pgcrypto;

/* ------------------------------------------------------------------ */
/* Tenancy                                                             */
/* ------------------------------------------------------------------ */

create table if not exists public.df_tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text,
  brand jsonb not null default '{}'::jsonb,
  plan text not null default 'Pilot',
  created_at timestamptz not null default now()
);

create table if not exists public.df_members (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.df_tenants(id) on delete cascade,
  user_id uuid not null,
  email text,
  full_name text,
  role text not null default 'agent' check (role in ('owner','admin','manager','agent','viewer')),
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);

-- Membership test used by every policy. Security definer so a policy can
-- read df_members without recursing through its own RLS.
create or replace function public.df_is_member(t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.df_members m where m.tenant_id = t and m.user_id = auth.uid());
$$;

create or replace function public.df_can_write(t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.df_members m
    where m.tenant_id = t and m.user_id = auth.uid()
      and m.role in ('owner','admin','manager','agent')
  );
$$;

create or replace function public.df_is_admin(t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.df_members m
    where m.tenant_id = t and m.user_id = auth.uid()
      and m.role in ('owner','admin')
  );
$$;

/* ------------------------------------------------------------------ */
/* Business tables                                                     */
/* ------------------------------------------------------------------ */

create table if not exists public.df_customers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.df_tenants(id) on delete cascade,
  name text not null,
  company text,
  email text,
  phone text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.df_templates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.df_tenants(id) on delete cascade,
  name text not null,
  type text not null,
  description text,
  blocks jsonb not null default '[]'::jsonb,
  brand jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.df_documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.df_tenants(id) on delete cascade,
  number text not null,
  title text not null,
  type text not null,
  customer_id uuid references public.df_customers(id) on delete set null,
  template_id uuid references public.df_templates(id) on delete set null,
  status text not null default 'draft'
    check (status in ('draft','in_review','changes_requested','manager_approved','sent','client_approved','archived')),
  data jsonb not null default '{}'::jsonb,
  items jsonb not null default '[]'::jsonb,
  tags text[] not null default '{}',
  attachments jsonb not null default '[]'::jsonb,
  allowed_roles text[] not null default '{owner,admin,manager,agent}',
  portal_token text not null unique,
  owner_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create table if not exists public.df_document_versions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.df_tenants(id) on delete cascade,
  document_id uuid not null references public.df_documents(id) on delete cascade,
  version int not null,
  snapshot jsonb not null default '{}'::jsonb,
  note text,
  actor text,
  created_at timestamptz not null default now()
);

create table if not exists public.df_approvals (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.df_tenants(id) on delete cascade,
  document_id uuid not null references public.df_documents(id) on delete cascade,
  step text not null check (step in ('review','manager','client','final')),
  status text not null check (status in ('pending','approved','changes_requested')),
  actor text,
  comment text,
  created_at timestamptz not null default now()
);

create table if not exists public.df_workflows (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.df_tenants(id) on delete cascade,
  name text not null,
  trigger text not null,
  action text not null,
  config jsonb not null default '{}'::jsonb,
  enabled boolean not null default true,
  runs int not null default 0,
  last_run_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.df_integrations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.df_tenants(id) on delete cascade,
  name text not null,
  kind text not null default 'api',
  endpoint text,
  api_key text not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.df_activity (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.df_tenants(id) on delete cascade,
  document_id uuid references public.df_documents(id) on delete cascade,
  kind text not null,
  message text not null,
  actor text,
  created_at timestamptz not null default now()
);

create index if not exists df_documents_tenant_idx on public.df_documents (tenant_id, updated_at desc);
create index if not exists df_documents_customer_idx on public.df_documents (customer_id);
create index if not exists df_versions_doc_idx on public.df_document_versions (document_id, version desc);
create index if not exists df_approvals_doc_idx on public.df_approvals (document_id);
create index if not exists df_activity_tenant_idx on public.df_activity (tenant_id, created_at desc);

/* ------------------------------------------------------------------ */
/* Row level security — every table, tenant isolation on every row     */
/* ------------------------------------------------------------------ */

alter table public.df_tenants enable row level security;
alter table public.df_members enable row level security;
alter table public.df_customers enable row level security;
alter table public.df_templates enable row level security;
alter table public.df_documents enable row level security;
alter table public.df_document_versions enable row level security;
alter table public.df_approvals enable row level security;
alter table public.df_workflows enable row level security;
alter table public.df_integrations enable row level security;
alter table public.df_activity enable row level security;

do $$
declare t text;
begin
  foreach t in array array['df_customers','df_templates','df_documents','df_document_versions','df_approvals','df_workflows','df_integrations','df_activity']
  loop
    execute format('drop policy if exists %I_select on public.%I', t, t);
    execute format('drop policy if exists %I_insert on public.%I', t, t);
    execute format('drop policy if exists %I_update on public.%I', t, t);
    execute format('drop policy if exists %I_delete on public.%I', t, t);
    execute format('create policy %I_select on public.%I for select using (public.df_is_member(tenant_id))', t, t);
    execute format('create policy %I_insert on public.%I for insert with check (public.df_can_write(tenant_id))', t, t);
    execute format('create policy %I_update on public.%I for update using (public.df_can_write(tenant_id)) with check (public.df_can_write(tenant_id))', t, t);
    execute format('create policy %I_delete on public.%I for delete using (public.df_can_write(tenant_id))', t, t);
  end loop;
end $$;

drop policy if exists df_tenants_select on public.df_tenants;
create policy df_tenants_select on public.df_tenants for select using (public.df_is_member(id));
drop policy if exists df_tenants_update on public.df_tenants;
create policy df_tenants_update on public.df_tenants for update using (public.df_is_admin(id)) with check (public.df_is_admin(id));

drop policy if exists df_members_select on public.df_members;
create policy df_members_select on public.df_members for select using (user_id = auth.uid() or public.df_is_member(tenant_id));
drop policy if exists df_members_update on public.df_members;
create policy df_members_update on public.df_members for update using (public.df_is_admin(tenant_id)) with check (public.df_is_admin(tenant_id));
drop policy if exists df_members_insert on public.df_members;
create policy df_members_insert on public.df_members for insert with check (public.df_is_admin(tenant_id));

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

/* ------------------------------------------------------------------ */
/* Client portal — token in the URL, no session, one document only     */
/* ------------------------------------------------------------------ */

create or replace function public.df_portal_get(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  d public.df_documents;
  t public.df_tenants;
  c public.df_customers;
  vers jsonb;
begin
  select * into d from public.df_documents where portal_token = p_token;
  if d.id is null then return null; end if;
  select * into t from public.df_tenants where id = d.tenant_id;
  if d.customer_id is not null then
    select * into c from public.df_customers where id = d.customer_id;
  end if;
  select coalesce(jsonb_agg(to_jsonb(v) order by v.version desc), '[]'::jsonb) into vers
    from public.df_document_versions v where v.document_id = d.id;
  return jsonb_build_object(
    'document', to_jsonb(d),
    'versions', vers,
    'customer', case when c.id is null then null else to_jsonb(c) end,
    'tenant_name', t.name
  );
end $$;

create or replace function public.df_portal_decide(p_token text, p_decision text, p_comment text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  d public.df_documents;
  new_status text;
begin
  select * into d from public.df_documents where portal_token = p_token;
  if d.id is null then raise exception 'Unknown document link'; end if;
  if p_decision not in ('approved','changes_requested') then raise exception 'Unsupported decision'; end if;

  new_status := case when p_decision = 'approved' then 'client_approved' else 'changes_requested' end;

  insert into public.df_approvals (tenant_id, document_id, step, status, actor, comment)
  values (d.tenant_id, d.id, 'client', p_decision, 'Client', p_comment);

  update public.df_documents set status = new_status, updated_at = now() where id = d.id;

  insert into public.df_activity (tenant_id, document_id, kind, message, actor)
  values (d.tenant_id, d.id, p_decision,
          case when p_decision = 'approved' then d.number || ' approved by the client'
               else d.number || ' sent back by the client with changes requested' end,
          'Client');

  return jsonb_build_object('status', new_status);
end $$;

/* ------------------------------------------------------------------ */
/* Inbound API — a system posts form data, a quotation appears          */
/* ------------------------------------------------------------------ */

create or replace function public.df_ingest(p_key text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  i public.df_integrations;
  tpl public.df_templates;
  t public.df_tenants;
  client text;
  descr text;
  qty numeric;
  price numeric;
  new_id uuid;
  num text;
  prefix text := 'QT';
  seq int;
begin
  select * into i from public.df_integrations where api_key = p_key and enabled = true;
  if i.id is null then raise exception 'Invalid or disabled API key'; end if;
  select * into t from public.df_tenants where id = i.tenant_id;
  select * into tpl from public.df_templates
    where tenant_id = i.tenant_id and type = 'Quotation' order by updated_at desc limit 1;

  client := coalesce(p_payload->>'client_name', 'Unnamed client');
  descr := coalesce(p_payload->>'description', 'Inbound form submission');
  qty := coalesce(nullif(p_payload->>'qty','')::numeric, 1);
  price := coalesce(nullif(p_payload->>'unit_price','')::numeric, 0);

  select count(*) + 1 into seq from public.df_documents
    where tenant_id = i.tenant_id and type = 'Quotation'
      and number like 'QT-' || to_char(now(), 'YYYY') || '-%';
  num := prefix || '-' || to_char(now(), 'YYYY') || '-' || lpad(seq::text, 4, '0');

  insert into public.df_documents (tenant_id, number, title, type, template_id, status, data, items, tags, portal_token, owner_id)
  values (
    i.tenant_id, num, 'Quotation — ' || client, 'Quotation', tpl.id, 'draft',
    jsonb_build_object('client_name', client, 'date', to_char(now(), 'YYYY-MM-DD'), 'currency', 'USD', 'source', 'api'),
    jsonb_build_array(jsonb_build_object('description', descr, 'qty', qty, 'unit_price', price, 'tax_rate', 0)),
    array['api'],
    replace(gen_random_uuid()::text, '-', ''),
    null
  ) returning id into new_id;

  insert into public.df_activity (tenant_id, document_id, kind, message, actor)
  values (i.tenant_id, new_id, 'automation', num || ' created from the inbound API', 'Automation');

  return jsonb_build_object('id', new_id, 'number', num);
end $$;

grant execute on function public.df_portal_get(text) to anon, authenticated;
grant execute on function public.df_portal_decide(text, text, text) to anon, authenticated;
grant execute on function public.df_ingest(text, jsonb) to anon, authenticated;
