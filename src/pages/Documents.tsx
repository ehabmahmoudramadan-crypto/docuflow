import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Archive, Eye, History, PenLine, Plus, Trash2, Filter, Paperclip, Lock } from 'lucide-react';
import { useStore } from '../lib/store';
import { Confirm, Empty, Field, Modal, PageHead, SearchInput, StatusBadge } from '../components/ui';
import { DOC_PREFIX, canEdit, docTotal, money, relative } from '../lib/format';
import { DOC_TYPES, type Doc, type DocStatus, type DocType } from '../lib/types';

const STATUS_FILTERS: { id: 'all' | DocStatus; label: string }[] = [
  { id: 'all', label: 'All statuses' },
  { id: 'draft', label: 'Draft' },
  { id: 'in_review', label: 'In review' },
  { id: 'changes_requested', label: 'Changes requested' },
  { id: 'manager_approved', label: 'Manager approved' },
  { id: 'sent', label: 'Sent to client' },
  { id: 'client_approved', label: 'Final approval' },
];

export default function Documents() {
  const { ws, role, createDocument, archiveDocument, removeDocument } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();

  const [q, setQ] = useState(params.get('q') ?? '');
  const [type, setType] = useState<'all' | DocType>('all');
  const [status, setStatus] = useState<'all' | DocStatus>('all');
  const [tag, setTag] = useState<string>('all');
  const [newOpen, setNewOpen] = useState(params.get('new') === '1');
  const [newType, setNewType] = useState<DocType>('Quotation');
  const [newCustomer, setNewCustomer] = useState<string>('');
  const [newTitle, setNewTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<Doc | null>(null);
  const [historyFor, setHistoryFor] = useState<Doc | null>(null);

  useEffect(() => { setQ(params.get('q') ?? ''); }, [params]);
  useEffect(() => { if (params.get('new') === '1') setNewOpen(true); }, [params]);

  const docs = ws?.documents ?? [];
  const customers = ws?.customers ?? [];
  const allTags = useMemo(() => Array.from(new Set(docs.flatMap((d) => d.tags ?? []))).sort(), [docs]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return docs
      .filter((d) => d.status !== 'archived')
      .filter((d) => (type === 'all' ? true : d.type === type))
      .filter((d) => (status === 'all' ? true : d.status === status))
      .filter((d) => (tag === 'all' ? true : (d.tags ?? []).includes(tag)))
      .filter((d) => {
        if (!needle) return true;
        const client = customers.find((c) => c.id === d.customer_id)?.name ?? d.data?.client_name ?? '';
        return [d.title, d.number, d.type, client, d.data?.client_company ?? '', ...(d.tags ?? [])]
          .join(' ').toLowerCase().includes(needle);
      })
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }, [docs, q, type, status, tag, customers]);

  const submitNew = async () => {
    setBusy(true);
    try {
      const d = await createDocument({ type: newType, customerId: newCustomer || null, title: newTitle || undefined });
      setNewOpen(false);
      setNewTitle('');
      params.delete('new');
      setParams(params, { replace: true });
      if (d) nav(`/editor?doc=${d.id}`);
    } finally {
      setBusy(false);
    }
  };

  const versions = (id: string) => (ws?.versions ?? []).filter((v) => v.document_id === id).sort((a, b) => b.version - a.version);

  return (
    <div className="page-enter">
      <PageHead title="Documents" sub="Every document in the office: categories, tags, versions and who can open what.">
        {canEdit(role) ? (
          <button className="btn btn-primary" onClick={() => setNewOpen(true)}><Plus size={16} /> New document</button>
        ) : null}
      </PageHead>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body row wrap" style={{ gap: 10 }}>
          <SearchInput value={q} onChange={setQ} placeholder="Search by name, number or client" />
          <div className="row" style={{ gap: 8, marginLeft: 'auto' }}>
            <Filter size={15} className="muted" />
            <select className="select" style={{ width: 168 }} value={type} onChange={(e) => setType(e.target.value as typeof type)} aria-label="Category">
              <option value="all">All categories</option>
              {DOC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select className="select" style={{ width: 176 }} value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status">
              {STATUS_FILTERS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <select className="select" style={{ width: 148 }} value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Tag">
              <option value="all">All tags</option>
              {allTags.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>{filtered.length} document{filtered.length === 1 ? '' : 's'}</h3>
          <div className="grow" />
          {(q || type !== 'all' || status !== 'all' || tag !== 'all') ? (
            <button className="btn btn-ghost btn-sm" onClick={() => { setQ(''); setType('all'); setStatus('all'); setTag('all'); }}>Clear filters</button>
          ) : null}
        </div>
        {filtered.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Category</th>
                  <th>Client</th>
                  <th>Status</th>
                  <th>Tags</th>
                  <th className="num">Total</th>
                  <th className="num">Updated</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="cell-strong">{d.title}</div>
                      <div className="cell-sub">
                        {d.number}
                        {d.attachments?.length ? <> · <Paperclip size={11} /> {d.attachments.length}</> : null}
                        {d.allowed_roles?.length ? <> · <Lock size={11} /> {d.allowed_roles.length} roles</> : null}
                      </div>
                    </td>
                    <td>{d.type}</td>
                    <td>{customers.find((c) => c.id === d.customer_id)?.name ?? d.data?.client_name ?? '—'}</td>
                    <td><StatusBadge status={d.status} /></td>
                    <td>
                      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                        {(d.tags ?? []).length ? d.tags.map((t) => <span className="tag" key={t}>{t}</span>) : <span className="muted">—</span>}
                      </div>
                    </td>
                    <td className="num">{money(docTotal(d), d.data?.currency)}</td>
                    <td className="num cell-sub">{relative(d.updated_at)}</td>
                    <td>
                      <div className="cell-actions">
                        <button className="btn btn-ghost btn-sm btn-icon" title="Version history" onClick={() => setHistoryFor(d)}><History size={15} /></button>
                        <button className="btn btn-ghost btn-sm btn-icon" title="Edit" onClick={() => nav(`/editor?doc=${d.id}`)}><PenLine size={15} /></button>
                        <button className="btn btn-ghost btn-sm btn-icon" title="Preview" onClick={() => nav(`/preview?doc=${d.id}`)}><Eye size={15} /></button>
                        <button className="btn btn-ghost btn-sm btn-icon" title="Archive" onClick={() => void archiveDocument(d.id)}><Archive size={15} /></button>
                        <button className="btn btn-ghost btn-sm btn-icon" title="Delete" onClick={() => setToDelete(d)}><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No documents match"
            body="Change the filters, or create a document from a template."
            action={<button className="btn btn-primary" onClick={() => setNewOpen(true)}><Plus size={15} /> New document</button>}
          />
        )}
      </div>

      <Modal
        open={newOpen}
        onClose={() => { setNewOpen(false); if (params.get('new')) { params.delete('new'); setParams(params, { replace: true }); } }}
        title="New document"
        subtitle="Pick the category, the client, and DocuFlow opens the editor with the right template."
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setNewOpen(false)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy} onClick={() => void submitNew()}>{busy ? 'Creating…' : 'Create and edit'}</button>
          </>
        }
      >
        <Field label="Category">
          <select className="select" value={newType} onChange={(e) => setNewType(e.target.value as DocType)}>
            {DOC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Client">
          <select className="select" value={newCustomer} onChange={(e) => setNewCustomer(e.target.value)}>
            <option value="">No client yet</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.company ? ` — ${c.company}` : ''}</option>)}
          </select>
        </Field>
        <Field label="Title" hint={`Number will be ${DOC_PREFIX[newType]}-${new Date().getFullYear()}-####`}>
          <input className="input" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Optional — built from the client name" />
        </Field>
      </Modal>

      <Modal open={Boolean(historyFor)} onClose={() => setHistoryFor(null)} title="Version history" subtitle={historyFor?.number} wide>
        <div className="timeline">
          {historyFor ? versions(historyFor.id).map((v) => (
            <div className="tl-item" key={v.id}>
              <div className="tl-dot"><History size={13} /></div>
              <div className="tl-body">
                <div className="t">Version {v.version} · {v.note ?? 'Saved'}</div>
                <div className="s">{v.actor ?? 'System'} · {relative(v.created_at)}</div>
              </div>
            </div>
          )) : null}
          {historyFor && !versions(historyFor.id).length ? <Empty title="No versions saved yet" body="Versions are written every time the document moves through approval." /> : null}
        </div>
      </Modal>

      <Confirm
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={() => { if (toDelete) void removeDocument(toDelete.id); }}
        title="Delete document?"
        body={`${toDelete?.title ?? ''} and its versions will be removed. Archive it instead if you may need it later.`}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
