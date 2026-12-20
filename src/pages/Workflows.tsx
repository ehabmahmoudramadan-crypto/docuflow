import { useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, Play, Plus, Trash2, Upload, Workflow as WfIcon, Zap } from 'lucide-react';
import { useStore } from '../lib/store';
import { Empty, Field, Modal, PageHead } from '../components/ui';
import { parseCsv, relative } from '../lib/format';
import { toast } from '../lib/toast';
import { DOC_TYPES, type DocType, type Workflow } from '../lib/types';

const TRIGGERS = [
  { id: 'form_submission', label: 'Form data arrives', hint: 'A submitted form creates a document' },
  { id: 'project_completed', label: 'Project completes', hint: 'A completed project generates its invoice' },
  { id: 'payment_due', label: 'Payment due soon', hint: 'An alert before a due date' },
  { id: 'bulk_csv', label: 'Bulk generation', hint: 'Many documents from one CSV file' },
];
const ACTIONS = [
  { id: 'create_document', label: 'Create a document' },
  { id: 'create_documents', label: 'Create many documents' },
  { id: 'send_alert', label: 'Send an alert' },
];

export default function Workflows() {
  const { ws, saveWorkflow, toggleWorkflow, removeWorkflow, runWorkflow, bulkCreate } = useStore();
  const [newOpen, setNewOpen] = useState(false);
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState('form_submission');
  const [action, setAction] = useState('create_document');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [csv, setCsv] = useState('');
  const [bulkType, setBulkType] = useState<DocType>('Invoice');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const workflows = ws?.workflows ?? [];
  const rows = useMemo(() => parseCsv(csv), [csv]);

  const run = async (w: Workflow) => {
    if (w.trigger === 'bulk_csv') { setBulkOpen(true); return; }
    const r = await runWorkflow(w.id);
    if (r.ok) toast.success(r.message ?? 'Ran', w.name);
    else toast.error(r.message ?? 'Could not run', w.name);
  };

  const create = async () => {
    setBusy(true);
    try {
      await saveWorkflow({ name: name.trim() || TRIGGERS.find((t) => t.id === trigger)?.label || 'Automation', trigger, action });
      setNewOpen(false); setName('');
    } finally { setBusy(false); }
  };

  const doBulk = async () => {
    if (!rows.length) { toast.error('Nothing to generate', 'Add CSV rows with a header line'); return; }
    setBusy(true);
    try {
      const n = await bulkCreate(rows, bulkType, ws?.templates.find((t) => t.type === bulkType)?.id ?? null);
      toast.success(`${n} document${n === 1 ? '' : 's'} generated`);
      setBulkOpen(false);
      setCsv('');
    } finally { setBusy(false); }
  };

  const readFile = (f: File | null) => {
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setCsv(String(reader.result ?? ''));
    reader.readAsText(f);
  };

  return (
    <div className="page-enter">
      <PageHead title="Workflows" sub="Automation: documents that create themselves when the work arrives.">
        <button className="btn btn-outline" onClick={() => setBulkOpen(true)}><FileSpreadsheet size={15} /> Bulk generate</button>
        <button className="btn btn-primary" onClick={() => setNewOpen(true)}><Plus size={16} /> New automation</button>
      </PageHead>

      <div className="grid grid-2 stagger">
        {workflows.map((w) => (
          <div className="card" key={w.id} style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="card-body" style={{ flex: 1 }}>
              <div className="row" style={{ marginBottom: 10 }}>
                <div className="tl-dot" style={{ width: 30, height: 30 }}><Zap size={14} /></div>
                <div className="grow">
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{w.name}</div>
                  <div className="cell-sub">
                    {TRIGGERS.find((t) => t.id === w.trigger)?.label ?? w.trigger} → {ACTIONS.find((a) => a.id === w.action)?.label ?? w.action}
                  </div>
                </div>
                <label className="check">
                  <input type="checkbox" checked={w.enabled} onChange={(e) => void toggleWorkflow(w.id, e.target.checked)} />
                  <span className="small">{w.enabled ? 'On' : 'Paused'}</span>
                </label>
              </div>
              <div className="small muted">{TRIGGERS.find((t) => t.id === w.trigger)?.hint}</div>
              <div className="row small muted" style={{ gap: 12, marginTop: 12 }}>
                <span>{w.runs} run{w.runs === 1 ? '' : 's'}</span>
                <span>·</span>
                <span>{w.last_run_at ? `Last ${relative(w.last_run_at)}` : 'Never run'}</span>
              </div>
            </div>
            <div className="card-foot">
              <button className="btn btn-primary btn-sm" onClick={() => void run(w)}><Play size={13} /> Run now</button>
              <div className="grow" />
              <button className="btn btn-ghost btn-sm btn-icon" title="Delete" onClick={() => void removeWorkflow(w.id)}><Trash2 size={14} /></button>
            </div>
          </div>
        ))}
      </div>

      {!workflows.length ? (
        <div className="card"><Empty title="No automations" body="Create one to generate documents without opening a single form." /></div>
      ) : null}

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head"><WfIcon size={16} /><h3>How the automation runs</h3></div>
        <div className="card-body col small muted" style={{ gap: 8 }}>
          <div><strong style={{ color: 'var(--ink)' }}>Form data arrives</strong> — an inbound POST to the endpoint on the Integrations page creates the document. Try it there with a real payload.</div>
          <div><strong style={{ color: 'var(--ink)' }}>Project completes</strong> — every Project Completion Certificate with final approval generates its invoice, once.</div>
          <div><strong style={{ color: 'var(--ink)' }}>Payment due soon</strong> — invoices with a due date inside the window get an alert on the activity timeline.</div>
          <div><strong style={{ color: 'var(--ink)' }}>Bulk generation</strong> — a CSV with client_name, description, qty and unit_price becomes one document per row.</div>
        </div>
      </div>

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="New automation"
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setNewOpen(false)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy} onClick={() => void create()}>Create</button>
          </>
        }
      >
        <Field label="Name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Quotation from website form" /></Field>
        <Field label="When"><select className="select" value={trigger} onChange={(e) => setTrigger(e.target.value)}>
          {TRIGGERS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select></Field>
        <Field label="Then"><select className="select" value={action} onChange={(e) => setAction(e.target.value)}>
          {ACTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
        </select></Field>
      </Modal>

      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Bulk generation"
        subtitle="One document per CSV row"
        wide
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setBulkOpen(false)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy || !rows.length} onClick={() => void doBulk()}>
              {busy ? 'Generating…' : `Generate ${rows.length} document${rows.length === 1 ? '' : 's'}`}
            </button>
          </>
        }
      >
        <div className="row wrap" style={{ gap: 10 }}>
          <Field label="Document type">
            <select className="select" style={{ width: 220 }} value={bulkType} onChange={(e) => setBulkType(e.target.value as DocType)}>
              {DOC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <div className="grow" />
          <button className="btn btn-outline" onClick={() => fileRef.current?.click()}><Upload size={15} /> Load CSV file</button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => readFile(e.target.files?.[0] ?? null)} />
        </div>
        <Field label="CSV" hint="Headers: client_name, description, qty, unit_price, currency">
          <textarea
            className="textarea"
            style={{ minHeight: 140, fontFamily: 'ui-monospace, monospace', fontSize: 12 }}
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            placeholder={'client_name,description,qty,unit_price,currency\nMona Khalil,Website redesign,1,4200,USD'}
          />
        </Field>
        {rows.length ? (
          <div className="table-wrap" style={{ border: '1px solid var(--line)', borderRadius: 10 }}>
            <table className="table">
              <thead><tr>{Object.keys(rows[0]).map((k) => <th key={k}>{k}</th>)}</tr></thead>
              <tbody>
                {rows.slice(0, 5).map((r, i) => (
                  <tr key={i}>{Object.keys(rows[0]).map((k) => <td key={k}>{r[k]}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="small muted">Nothing parsed yet.</div>}
      </Modal>
    </div>
  );
}
