import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Activity, Approval, ApprovalStep, Customer, Doc, DocStatus, DocType, Integration, LineItem, Role,
  Template, Tenant, Workflow, Workspace,
} from './types';
import { api, DEMO_EMAIL, DEMO_PASSWORD, loadWorkspace, remoteEnabled, resetLocal, signIn, signOut, writeLocal } from './db';
import { addDays, nextNumber, today, uid } from './format';
import { toast } from './toast';

type ActionResult = { ok: boolean; message?: string };

interface StoreValue {
  ready: boolean;
  authed: boolean;
  email: string | null;
  ws: Workspace | null;
  error: string | null;
  localMode: boolean;
  role: Role;
  signInAs: (email: string, password: string) => Promise<void>;
  signInDemo: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refresh: () => Promise<void>;
  saveCustomer: (input: Partial<Customer> & { name: string }) => Promise<void>;
  removeCustomer: (id: string) => Promise<void>;
  saveTemplate: (input: Partial<Template> & { name: string; type: DocType }) => Promise<Template | null>;
  duplicateTemplate: (id: string) => Promise<void>;
  removeTemplate: (id: string) => Promise<void>;
  createDocument: (input: { type: DocType; templateId?: string | null; customerId?: string | null; title?: string; status?: DocStatus }) => Promise<Doc | null>;
  saveDocument: (id: string, patch: Partial<Doc>, opts?: { silent?: boolean }) => Promise<void>;
  archiveDocument: (id: string) => Promise<void>;
  restoreDocument: (id: string) => Promise<void>;
  removeDocument: (id: string) => Promise<void>;
  saveVersion: (id: string, note: string) => Promise<void>;
  advance: (id: string, action: 'review' | 'approve_manager' | 'send_client' | 'approve_final' | 'request_changes', comment?: string) => Promise<ActionResult>;
  saveWorkflow: (input: Partial<Workflow> & { name: string; trigger: string; action: string }) => Promise<void>;
  toggleWorkflow: (id: string, enabled: boolean) => Promise<void>;
  removeWorkflow: (id: string) => Promise<void>;
  runWorkflow: (id: string) => Promise<ActionResult>;
  saveIntegration: (input: Partial<Integration> & { name: string; kind: string }) => Promise<void>;
  toggleIntegration: (id: string, enabled: boolean) => Promise<void>;
  removeIntegration: (id: string) => Promise<void>;
  rotateKey: (id: string) => Promise<void>;
  saveTenant: (patch: Partial<Tenant>) => Promise<void>;
  saveMemberRole: (id: string, role: Role) => Promise<void>;
  log: (kind: string, message: string, documentId?: string | null) => Promise<void>;
  bulkCreate: (rows: Record<string, string>[], type: DocType, templateId: string | null) => Promise<number>;
}

const Ctx = createContext<StoreValue | null>(null);

export const useStore = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside provider');
  return v;
};

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<Workspace | null>(null);

  const localMode = !remoteEnabled;

  const commit = useCallback((next: Workspace) => {
    wsRef.current = next;
    setWs(next);
    if (localMode) writeLocal(next);
  }, [localMode]);

  const mutate = useCallback((fn: (w: Workspace) => Workspace) => {
    const cur = wsRef.current;
    if (!cur) return;
    commit(fn(structuredClone(cur)));
  }, [commit]);

  const load = useCallback(async () => {
    try {
      const data = await loadWorkspace();
      wsRef.current = data;
      setWs(data);
      setAuthed(true);
      setEmail(data.member?.email ?? null);
      setError(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not load the workspace';
      setError(msg);
      setAuthed(false);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (localMode) {
      void load();
      return;
    }
    void (async () => {
      const { currentUser } = await import('./db');
      const u = await currentUser();
      if (u) await load();
      else setReady(true);
    })();
  }, [load, localMode]);

  const signInAs = useCallback(async (e: string, p: string) => {
    setError(null);
    if (localMode) {
      await load();
      return;
    }
    await signIn(e, p);
    await load();
  }, [load, localMode]);

  const signInDemo = useCallback(async () => {
    if (localMode) {
      await load();
      return;
    }
    await signIn(DEMO_EMAIL, DEMO_PASSWORD);
    await load();
  }, [load, localMode]);

  const signOutUser = useCallback(async () => {
    if (!localMode) await signOut();
    if (localMode) resetLocal();
    wsRef.current = null;
    setWs(null);
    setAuthed(false);
    setEmail(null);
    setReady(true);
    if (localMode) window.location.reload();
  }, [localMode]);

  const refresh = useCallback(async () => { await load(); }, [load]);

  const tenantId = () => wsRef.current!.tenant.id;
  const me = () => wsRef.current!.member;

  const log = useCallback(async (kind: string, message: string, documentId?: string | null) => {
    const row: Activity = {
      id: uid(), tenant_id: tenantId(), document_id: documentId ?? null, kind, message,
      actor: me()?.full_name ?? me()?.email ?? 'You', created_at: new Date().toISOString(),
    };
    mutate((w) => { w.activity = [row, ...w.activity].slice(0, 200); return w; });
    if (!localMode) { try { await api.insertActivity(row as unknown as Record<string, unknown>); } catch { /* non-blocking */ } }
  }, [localMode, mutate]);

  /* ---------------- customers ---------------- */
  const saveCustomer = useCallback(async (input: Partial<Customer> & { name: string }) => {
    const cur = wsRef.current!;
    if (input.id) {
      const row = { ...input, tenant_id: cur.tenant.id } as Customer;
      mutate((w) => { w.customers = w.customers.map((c) => (c.id === row.id ? { ...c, ...row } : c)); return w; });
      if (!localMode) await api.updateCustomer(row.id, row as unknown as Record<string, unknown>);
      toast.success('Customer updated');
    } else {
      const row: Customer = {
        id: uid(), tenant_id: cur.tenant.id, name: input.name, company: input.company ?? null,
        email: input.email ?? null, phone: input.phone ?? null, notes: input.notes ?? null,
        created_at: new Date().toISOString(),
      };
      mutate((w) => { w.customers = [...w.customers, row].sort((a, b) => a.name.localeCompare(b.name)); return w; });
      if (!localMode) await api.insertCustomer(row as unknown as Record<string, unknown>);
      toast.success('Customer added', row.name);
    }
  }, [localMode, mutate]);

  const removeCustomer = useCallback(async (id: string) => {
    mutate((w) => { w.customers = w.customers.filter((c) => c.id !== id); return w; });
    if (!localMode) await api.deleteCustomer(id);
    toast.success('Customer deleted');
  }, [localMode, mutate]);

  /* ---------------- templates ---------------- */
  const saveTemplate = useCallback(async (input: Partial<Template> & { name: string; type: DocType }) => {
    const cur = wsRef.current!;
    if (input.id) {
      const patch = { ...input, updated_at: new Date().toISOString() };
      mutate((w) => { w.templates = w.templates.map((t) => (t.id === input.id ? { ...t, ...patch } as Template : t)); return w; });
      if (!localMode) await api.updateTemplate(input.id, patch as unknown as Record<string, unknown>);
      return wsRef.current!.templates.find((t) => t.id === input.id) ?? null;
    }
    const row: Template = {
      id: uid(), tenant_id: cur.tenant.id, name: input.name, type: input.type,
      description: input.description ?? null, blocks: input.blocks ?? [],
      brand: input.brand ?? cur.tenant.brand, created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    mutate((w) => { w.templates = [row, ...w.templates]; return w; });
    if (!localMode) await api.insertTemplate(row as unknown as Record<string, unknown>);
    return row;
  }, [localMode, mutate]);

  const duplicateTemplate = useCallback(async (id: string) => {
    const t = wsRef.current!.templates.find((x) => x.id === id);
    if (!t) return;
    await saveTemplate({ ...t, id: undefined, name: `${t.name} (copy)` });
    toast.success('Template duplicated', t.name);
  }, [saveTemplate]);

  const removeTemplate = useCallback(async (id: string) => {
    mutate((w) => { w.templates = w.templates.filter((t) => t.id !== id); return w; });
    if (!localMode) await api.deleteTemplate(id);
    toast.success('Template deleted');
  }, [localMode, mutate]);

  /* ---------------- documents ---------------- */
  const createDocument = useCallback(async (input: { type: DocType; templateId?: string | null; customerId?: string | null; title?: string; status?: DocStatus }) => {
    const cur = wsRef.current!;
    const customer = cur.customers.find((c) => c.id === input.customerId) ?? null;
    const tpl = cur.templates.find((t) => t.id === input.templateId) ?? cur.templates.find((t) => t.type === input.type) ?? null;
    const number = nextNumber(input.type, cur.documents);
    const row: Doc = {
      id: uid(), tenant_id: cur.tenant.id, number, title: input.title || `${input.type} — ${customer?.name ?? 'New document'}`,
      type: input.type, customer_id: input.customerId ?? null, template_id: tpl?.id ?? null,
      status: input.status ?? 'draft',
      data: {
        client_name: customer?.name ?? '', client_company: customer?.company ?? '', client_email: customer?.email ?? '',
        date: today(), due_date: addDays(14), currency: 'USD', discount: 0,
      },
      items: [], tags: [], attachments: [], allowed_roles: ['owner', 'admin', 'manager', 'agent'],
      portal_token: uid().replace(/-/g, '').slice(0, 24),
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(), archived_at: null,
      owner_id: cur.member.user_id,
    };
    mutate((w) => { w.documents = [row, ...w.documents]; return w; });
    if (!localMode) {
      const saved = await api.insertDocument(row as unknown as Record<string, unknown>);
      mutate((w) => { w.documents = w.documents.map((d) => (d.id === row.id ? saved : d)); return w; });
    }
    await log('created', `${number} created`, row.id);
    return row;
  }, [localMode, mutate, log]);

  const saveDocument = useCallback(async (id: string, patch: Partial<Doc>, opts?: { silent?: boolean }) => {
    const updated_at = new Date().toISOString();
    const clean = { ...patch };
    if (clean.data) clean.data = { ...clean.data };
    mutate((w) => {
      w.documents = w.documents.map((d) => (d.id === id ? { ...d, ...clean, updated_at } : d));
      return w;
    });
    if (!localMode) await api.updateDocument(id, { ...clean, updated_at } as unknown as Record<string, unknown>);
    if (!opts?.silent) toast.success('Saved', 'Changes stored');
  }, [localMode, mutate]);

  const archiveDocument = useCallback(async (id: string) => {
    await saveDocument(id, { status: 'archived', archived_at: new Date().toISOString() }, { silent: true });
    const d = wsRef.current!.documents.find((x) => x.id === id);
    await log('archived', `${d?.number ?? 'Document'} archived`, id);
    toast.success('Moved to archive');
  }, [saveDocument, log]);

  const restoreDocument = useCallback(async (id: string) => {
    await saveDocument(id, { status: 'draft', archived_at: null }, { silent: true });
    const d = wsRef.current!.documents.find((x) => x.id === id);
    await log('restored', `${d?.number ?? 'Document'} restored from archive`, id);
    toast.success('Restored to documents');
  }, [saveDocument, log]);

  const removeDocument = useCallback(async (id: string) => {
    mutate((w) => {
      w.documents = w.documents.filter((d) => d.id !== id);
      w.versions = w.versions.filter((v) => v.document_id !== id);
      w.approvals = w.approvals.filter((a) => a.document_id !== id);
      return w;
    });
    if (!localMode) await api.deleteDocument(id);
    toast.success('Document deleted');
  }, [localMode, mutate]);

  const saveVersion = useCallback(async (id: string, note: string) => {
    const d = wsRef.current!.documents.find((x) => x.id === id);
    if (!d) return;
    const prev = wsRef.current!.versions.filter((v) => v.document_id === id);
    const version = (prev.reduce((m, v) => Math.max(m, v.version), 0) || 0) + 1;
    const row = {
      id: uid(), tenant_id: d.tenant_id, document_id: id, version,
      snapshot: { doc: { title: d.title, items: d.items, data: d.data, status: d.status }, at: new Date().toISOString() },
      note: note || 'Manual save', actor: me()?.full_name ?? 'You', created_at: new Date().toISOString(),
    } as unknown as import('./types').DocVersion;
    mutate((w) => { w.versions = [row, ...w.versions]; return w; });
    if (!localMode) await api.insertVersion(row as unknown as Record<string, unknown>);
    toast.success(`Version ${version} saved`);
  }, [localMode, mutate]);

  const addApproval = useCallback(async (docId: string, step: ApprovalStep, status: 'pending' | 'approved' | 'changes_requested', comment?: string) => {
    const row: Approval = {
      id: uid(), tenant_id: tenantId(), document_id: docId, step, status,
      actor: status === 'changes_requested' ? 'Client' : me()?.full_name ?? 'You',
      comment: comment ?? null, created_at: new Date().toISOString(),
    };
    mutate((w) => { w.approvals = [row, ...w.approvals]; return w; });
    if (!localMode) await api.insertApproval(row as unknown as Record<string, unknown>);
  }, [localMode, mutate]);

  const advance = useCallback(async (
    id: string,
    action: 'review' | 'approve_manager' | 'send_client' | 'approve_final' | 'request_changes',
    comment?: string,
  ): Promise<ActionResult> => {
    const d = wsRef.current!.documents.find((x) => x.id === id);
    if (!d) return { ok: false, message: 'Document not found' };
    const set = async (status: DocStatus, msg: string, step?: ApprovalStep, astat?: 'pending' | 'approved' | 'changes_requested') => {
      await saveDocument(id, { status }, { silent: true });
      if (step && astat) await addApproval(id, step, astat, comment);
      await saveVersion(id, msg);
      await log(status, `${d.number}: ${msg}`, id);
      return { ok: true, message: msg };
    };
    switch (action) {
      case 'review':
        return set('in_review', 'Sent for review', 'review', 'pending');
      case 'approve_manager':
        return set('manager_approved', 'Manager approved', 'manager', 'approved');
      case 'send_client':
        return set('sent', 'Sent to client', 'client', 'pending');
      case 'approve_final':
        return set('client_approved', 'Final approval recorded', 'final', 'approved');
      case 'request_changes':
        return set('changes_requested', `Changes requested${comment ? `: ${comment}` : ''}`, 'review', 'changes_requested');
      default:
        return { ok: false };
    }
  }, [addApproval, log, saveDocument, saveVersion]);

  const bulkCreate = useCallback(async (rows: Record<string, string>[], type: DocType, templateId: string | null) => {
    let created = 0;
    for (const r of rows) {
      const name = r.client_name || r.name || r.client || '';
      const customer = wsRef.current!.customers.find((c) => c.name.toLowerCase() === name.toLowerCase());
      const doc = await createDocument({ type, templateId, customerId: customer?.id ?? null, title: `${type} — ${name || 'Bulk row'}` });
      if (!doc) continue;
      const qty = Number(r.qty ?? r.quantity ?? 1) || 1;
      const price = Number(r.unit_price ?? r.price ?? 0) || 0;
      const items: LineItem[] = r.description
        ? [{ description: r.description, qty, unit_price: price, tax_rate: 0 }]
        : doc.items;
      await saveDocument(doc.id, {
        data: { ...doc.data, client_name: name || doc.data.client_name, client_email: r.client_email || doc.data.client_email, currency: r.currency || 'USD' },
        items,
      }, { silent: true });
      created++;
    }
    await log('bulk', `${created} documents generated in bulk`);
    return created;
  }, [createDocument, log, saveDocument]);

  /* ---------------- workflows ---------------- */
  const saveWorkflow = useCallback(async (input: Partial<Workflow> & { name: string; trigger: string; action: string }) => {
    if (input.id) {
      mutate((w) => { w.workflows = w.workflows.map((x) => (x.id === input.id ? { ...x, ...input } as Workflow : x)); return w; });
      if (!localMode) await api.updateWorkflow(input.id, input as unknown as Record<string, unknown>);
      toast.success('Automation updated');
      return;
    }
    const row: Workflow = {
      id: uid(), tenant_id: tenantId(), name: input.name, trigger: input.trigger, action: input.action,
      config: input.config ?? {}, enabled: input.enabled ?? true, runs: 0, last_run_at: null,
      created_at: new Date().toISOString(),
    };
    mutate((w) => { w.workflows = [...w.workflows, row]; return w; });
    if (!localMode) await api.insertWorkflow(row as unknown as Record<string, unknown>);
    toast.success('Automation created', row.name);
  }, [localMode, mutate]);

  const toggleWorkflow = useCallback(async (id: string, enabled: boolean) => {
    mutate((w) => { w.workflows = w.workflows.map((x) => (x.id === id ? { ...x, enabled } : x)); return w; });
    if (!localMode) await api.updateWorkflow(id, { enabled });
    toast(enabled ? 'Automation enabled' : 'Automation paused');
  }, [localMode, mutate]);

  const removeWorkflow = useCallback(async (id: string) => {
    mutate((w) => { w.workflows = w.workflows.filter((x) => x.id !== id); return w; });
    if (!localMode) await api.deleteWorkflow(id);
    toast.success('Automation deleted');
  }, [localMode, mutate]);

  const bumpWorkflow = useCallback(async (id: string) => {
    const wf = wsRef.current!.workflows.find((x) => x.id === id);
    if (!wf) return;
    const patch = { runs: (wf.runs ?? 0) + 1, last_run_at: new Date().toISOString() };
    mutate((w) => { w.workflows = w.workflows.map((x) => (x.id === id ? { ...x, ...patch } : x)); return w; });
    if (!localMode) await api.updateWorkflow(id, patch);
  }, [localMode, mutate]);

  const runWorkflow = useCallback(async (id: string): Promise<ActionResult> => {
    const wf = wsRef.current!.workflows.find((x) => x.id === id);
    if (!wf) return { ok: false, message: 'Automation not found' };
    if (!wf.enabled) return { ok: false, message: 'This automation is paused' };

    if (wf.trigger === 'payment_due') {
      const days = Number((wf.config as { days?: number }).days ?? 7);
      const limit = Date.now() + days * 864e5;
      const due = wsRef.current!.documents.filter((d) => {
        if (d.type !== 'Invoice' || d.status === 'archived' || d.status === 'client_approved') return false;
        const dd = d.data?.due_date ? new Date(d.data.due_date + 'T00:00:00').getTime() : NaN;
        return Number.isFinite(dd) && dd <= limit;
      });
      for (const d of due) {
        await log('automation', `Payment due alert — ${d.number} (${d.data?.due_date ?? 'no due date'})`, d.id);
      }
      await bumpWorkflow(id);
      return { ok: true, message: due.length ? `${due.length} payment alert${due.length > 1 ? 's' : ''} created` : 'No invoices due in that window' };
    }

    if (wf.trigger === 'project_completed') {
      const certs = wsRef.current!.documents.filter(
        (d) => d.type === 'Project Completion Certificate' && d.status === 'client_approved',
      );
      const invoices = wsRef.current!.documents.filter((d) => d.type === 'Invoice');
      const missing = certs.filter((c) => !invoices.some((i) => i.data?.project && i.data.project === c.data?.project));
      let made = 0;
      for (const c of missing) {
        const inv = await createDocument({ type: 'Invoice', customerId: c.customer_id, title: `Invoice — ${c.data?.project ?? c.title}` });
        if (!inv) continue;
        await saveDocument(inv.id, {
          items: c.items.length ? c.items : [{ description: `Project completion — ${c.data?.project ?? c.title}`, qty: 1, unit_price: 0, tax_rate: 0 }],
          data: { ...inv.data, project: c.data?.project, client_name: c.data?.client_name },
        }, { silent: true });
        await log('automation', `Invoice ${inv.number} created from completed project ${c.data?.project ?? c.number}`, inv.id);
        made++;
      }
      await bumpWorkflow(id);
      return { ok: true, message: made ? `${made} invoice${made > 1 ? 's' : ''} generated` : 'No completed project needs an invoice' };
    }

    if (wf.trigger === 'form_submission') {
      return { ok: true, message: 'Listening on the inbound endpoint — a submission creates a quotation automatically' };
    }

    if (wf.trigger === 'bulk_csv') {
      return { ok: true, message: 'Run bulk generation from the Workflows page with a CSV file' };
    }

    await bumpWorkflow(id);
    return { ok: true, message: 'Automation ran' };
  }, [bumpWorkflow, createDocument, log, saveDocument]);

  /* ---------------- integrations ---------------- */
  const saveIntegration = useCallback(async (input: Partial<Integration> & { name: string; kind: string }) => {
    if (input.id) {
      mutate((w) => { w.integrations = w.integrations.map((x) => (x.id === input.id ? { ...x, ...input } as Integration : x)); return w; });
      if (!localMode) await api.updateIntegration(input.id, input as unknown as Record<string, unknown>);
      toast.success('Integration updated');
      return;
    }
    const row: Integration = {
      id: uid(), tenant_id: tenantId(), name: input.name, kind: input.kind,
      endpoint: input.endpoint ?? null, api_key: `df_live_${uid().replace(/-/g, '').slice(0, 12)}`,
      enabled: input.enabled ?? true, created_at: new Date().toISOString(),
    };
    mutate((w) => { w.integrations = [...w.integrations, row]; return w; });
    if (!localMode) await api.insertIntegration(row as unknown as Record<string, unknown>);
    toast.success('Integration created', row.name);
  }, [localMode, mutate]);

  const toggleIntegration = useCallback(async (id: string, enabled: boolean) => {
    mutate((w) => { w.integrations = w.integrations.map((x) => (x.id === id ? { ...x, enabled } : x)); return w; });
    if (!localMode) await api.updateIntegration(id, { enabled });
    toast(enabled ? 'Integration enabled' : 'Integration disabled');
  }, [localMode, mutate]);

  const removeIntegration = useCallback(async (id: string) => {
    mutate((w) => { w.integrations = w.integrations.filter((x) => x.id !== id); return w; });
    if (!localMode) await api.deleteIntegration(id);
    toast.success('Integration deleted');
  }, [localMode, mutate]);

  const rotateKey = useCallback(async (id: string) => {
    const key = `df_live_${uid().replace(/-/g, '').slice(0, 12)}`;
    mutate((w) => { w.integrations = w.integrations.map((x) => (x.id === id ? { ...x, api_key: key } : x)); return w; });
    if (!localMode) await api.updateIntegration(id, { api_key: key });
    toast.success('API key rotated');
  }, [localMode, mutate]);

  /* ---------------- settings ---------------- */
  const saveTenant = useCallback(async (patch: Partial<Tenant>) => {
    mutate((w) => { w.tenant = { ...w.tenant, ...patch }; return w; });
    if (!localMode) await api.updateTenant(wsRef.current!.tenant.id, patch as unknown as Record<string, unknown>);
    toast.success('Workspace settings saved');
  }, [localMode, mutate]);

  const saveMemberRole = useCallback(async (id: string, role: Role) => {
    mutate((w) => { w.members = w.members.map((m) => (m.id === id ? { ...m, role } : m)); return w; });
    if (!localMode) await api.updateMember(id, { role });
    toast.success('Role updated');
  }, [localMode, mutate]);

  const value = useMemo<StoreValue>(() => ({
    ready, authed, email, ws, error, localMode,
    role: ws?.member?.role ?? 'viewer',
    signInAs, signInDemo, signOutUser, refresh,
    saveCustomer, removeCustomer,
    saveTemplate, duplicateTemplate, removeTemplate,
    createDocument, saveDocument, archiveDocument, restoreDocument, removeDocument, saveVersion, advance,
    saveWorkflow, toggleWorkflow, removeWorkflow, runWorkflow,
    saveIntegration, toggleIntegration, removeIntegration, rotateKey,
    saveTenant, saveMemberRole, log, bulkCreate,
  }), [
    ready, authed, email, ws, error, localMode, signInAs, signInDemo, signOutUser, refresh,
    saveCustomer, removeCustomer, saveTemplate, duplicateTemplate, removeTemplate,
    createDocument, saveDocument, archiveDocument, restoreDocument, removeDocument, saveVersion, advance,
    saveWorkflow, toggleWorkflow, removeWorkflow, runWorkflow,
    saveIntegration, toggleIntegration, removeIntegration, rotateKey,
    saveTenant, saveMemberRole, log, bulkCreate,
  ]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useDoc = (id?: string | null) => {
  const { ws } = useStore();
  return ws?.documents.find((d) => d.id === id) ?? null;
};

export const useCustomerName = (id: string | null | undefined) => {
  const { ws } = useStore();
  return ws?.customers.find((c) => c.id === id)?.name ?? '—';
};
