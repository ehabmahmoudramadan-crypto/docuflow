import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, Paperclip, Plus, Save, Trash2, X, History, Lock, ArrowRight, Download, Loader2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { Empty, Field, PageHead } from '../components/ui';
import { Paper } from '../components/Paper';
import { canEdit, docTotal, money, totals } from '../lib/format';
import { attachmentUrl, removeAttachmentObject, uploadAttachment } from '../lib/db';
import { toast } from '../lib/toast';
import type { Doc, LineItem, Role } from '../lib/types';

const ROLES: Role[] = ['owner', 'admin', 'manager', 'agent', 'viewer'];

export default function DocumentEditor() {
  const { ws, role, saveDocument, saveVersion, advance } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const docs = (ws?.documents ?? []).filter((d) => d.status !== 'archived');
  const id = params.get('doc');
  const doc = docs.find((d) => d.id === id) ?? docs[0] ?? null;

  const [draft, setDraft] = useState<Doc | null>(doc);
  const [newTag, setNewTag] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [hotVar, setHotVar] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fieldRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => { setDraft(doc); }, [doc?.id]);

  useEffect(() => {
    if (doc && !id) { params.set('doc', doc.id); setParams(params, { replace: true }); }
  }, [doc?.id]);

  const template = ws?.templates.find((t) => t.id === draft?.template_id) ?? null;
  const t = useMemo(() => totals(draft?.items ?? [], draft?.data?.discount ?? 0), [draft?.items, draft?.data?.discount]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(doc);

  if (!doc || !draft) {
    return (
      <div className="page-enter">
        <PageHead title="Document Editor" sub="Open a document to edit its fields, items and identity." />
        <div className="card"><Empty title="No document open" body="Create a document from Templates or Documents." /></div>
      </div>
    );
  }

  const setData = (k: string, v: string | number) => setDraft({ ...draft, data: { ...draft.data, [k]: v } });
  const setItem = (i: number, patch: Partial<LineItem>) => {
    const items = draft.items.map((it, idx) => (idx === i ? { ...it, ...patch } : it));
    setDraft({ ...draft, items });
  };
  const addItem = () => setDraft({ ...draft, items: [...draft.items, { description: '', qty: 1, unit_price: 0, tax_rate: 0 }] });
  const removeItem = (i: number) => setDraft({ ...draft, items: draft.items.filter((_, idx) => idx !== i) });

  const save = async () => {
    setBusy(true);
    try {
      await saveDocument(draft.id, {
        title: draft.title, data: draft.data, items: draft.items, tags: draft.tags,
        attachments: draft.attachments, allowed_roles: draft.allowed_roles,
      });
    } finally { setBusy(false); }
  };

  const attach = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    const added: Doc['attachments'] = [];
    let failed = 0;
    for (const f of Array.from(files)) {
      try {
        const path = await uploadAttachment(draft.tenant_id, draft.id, f);
        added.push({ name: f.name, size: f.size, kind: f.type || 'file', path });
      } catch {
        added.push({ name: f.name, size: f.size, kind: f.type || 'file' });
        failed++;
      }
    }
    const next = { ...draft, attachments: [...draft.attachments, ...added] };
    setDraft(next);
    await saveDocument(draft.id, { attachments: next.attachments }, { silent: true });
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
    if (failed) toast.error('Some files were not uploaded', 'They are recorded by name only');
    else toast.success('Attachment uploaded', `${added.length} file${added.length > 1 ? 's' : ''} stored with the document`);
  };

  const openAttachment = async (path?: string) => {
    if (!path) return;
    try {
      const url = await attachmentUrl(path);
      if (url) window.open(url, '_blank', 'noopener');
    } catch {
      toast.error('Could not open the file');
    }
  };

  const dropAttachment = async (index: number) => {
    const a = draft.attachments[index];
    const next = { ...draft, attachments: draft.attachments.filter((_, i) => i !== index) };
    setDraft(next);
    await saveDocument(draft.id, { attachments: next.attachments }, { silent: true });
    if (a.path) { try { await removeAttachmentObject(a.path); } catch { /* object already gone */ } }
    toast.success('Attachment removed');
  };

  const toggleRole = (r: Role) => {
    const has = draft.allowed_roles.includes(r);
    setDraft({ ...draft, allowed_roles: has ? draft.allowed_roles.filter((x) => x !== r) : [...draft.allowed_roles, r] });
  };

  const focusField = (variable: string) => {
    setHotVar(variable);
    const el = fieldRefs.current[variable];
    if (el) { el.focus(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    setTimeout(() => setHotVar(null), 1400);
  };

  return (
    <div className="page-enter">
      <PageHead title="Document Editor" sub="Fill the variable fields and the paper updates as you type.">
        <select className="select" style={{ width: 280 }} value={doc.id} onChange={(e) => { params.set('doc', e.target.value); setParams(params); }} aria-label="Document">
          {docs.map((d) => <option key={d.id} value={d.id}>{d.number} — {d.title}</option>)}
        </select>
        <button className="btn btn-outline" onClick={() => nav(`/preview?doc=${doc.id}`)}><Eye size={15} /> Preview</button>
        <button className="btn btn-outline" disabled={busy} onClick={() => void saveVersion(doc.id, 'Manual save from editor')}><History size={15} /> Save version</button>
        <button className="btn btn-primary" disabled={busy || !canEdit(role)} onClick={() => void save()}><Save size={15} /> {dirty ? 'Save' : 'Saved'}</button>
      </PageHead>

      <div className="split editor-split">
        <div className="col" style={{ gap: 14 }}>
          <div className="card">
            <div className="card-head">
              <h3>Document details</h3>
              <div className="grow" />
              <span className="badge draft">{doc.number}</span>
            </div>
            <div className="card-body col" style={{ gap: 14 }}>
              <Field label="Title">
                <input className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              </Field>
              <div className="grid grid-2" style={{ gap: 12 }}>
                <Field label="Client name">
                  <input ref={(el) => { fieldRefs.current.client_name = el; }} className={`input ${hotVar === 'client_name' ? 'hot' : ''}`} value={draft.data.client_name ?? ''} onChange={(e) => setData('client_name', e.target.value)} />
                </Field>
                <Field label="Client company">
                  <input className="input" value={draft.data.client_company ?? ''} onChange={(e) => setData('client_company', e.target.value)} />
                </Field>
                <Field label="Client email">
                  <input className="input" type="email" value={draft.data.client_email ?? ''} onChange={(e) => setData('client_email', e.target.value)} />
                </Field>
                <Field label="Project">
                  <input className="input" value={draft.data.project ?? ''} onChange={(e) => setData('project', e.target.value)} />
                </Field>
                <Field label="Issue date">
                  <input ref={(el) => { fieldRefs.current.date = el; }} className="input" type="date" value={draft.data.date ?? ''} onChange={(e) => setData('date', e.target.value)} />
                </Field>
                <Field label="Due date">
                  <input className="input" type="date" value={draft.data.due_date ?? ''} onChange={(e) => setData('due_date', e.target.value)} />
                </Field>
                <Field label="Currency">
                  <select className="select" value={draft.data.currency ?? 'USD'} onChange={(e) => setData('currency', e.target.value)}>
                    {['USD', 'EUR', 'EGP', 'GBP', 'AED', 'SAR'].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Discount">
                  <input className="input" type="number" min={0} value={draft.data.discount ?? 0} onChange={(e) => setData('discount', Number(e.target.value))} />
                </Field>
              </div>
              <Field label="Notes">
                <textarea className="textarea" value={draft.data.notes ?? ''} onChange={(e) => setData('notes', e.target.value)} placeholder="Anything the client should read on the document" />
              </Field>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3>Items and prices</h3>
              <div className="grow" />
              <button className="btn btn-outline btn-sm" onClick={addItem}><Plus size={14} /> Add item</button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th style={{ width: 80 }}>Qty</th>
                    <th style={{ width: 130 }}>Unit price</th>
                    <th style={{ width: 90 }}>Tax %</th>
                    <th className="num" style={{ width: 120 }}>Amount</th>
                    <th style={{ width: 48 }} />
                  </tr>
                </thead>
                <tbody>
                  {draft.items.map((it, i) => (
                    <tr key={i}>
                      <td><input className="input" style={{ height: 38 }} value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} placeholder="What is being billed" /></td>
                      <td><input className="input" style={{ height: 38 }} type="number" min={0} value={it.qty} onChange={(e) => setItem(i, { qty: Number(e.target.value) })} /></td>
                      <td><input className="input" style={{ height: 38 }} type="number" min={0} step="0.01" value={it.unit_price} onChange={(e) => setItem(i, { unit_price: Number(e.target.value) })} /></td>
                      <td><input className="input" style={{ height: 38 }} type="number" min={0} value={it.tax_rate} onChange={(e) => setItem(i, { tax_rate: Number(e.target.value) })} /></td>
                      <td className="num">{money(it.qty * it.unit_price, draft.data.currency)}</td>
                      <td><button className="btn btn-ghost btn-sm btn-icon" onClick={() => removeItem(i)} title="Remove"><Trash2 size={14} /></button></td>
                    </tr>
                  ))}
                  {!draft.items.length ? (
                    <tr><td colSpan={6}><span className="muted small">No items yet — add the first line.</span></td></tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <div className="card-foot">
              <div className="grow" />
              <div style={{ textAlign: 'right', fontSize: 13 }}>
                <div className="muted small">Subtotal {money(t.subtotal, draft.data.currency)} · Tax {money(t.tax, draft.data.currency)}</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 600 }}>{money(t.total, draft.data.currency)}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-2" style={{ gap: 14 }}>
            <div className="card">
              <div className="card-head"><h3>Tags</h3></div>
              <div className="card-body col" style={{ gap: 10 }}>
                <div className="row wrap" style={{ gap: 6 }}>
                  {draft.tags.map((tg) => (
                    <span className="tag" key={tg}>
                      {tg}
                      <button onClick={() => setDraft({ ...draft, tags: draft.tags.filter((x) => x !== tg) })} aria-label={`Remove ${tg}`}><X size={11} /></button>
                    </span>
                  ))}
                  {!draft.tags.length ? <span className="small muted">No tags</span> : null}
                </div>
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = newTag.trim();
                    if (v && !draft.tags.includes(v)) setDraft({ ...draft, tags: [...draft.tags, v] });
                    setNewTag('');
                  }}
                >
                  <input className="input" value={newTag} onChange={(e) => setNewTag(e.target.value)} placeholder="Add a tag" />
                  <button className="btn btn-outline" type="submit">Add</button>
                </form>
              </div>
            </div>

            <div className="card">
              <div className="card-head"><h3>Access permissions</h3></div>
              <div className="card-body col" style={{ gap: 10 }}>
                <div className="small muted"><Lock size={12} /> Only the roles ticked here can open this document.</div>
                <div className="row wrap" style={{ gap: 8 }}>
                  {ROLES.map((r) => (
                    <label className="check" key={r}>
                      <input type="checkbox" checked={draft.allowed_roles.includes(r)} onChange={() => toggleRole(r)} />
                      <span style={{ textTransform: 'capitalize' }}>{r}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3>Attachments</h3>
              <div className="grow" />
              <button className="btn btn-outline btn-sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                {uploading ? <Loader2 size={14} className="spin" /> : <Paperclip size={14} />} {uploading ? 'Uploading…' : 'Add file'}
              </button>
              <input ref={fileRef} type="file" multiple hidden onChange={(e) => void attach(e.target.files)} />
            </div>
            <div className="card-body">
              {draft.attachments.length ? (
                <div className="col" style={{ gap: 8 }}>
                  {draft.attachments.map((a, i) => (
                    <div key={`${a.name}-${i}`} className="row" style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
                      <Paperclip size={14} className="muted" />
                      <div className="grow">
                        <div style={{ fontSize: 13 }}>{a.name}</div>
                        <div className="cell-sub">
                          {Math.max(1, Math.round(a.size / 1024))} KB · {a.kind}
                          {a.path ? ' · stored' : ' · name only'}
                        </div>
                      </div>
                      {a.path ? <button className="btn btn-ghost btn-sm btn-icon" title="Open" onClick={() => void openAttachment(a.path)}><Download size={14} /></button> : null}
                      <button className="btn btn-ghost btn-sm btn-icon" title="Remove" onClick={() => void dropAttachment(i)}><X size={14} /></button>
                    </div>
                  ))}
                </div>
              ) : <div className="small muted">No attachments.</div>}
            </div>
          </div>
        </div>

        <div className="col" style={{ gap: 12, position: 'sticky', top: 88 }}>
          <div className="row" style={{ gap: 8 }}>
            <span className="small muted">Live preview</span>
            <div className="grow" />
            <button className="btn btn-ghost btn-sm" onClick={() => nav(`/preview?doc=${doc.id}`)}>Open full preview <ArrowRight size={13} /></button>
          </div>
          <div className="stage" style={{ padding: 14 }}>
            <Paper doc={draft} template={template} highlight hotVar={hotVar} onVarClick={focusField} companyName={ws?.tenant.name} />
          </div>
          <div className="card card-pad small muted">
            Current total <strong style={{ color: 'var(--ink)' }}>{money(docTotal(draft), draft.data.currency)}</strong> · status <strong style={{ color: 'var(--ink)' }}>{draft.status.replace(/_/g, ' ')}</strong>
          </div>
          {canEdit(role) && draft.status === 'draft' ? (
            <button className="btn btn-outline" onClick={async () => { await saveDocument(draft.id, { data: draft.data, items: draft.items, title: draft.title }, { silent: true }); const r = await advance(draft.id, 'review'); toast.success(r.message ?? 'Sent for review'); }}>
              Send for review
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
