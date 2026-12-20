import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlignLeft, ArrowDown, ArrowUp, Download, Eye, GripVertical, Hash, Image as ImgIcon, Minus,
  Save, Sigma, Table2, Type, PenTool, StickyNote, Trash2, Variable, ChevronLeft,
} from 'lucide-react';
import { useStore } from '../lib/store';
import { Field, Modal, PageHead, Toolbar } from '../components/ui';
import { Paper } from '../components/Paper';
import { exportPdf } from '../lib/pdf';
import { toast } from '../lib/toast';
import { DOC_TYPES, type Block, type BlockType, type Doc, type DocType, type Template } from '../lib/types';
import { today } from '../lib/format';

const BLOCK_META: Record<BlockType, { label: string; icon: typeof Type; hint: string }> = {
  logo: { label: 'Logo', icon: ImgIcon, hint: 'Company mark and name' },
  heading: { label: 'Title', icon: Type, hint: 'Document title' },
  text: { label: 'Text', icon: AlignLeft, hint: 'Paragraph of copy' },
  field: { label: 'Variable', icon: Variable, hint: 'A value from the document' },
  items_table: { label: 'Items table', icon: Table2, hint: 'Lines and prices' },
  totals: { label: 'Totals', icon: Sigma, hint: 'Subtotal, tax, total' },
  signature: { label: 'Signature', icon: PenTool, hint: 'Sign-off lines' },
  note: { label: 'Note', icon: StickyNote, hint: 'Highlighted note' },
};

const VARIABLES = [
  ['client_name', 'Client name'],
  ['client_company', 'Client company'],
  ['client_email', 'Client email'],
  ['date', 'Issue date'],
  ['due_date', 'Due date'],
  ['project', 'Project'],
  ['reference', 'Reference'],
  ['currency', 'Currency'],
];

const FONTS = ['DM Sans', 'Inter', 'Alexandria'];

const sampleDoc = (type: DocType, brand: Template['brand']): Doc => ({
  id: 'sample', tenant_id: '', number: `${type.split(' ')[0].slice(0, 2).toUpperCase()}-2026-0001`, title: `${type} — sample`,
  type, customer_id: null, template_id: null, status: 'draft',
  data: {
    client_name: 'Mona Khalil', client_company: 'Nile Studio', client_email: 'mona@nilestudio.co',
    date: today(), due_date: today(), project: 'Website redesign', reference: 'REF-2026-14', currency: 'USD', discount: 0,
  },
  items: [
    { description: 'Discovery and content audit', qty: 1, unit_price: 1200, tax_rate: 0 },
    { description: 'UI design, 9 screens', qty: 9, unit_price: 180, tax_rate: 0 },
  ],
  tags: [], attachments: [], allowed_roles: [], portal_token: '', created_at: today(), updated_at: today(), archived_at: null, owner_id: null,
  ...{ brand } as object,
});

export default function TemplateBuilder() {
  const { ws, saveTemplate, role } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const templates = ws?.templates ?? [];
  const initial = templates.find((t) => t.id === params.get('template')) ?? templates[0] ?? null;

  const [tid, setTid] = useState<string | null>(initial?.id ?? null);
  const tpl = templates.find((t) => t.id === tid) ?? initial;
  const [name, setName] = useState(tpl?.name ?? '');
  const [type, setType] = useState<DocType>(tpl?.type ?? 'Quotation');
  const [blocks, setBlocks] = useState<Block[]>(tpl?.blocks ?? []);
  const [brand, setBrand] = useState<Template['brand']>(tpl?.brand ?? ws?.tenant.brand ?? { primary: '#4F46E5', accent: '#C7D2FE', gold: '#D8A65A', font: 'DM Sans', logoText: 'DF' });
  const [selected, setSelected] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fullPreview, setFullPreview] = useState(false);
  const [dirty, setDirty] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!tpl) return;
    setTid(tpl.id); setName(tpl.name); setType(tpl.type); setBlocks(tpl.blocks); setBrand(tpl.brand); setDirty(false);
  }, [tpl?.id]);

  useEffect(() => { if (params.get('template') !== tid && tid) { params.set('template', tid); setParams(params, { replace: true }); } }, [tid]);

  const doc = useMemo(() => sampleDoc(type, brand), [type, brand]);
  const selectedBlock = blocks.find((b) => b.id === selected) ?? null;

  const addBlock = (bt: BlockType) => {
    const meta = BLOCK_META[bt];
    const b: Block = {
      id: `b-${Math.random().toString(36).slice(2, 9)}`,
      type: bt,
      label: meta.label,
      ...(bt === 'field' ? { variable: 'client_name' } : {}),
      ...(bt === 'heading' ? { value: type } : {}),
      ...(bt === 'text' ? { value: 'Write the paragraph here.' } : {}),
      ...(bt === 'note' ? { value: 'Note for the client.' } : {}),
    };
    setBlocks((prev) => [...prev, b]);
    setSelected(b.id);
    setDirty(true);
    toast('Block added', meta.label);
  };

  const patchBlock = (id: string, patch: Partial<Block>) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
    setDirty(true);
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
    if (selected === id) setSelected(null);
    setDirty(true);
  };

  const move = (id: string, dir: -1 | 1) => {
    setBlocks((prev) => {
      const i = prev.findIndex((b) => b.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    setDirty(true);
  };

  const onDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) { setDragId(null); setOverId(null); return; }
    setBlocks((prev) => {
      const from = prev.findIndex((b) => b.id === dragId);
      const to = prev.findIndex((b) => b.id === targetId);
      if (from < 0 || to < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setDirty(true);
    setDragId(null);
    setOverId(null);
  };

  const save = async () => {
    if (!tpl) { toast.error('No template', 'Create one from Templates first'); return; }
    setBusy(true);
    try {
      await saveTemplate({ id: tpl.id, name: name.trim() || tpl.name, type, blocks, brand });
      setDirty(false);
      toast.success('Template saved', `${blocks.length} blocks`);
    } finally { setBusy(false); }
  };

  const doExport = async () => {
    try {
      await exportPdf(document.getElementById('docuflow-paper'), `${name || 'template'}.pdf`);
      toast.success('PDF exported');
    } catch {
      toast.error('Export failed', 'Try again from the preview');
    }
  };

  if (!tpl) {
    return (
      <div className="page-enter">
        <PageHead title="Template Builder" sub="Create a template first, then design it here.">
          <button className="btn btn-primary" onClick={() => nav('/templates')}>Go to Templates</button>
        </PageHead>
      </div>
    );
  }

  return (
    <div className="page-enter">
      <PageHead title="Template Builder" sub="Design the layout, identity and variable fields. The preview updates as you work.">
        <select className="select" style={{ width: 240 }} value={tid ?? ''} onChange={(e) => setTid(e.target.value)} aria-label="Template">
          {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <button className="btn btn-outline" onClick={() => setFullPreview(true)}><Eye size={15} /> Preview</button>
        <button className="btn btn-outline" onClick={() => void doExport()}><Download size={15} /> Export PDF</button>
        <button className="btn btn-primary" disabled={busy || role === 'viewer'} onClick={() => void save()}>
          <Save size={15} /> {busy ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}
        </button>
      </PageHead>

      <div className="builder">
        <div className="col" style={{ gap: 14 }}>
          <div className="card">
            <div className="card-head"><h3>Add a block</h3></div>
            <div className="card-body">
              <div className="palette">
                {(Object.keys(BLOCK_META) as BlockType[]).map((bt) => {
                  const meta = BLOCK_META[bt];
                  const Icon = meta.icon;
                  return (
                    <button key={bt} onClick={() => addBlock(bt)} title={meta.hint}>
                      <Icon size={16} />
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3>Layout</h3>
              <div className="grow" />
              <span className="small muted">{blocks.length} blocks</span>
            </div>
            <div className="card-body" style={{ paddingTop: 12 }}>
              <div className="block-list">
                {blocks.map((b, i) => {
                  const Icon = BLOCK_META[b.type]?.icon ?? Type;
                  return (
                    <div
                      key={b.id}
                      className={`block-item ${dragId === b.id ? 'dragging' : ''} ${overId === b.id ? 'over' : ''}`}
                      draggable
                      onDragStart={() => setDragId(b.id)}
                      onDragOver={(e) => { e.preventDefault(); setOverId(b.id); }}
                      onDragLeave={() => setOverId((x) => (x === b.id ? null : x))}
                      onDrop={() => onDrop(b.id)}
                      onDragEnd={() => { setDragId(null); setOverId(null); }}
                      onClick={() => setSelected(b.id)}
                      style={selected === b.id ? { borderColor: 'var(--primary)', boxShadow: '0 0 0 3px rgba(79,70,229,.12)' } : undefined}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter') setSelected(b.id); }}
                    >
                      <span className="handle"><GripVertical size={14} /></span>
                      <Icon size={14} className="muted" />
                      <span className="b-label">{b.label}</span>
                      <div className="row" style={{ gap: 2 }}>
                        <button className="btn btn-ghost btn-sm btn-icon" title="Move up" onClick={(e) => { e.stopPropagation(); move(b.id, -1); }}><ArrowUp size={13} /></button>
                        <button className="btn btn-ghost btn-sm btn-icon" title="Move down" onClick={(e) => { e.stopPropagation(); move(b.id, 1); }}><ArrowDown size={13} /></button>
                        <button className="btn btn-ghost btn-sm btn-icon" title="Remove" onClick={(e) => { e.stopPropagation(); removeBlock(b.id); }}><Minus size={13} /></button>
                      </div>
                      <span className="b-type" style={{ display: 'none' }}>{i}</span>
                    </div>
                  );
                })}
                {!blocks.length ? <div className="small muted">No blocks yet — add one from the palette.</div> : null}
              </div>
              <div className="small muted" style={{ marginTop: 12 }}>Drag a block to reorder it.</div>
            </div>
          </div>
        </div>

        <div className="col" style={{ gap: 12 }}>
          <Toolbar>
            <span className="small muted" style={{ padding: '0 6px' }}>Toolbar</span>
            <div className="sep" />
            <button className="tool-btn" onClick={() => addBlock('heading')}><Type size={14} /> Title</button>
            <button className="tool-btn" onClick={() => addBlock('text')}><AlignLeft size={14} /> Text</button>
            <button className="tool-btn" onClick={() => addBlock('field')}><Hash size={14} /> Variable</button>
            <button className="tool-btn" onClick={() => addBlock('items_table')}><Table2 size={14} /> Table</button>
            <button className="tool-btn" onClick={() => addBlock('totals')}><Sigma size={14} /> Totals</button>
            <button className="tool-btn" onClick={() => addBlock('note')}><StickyNote size={14} /> Note</button>
            <div className="sep" />
            <button className="tool-btn" onClick={() => void doExport()}><Download size={14} /> PDF</button>
            <div className="grow" />
            <span className="small muted">{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
          </Toolbar>
          <div className="stage" ref={stageRef}>
            <Paper doc={doc} template={{ ...tpl, blocks, brand }} brand={brand} highlight companyName={ws?.tenant.name} />
          </div>
        </div>

        <div className="card inspector">
          <div className="card-head">
            <h3>Inspector</h3>
            <div className="grow" />
            {selectedBlock ? <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setSelected(null)} title="Close"><ChevronLeft size={14} /></button> : null}
          </div>
          <div className="card-body col" style={{ gap: 14 }}>
            {selectedBlock ? (
              <>
                <div className="small muted" style={{ textTransform: 'uppercase', letterSpacing: '.08em' }}>Selected block</div>
                <Field label="Label">
                  <input className="input" value={selectedBlock.label} onChange={(e) => patchBlock(selectedBlock.id, { label: e.target.value })} />
                </Field>
                {selectedBlock.type === 'field' ? (
                  <Field label="Variable">
                    <select className="select" value={selectedBlock.variable ?? 'client_name'} onChange={(e) => patchBlock(selectedBlock.id, { variable: e.target.value })}>
                      {VARIABLES.map(([v, l]) => <option key={v} value={v}>{l} — {`{{${v}}}`}</option>)}
                    </select>
                  </Field>
                ) : null}
                {['text', 'heading', 'note'].includes(selectedBlock.type) ? (
                  <Field label="Content">
                    <textarea className="textarea" value={selectedBlock.value ?? ''} onChange={(e) => patchBlock(selectedBlock.id, { value: e.target.value })} />
                  </Field>
                ) : null}
                <button className="btn btn-danger btn-sm" onClick={() => removeBlock(selectedBlock.id)}><Trash2 size={14} /> Remove block</button>
                <hr className="hr" />
              </>
            ) : (
              <div className="small muted">Select a block to edit it, or use the palette to add one.</div>
            )}

            <div className="small muted" style={{ textTransform: 'uppercase', letterSpacing: '.08em' }}>Template</div>
            <Field label="Name">
              <input className="input" value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} />
            </Field>
            <Field label="Document type">
              <select className="select" value={type} onChange={(e) => { setType(e.target.value as DocType); setDirty(true); }}>
                {DOC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>

            <hr className="hr" />
            <div className="small muted" style={{ textTransform: 'uppercase', letterSpacing: '.08em' }}>Identity</div>
            <div className="grid grid-2" style={{ gap: 10 }}>
              <Field label="Primary">
                <input className="input" type="color" value={brand.primary} onChange={(e) => { setBrand({ ...brand, primary: e.target.value }); setDirty(true); }} style={{ padding: 4 }} />
              </Field>
              <Field label="Accent">
                <input className="input" type="color" value={brand.accent} onChange={(e) => { setBrand({ ...brand, accent: e.target.value }); setDirty(true); }} style={{ padding: 4 }} />
              </Field>
              <Field label="Gold">
                <input className="input" type="color" value={brand.gold} onChange={(e) => { setBrand({ ...brand, gold: e.target.value }); setDirty(true); }} style={{ padding: 4 }} />
              </Field>
              <Field label="Logo text">
                <input className="input" value={brand.logoText} maxLength={3} onChange={(e) => { setBrand({ ...brand, logoText: e.target.value.toUpperCase() }); setDirty(true); }} />
              </Field>
            </div>
            <Field label="Font">
              <select className="select" value={brand.font} onChange={(e) => { setBrand({ ...brand, font: e.target.value }); setDirty(true); }}>
                {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </Field>
            <Field label="Logo image URL" hint="Leave empty to use the logo text mark">
              <input className="input" value={brand.logoUrl ?? ''} placeholder="https://…" onChange={(e) => { setBrand({ ...brand, logoUrl: e.target.value || undefined }); setDirty(true); }} />
            </Field>
          </div>
        </div>
      </div>

      <Modal open={fullPreview} onClose={() => setFullPreview(false)} title="Template preview" subtitle={`${name} · ${type}`} wide
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setFullPreview(false)}>Close</button>
            <button className="btn btn-primary" onClick={() => void doExport()}><Download size={15} /> Export PDF</button>
          </>
        }
      >
        <div className="stage" style={{ padding: 16 }}>
          <Paper doc={doc} template={{ ...tpl, blocks, brand }} brand={brand} highlight companyName={ws?.tenant.name} />
        </div>
      </Modal>
    </div>
  );
}
