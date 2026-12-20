import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  Activity, Approval, Customer, Doc, DocVersion, Integration, Member, Template, Tenant, Workflow, Workspace,
} from './types';
import { seedWorkspace } from './seed';

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const DEMO_EMAIL = 'demo@docuflow.app';
export const DEMO_PASSWORD = 'DocuFlow-Demo-2026';

export const remoteEnabled = Boolean(URL && KEY);

export const supabase: SupabaseClient | null = remoteEnabled
  ? createClient(URL!, KEY!, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

/* ------------------------------------------------------------------ */
/* Local fallback store — used only when no backend is configured.     */
/* ------------------------------------------------------------------ */

const LS_KEY = 'docuflow.workspace.v1';

function readLocal(): Workspace {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw) as Workspace;
  } catch {
    /* ignore */
  }
  const seeded = seedWorkspace();
  localStorage.setItem(LS_KEY, JSON.stringify(seeded));
  return seeded;
}

export function writeLocal(ws: Workspace) {
  localStorage.setItem(LS_KEY, JSON.stringify(ws));
}

export function resetLocal() {
  localStorage.removeItem(LS_KEY);
}

/* ------------------------------------------------------------------ */
/* Remote reads                                                        */
/* ------------------------------------------------------------------ */

const TABLES = {
  members: 'df_members',
  tenants: 'df_tenants',
  customers: 'df_customers',
  templates: 'df_templates',
  documents: 'df_documents',
  versions: 'df_document_versions',
  approvals: 'df_approvals',
  workflows: 'df_workflows',
  integrations: 'df_integrations',
  activity: 'df_activity',
} as const;

export class BackendError extends Error {}

export async function signIn(email: string, password: string) {
  if (!supabase) throw new BackendError('No backend configured');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new BackendError(error.message);
  return data.user;
}

export async function signOut() {
  if (supabase) await supabase.auth.signOut();
}

export async function currentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export async function loadWorkspace(): Promise<Workspace> {
  if (!supabase) return readLocal();
  const user = await currentUser();
  if (!user) throw new BackendError('Not signed in');

  const { data: memberRows, error: mErr } = await supabase
    .from(TABLES.members)
    .select('*')
    .eq('user_id', user.id)
    .limit(1);
  if (mErr) throw new BackendError(mErr.message);
  const member = (memberRows?.[0] as Member) ?? null;
  if (!member) throw new BackendError('This account is not a member of any workspace');

  const tenantId = member.tenant_id;
  const [tenant, members, customers, templates, documents, versions, approvals, workflows, integrations, activity] =
    await Promise.all([
      supabase.from(TABLES.tenants).select('*').eq('id', tenantId).single(),
      supabase.from(TABLES.members).select('*').eq('tenant_id', tenantId).order('created_at'),
      supabase.from(TABLES.customers).select('*').eq('tenant_id', tenantId).order('name'),
      supabase.from(TABLES.templates).select('*').eq('tenant_id', tenantId).order('updated_at', { ascending: false }),
      supabase.from(TABLES.documents).select('*').eq('tenant_id', tenantId).order('updated_at', { ascending: false }),
      supabase.from(TABLES.versions).select('*').eq('tenant_id', tenantId).order('version', { ascending: false }),
      supabase.from(TABLES.approvals).select('*').eq('tenant_id', tenantId).order('created_at', { ascending: false }),
      supabase.from(TABLES.workflows).select('*').eq('tenant_id', tenantId).order('created_at'),
      supabase.from(TABLES.integrations).select('*').eq('tenant_id', tenantId).order('created_at'),
      supabase.from(TABLES.activity).select('*').eq('tenant_id', tenantId).order('created_at', { ascending: false }).limit(200),
    ]);

  for (const r of [tenant, members, customers, templates, documents, versions, approvals, workflows, integrations, activity]) {
    if (r.error) throw new BackendError(r.error.message);
  }

  return {
    tenant: tenant.data as Tenant,
    member,
    members: (members.data ?? []) as Member[],
    customers: (customers.data ?? []) as Customer[],
    templates: (templates.data ?? []) as Template[],
    documents: (documents.data ?? []) as Doc[],
    versions: (versions.data ?? []) as DocVersion[],
    approvals: (approvals.data ?? []) as Approval[],
    workflows: (workflows.data ?? []) as Workflow[],
    integrations: (integrations.data ?? []) as Integration[],
    activity: (activity.data ?? []) as Activity[],
  };
}

/* ------------------------------------------------------------------ */
/* Remote writes — each returns the row the database accepted.         */
/* ------------------------------------------------------------------ */

async function insert<T>(table: string, row: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new BackendError('No backend configured');
  const { data, error } = await supabase.from(table).insert(row).select().single();
  if (error) throw new BackendError(error.message);
  return data as T;
}

async function update<T>(table: string, id: string, patch: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new BackendError('No backend configured');
  const { data, error } = await supabase.from(table).update(patch).eq('id', id).select().single();
  if (error) throw new BackendError(error.message);
  return data as T;
}

async function remove(table: string, id: string): Promise<void> {
  if (!supabase) throw new BackendError('No backend configured');
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) throw new BackendError(error.message);
}

export const api = {
  insertCustomer: (row: Record<string, unknown>) => insert<Customer>(TABLES.customers, row),
  updateCustomer: (id: string, patch: Record<string, unknown>) => update<Customer>(TABLES.customers, id, patch),
  deleteCustomer: (id: string) => remove(TABLES.customers, id),

  insertTemplate: (row: Record<string, unknown>) => insert<Template>(TABLES.templates, row),
  updateTemplate: (id: string, patch: Record<string, unknown>) => update<Template>(TABLES.templates, id, patch),
  deleteTemplate: (id: string) => remove(TABLES.templates, id),

  insertDocument: (row: Record<string, unknown>) => insert<Doc>(TABLES.documents, row),
  updateDocument: (id: string, patch: Record<string, unknown>) => update<Doc>(TABLES.documents, id, patch),
  deleteDocument: (id: string) => remove(TABLES.documents, id),

  insertVersion: (row: Record<string, unknown>) => insert<DocVersion>(TABLES.versions, row),
  insertApproval: (row: Record<string, unknown>) => insert<Approval>(TABLES.approvals, row),
  updateApproval: (id: string, patch: Record<string, unknown>) => update<Approval>(TABLES.approvals, id, patch),

  insertWorkflow: (row: Record<string, unknown>) => insert<Workflow>(TABLES.workflows, row),
  updateWorkflow: (id: string, patch: Record<string, unknown>) => update<Workflow>(TABLES.workflows, id, patch),
  deleteWorkflow: (id: string) => remove(TABLES.workflows, id),

  insertIntegration: (row: Record<string, unknown>) => insert<Integration>(TABLES.integrations, row),
  updateIntegration: (id: string, patch: Record<string, unknown>) => update<Integration>(TABLES.integrations, id, patch),
  deleteIntegration: (id: string) => remove(TABLES.integrations, id),

  insertActivity: (row: Record<string, unknown>) => insert<Activity>(TABLES.activity, row),
  updateTenant: (id: string, patch: Record<string, unknown>) => update<Tenant>(TABLES.tenants, id, patch),
  updateMember: (id: string, patch: Record<string, unknown>) => update<Member>(TABLES.members, id, patch),
};

/* ------------------------------------------------------------------ */
/* Public customer portal — security-definer RPC, no auth required.    */
/* ------------------------------------------------------------------ */

export interface PortalPayload {
  document: Doc;
  versions: DocVersion[];
  customer: Customer | null;
  tenant_name: string;
}

export async function fetchPortal(token: string): Promise<PortalPayload | null> {
  if (!supabase) {
    const ws = readLocal();
    const doc = ws.documents.find((d) => d.portal_token === token);
    if (!doc) return null;
    return {
      document: doc,
      versions: ws.versions.filter((v) => v.document_id === doc.id),
      customer: ws.customers.find((c) => c.id === doc.customer_id) ?? null,
      tenant_name: ws.tenant.name,
    };
  }
  const { data, error } = await supabase.rpc('df_portal_get', { p_token: token });
  if (error) throw new BackendError(error.message);
  return (data as PortalPayload) ?? null;
}

export async function portalDecision(token: string, decision: 'approved' | 'changes_requested', comment: string) {
  if (!supabase) throw new BackendError('No backend configured');
  const { error } = await supabase.rpc('df_portal_decide', { p_token: token, p_decision: decision, p_comment: comment });
  if (error) throw new BackendError(error.message);
}

export async function ingestDocument(apiKey: string, payload: Record<string, unknown>) {
  if (!supabase) throw new BackendError('No backend configured');
  const { data, error } = await supabase.rpc('df_ingest', { p_key: apiKey, p_payload: payload });
  if (error) throw new BackendError(error.message);
  return data as { id: string; number: string };
}

/* ------------------------------------------------------------------ */
/* Attachment storage — private bucket, path starts with the tenant id  */
/* ------------------------------------------------------------------ */

const BUCKET = 'df-attachments';

export async function uploadAttachment(tenantId: string, docId: string, file: File): Promise<string> {
  if (!supabase) throw new BackendError('No backend configured');
  const safe = file.name.replace(/[^\w.\-]+/g, '_').slice(-80);
  const path = `${tenantId}/${docId}/${Date.now()}-${safe}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false });
  if (error) throw new BackendError(error.message);
  return path;
}

export async function attachmentUrl(path: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error) throw new BackendError(error.message);
  return data.signedUrl;
}

export async function removeAttachmentObject(path: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw new BackendError(error.message);
}

export const backendInfo = { url: URL ?? null, remoteEnabled };
