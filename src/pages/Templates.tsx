import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Plus, Trash2, Wand2, FileText, Layers } from 'lucide-react';
import { useStore } from '../lib/store';
import { Confirm, Empty, Field, Modal, PageHead } from '../components/ui';
import { canEdit, relative } from '../lib/format';
import { DOC_TYPES, type DocType, type Template } from '../lib/types';

export default function Templates() {
  const { ws, role, saveTemplate, duplicateTemplate, removeTemplate, createDocument } = useStore();
  const nav = useNavigate();
  const [newOpen, setNewOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<DocType>('Quotation');
  const [desc, setDesc] = useState('');
  const [toDelete, setToDelete] = useState<Template | null>(null);
  const [busy, setBusy] = useState(false);

  const templates = ws?.templates ?? [];
  const docs = ws?.documents ?? [];

  const usage = useMemo(() => {
    const m: Record<string, number> = {};
    docs.forEach((d) => { if (d.template_id) m[d.template_id] = (m[d.template_id] ?? 0) + 1; });
    return m;
  }, [docs]);

  const byType = useMemo(() => {
    const m: Record<string, number> = {};
    templates.forEach((t) => { m[t.type] = (m[t.type] ?? 0) + 1; });
    return m;
  }, [templates]);

  const create = async () => {
    setBusy(true);
    try {
      const t = await saveTemplate({
        name: name.trim() || `${type} template`,
        type,
        description: desc.trim() || null,
        blocks: [
          { id: 'b1', type: 'logo', label: 'Company logo' },
          { id: 'b2', type: 'heading', label: 'Document title', value: type },
          { id: 'b3', type: 'field', label: 'Client name', variable: 'client_name' },
          { id: 'b4', type: 'field', label: 'Issue date', variable: 'date' },
          { id: 'b5', type: 'items_table', label: 'Items and prices' },
          { id: 'b6', type: 'totals', label: 'Totals' },
          { id: 'b7', type: 'signature', label: 'Signature' },
        ],
      });
      setNewOpen(false); setName(''); setDesc('');
      if (t) nav(`/builder?template=${t.id}`);
    } finally { setBusy(false); }
  };

  const use = async (t: Template) => {
    const d = await createDocument({ type: t.type, templateId: t.id });
    if (d) nav(`/editor?doc=${d.id}`);
  };

  return (
    <div className="page-enter">
      <PageHead title="Templates" sub="Ready templates for the eight document types the office issues most.">
        {canEdit(role) ? (
          <button className="btn btn-primary" onClick={() => setNewOpen(true)}><Plus size={16} /> New template</button>
        ) : null}
      </PageHead>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body row wrap" style={{ gap: 8 }}>
          <Layers size={15} className="muted" />
          <span className="small muted">Coverage:</span>
          {DOC_TYPES.map((t) => (
            <span key={t} className={`tag ${byType[t] ? '' : 'muted'}`} style={byType[t] ? { borderColor: 'var(--accent)', background: 'var(--primary-soft)', color: 'var(--primary)' } : undefined}>
              {t} · {byType[t] ?? 0}
            </span>
          ))}
        </div>
      </div>

      {templates.length ? (
        <div className="grid grid-3 stagger">
          {templates.map((t) => (
            <div className="card" key={t.id} style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="card-body" style={{ flex: 1 }}>
                <div className="row" style={{ marginBottom: 10 }}>
                  <span className="badge gold">{t.type}</span>
                  <div className="grow" />
                  <span className="small muted">{t.blocks.length} blocks</span>
                </div>
                <h3 style={{ fontSize: 15, marginBottom: 6 }}>{t.name}</h3>
                <p className="small muted" style={{ margin: 0, minHeight: 34 }}>{t.description ?? 'No description'}</p>
                <div className="row small muted" style={{ marginTop: 12, gap: 10 }}>
                  <span>Used in {usage[t.id] ?? 0} document{usage[t.id] === 1 ? '' : 's'}</span>
                  <span>·</span>
                  <span>Updated {relative(t.updated_at)}</span>
                </div>
                <div className="row" style={{ gap: 6, marginTop: 12 }}>
                  <span className="tag" style={{ background: t.brand.primary, color: '#fff', borderColor: 'transparent' }}>{t.brand.logoText}</span>
                  <span className="tag">{t.brand.font}</span>
                  <span className="tag" style={{ background: t.brand.accent, borderColor: 'transparent' }}>accent</span>
                </div>
              </div>
              <div className="card-foot">
                <button className="btn btn-primary btn-sm" onClick={() => void use(t)}><FileText size={14} /> Use</button>
                <button className="btn btn-outline btn-sm" onClick={() => nav(`/builder?template=${t.id}`)}><Wand2 size={14} /> Edit</button>
                <div className="grow" />
                <button className="btn btn-ghost btn-sm btn-icon" title="Duplicate" onClick={() => void duplicateTemplate(t.id)}><Copy size={14} /></button>
                <button className="btn btn-ghost btn-sm btn-icon" title="Delete" onClick={() => setToDelete(t)}><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty title="No templates" body="Create your first template to start generating documents." />
      )}

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="New template"
        subtitle="The builder opens with a starter layout you can rearrange."
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setNewOpen(false)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy} onClick={() => void create()}>{busy ? 'Creating…' : 'Create template'}</button>
          </>
        }
      >
        <Field label="Template name">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Quotation — retainer" />
        </Field>
        <Field label="Document type">
          <select className="select" value={type} onChange={(e) => setType(e.target.value as DocType)}>
            {DOC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Description" hint="Shown on the template card">
          <textarea className="textarea" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What this template is for" />
        </Field>
      </Modal>

      <Confirm
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={() => { if (toDelete) void removeTemplate(toDelete.id); }}
        title="Delete template?"
        body={`${toDelete?.name ?? ''} will be removed. Documents already created from it keep their content.`}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
