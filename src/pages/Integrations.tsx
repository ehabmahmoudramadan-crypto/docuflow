import { useState } from 'react';
import { Check, Copy, KeyRound, Plug, Plus, RefreshCw, Send, Trash2, Webhook } from 'lucide-react';
import { useStore } from '../lib/store';
import { backendInfo, ingestDocument } from '../lib/db';
import { Empty, Field, Modal, PageHead } from '../components/ui';
import { toast } from '../lib/toast';
import { shortDate } from '../lib/format';

export default function Integrations() {
  const { ws, saveIntegration, toggleIntegration, removeIntegration, rotateKey, refresh } = useStore();
  const [newOpen, setNewOpen] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState('api');
  const [endpoint, setEndpoint] = useState('');
  const [busy, setBusy] = useState(false);

  const [testClient, setTestClient] = useState('');
  const [testDesc, setTestDesc] = useState('');
  const [testQty, setTestQty] = useState('1');
  const [testPrice, setTestPrice] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const integrations = ws?.integrations ?? [];
  const primary = integrations.find((i) => i.enabled && i.kind === 'api') ?? integrations[0] ?? null;
  const endpointUrl = backendInfo.url ? `${backendInfo.url}/rest/v1/rpc/df_ingest` : 'Not configured';

  const create = async () => {
    setBusy(true);
    try {
      await saveIntegration({ name: name.trim() || 'New integration', kind, endpoint: endpoint.trim() || null });
      setNewOpen(false); setName(''); setEndpoint('');
    } finally { setBusy(false); }
  };

  const copy = (text: string, label: string) => {
    void navigator.clipboard?.writeText(text);
    toast.success(`${label} copied`);
  };

  const runTest = async () => {
    if (!primary) { toast.error('No integration', 'Create one first'); return; }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await ingestDocument(primary.api_key, {
        client_name: testClient || 'Test client',
        description: testDesc || 'Inbound form submission',
        qty: Number(testQty) || 1,
        unit_price: Number(testPrice) || 0,
      });
      setTestResult(`Created ${res?.number ?? 'a document'} through the endpoint.`);
      toast.success('Endpoint accepted the payload', res?.number ?? '');
      await refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Request failed';
      setTestResult(`Endpoint rejected the payload: ${msg}`);
      toast.error('Endpoint rejected the payload', msg);
    } finally { setTesting(false); }
  };

  return (
    <div className="page-enter">
      <PageHead title="Integrations" sub="API links to the other systems, so documents can be created from outside the office.">
        <button className="btn btn-primary" onClick={() => setNewOpen(true)}><Plus size={16} /> New integration</button>
      </PageHead>

      <div className="split">
        <div className="col" style={{ gap: 14 }}>
          {integrations.map((i) => (
            <div className="card" key={i.id}>
              <div className="card-body">
                <div className="row wrap" style={{ gap: 10 }}>
                  <div className="tl-dot" style={{ width: 30, height: 30 }}>
                    {i.kind === 'webhook' ? <Webhook size={14} /> : <Plug size={14} />}
                  </div>
                  <div className="grow">
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{i.name}</div>
                    <div className="cell-sub">{i.kind === 'webhook' ? 'Outgoing webhook' : 'Inbound API'} · added {shortDate(i.created_at)}</div>
                  </div>
                  <label className="check">
                    <input type="checkbox" checked={i.enabled} onChange={(e) => void toggleIntegration(i.id, e.target.checked)} />
                    <span className="small">{i.enabled ? 'On' : 'Off'}</span>
                  </label>
                </div>

                <div className="grid grid-2" style={{ gap: 10, marginTop: 14 }}>
                  <Field label="Endpoint">
                    <div className="row" style={{ gap: 6 }}>
                      <input className="input" readOnly value={i.kind === 'api' ? endpointUrl : (i.endpoint ?? '—')} style={{ fontSize: 12 }} />
                      <button className="btn btn-ghost btn-icon" title="Copy endpoint" onClick={() => copy(i.kind === 'api' ? endpointUrl : i.endpoint ?? '', 'Endpoint')}><Copy size={14} /></button>
                    </div>
                  </Field>
                  <Field label="API key">
                    <div className="row" style={{ gap: 6 }}>
                      <input className="input" readOnly value={i.api_key} style={{ fontSize: 12, fontFamily: 'ui-monospace, monospace' }} />
                      <button className="btn btn-ghost btn-icon" title="Copy key" onClick={() => copy(i.api_key, 'API key')}><Copy size={14} /></button>
                      <button className="btn btn-ghost btn-icon" title="Rotate key" onClick={() => void rotateKey(i.id)}><RefreshCw size={14} /></button>
                    </div>
                  </Field>
                </div>
              </div>
              <div className="card-foot">
                <span className="small muted">{i.enabled ? 'Active' : 'Disabled'}</span>
                <div className="grow" />
                <button className="btn btn-ghost btn-sm btn-icon" title="Delete" onClick={() => void removeIntegration(i.id)}><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
          {!integrations.length ? <div className="card"><Empty title="No integrations" body="Add an API link so other systems can create documents." /></div> : null}
        </div>

        <div className="col" style={{ gap: 14 }}>
          <div className="card">
            <div className="card-head"><KeyRound size={15} /><h3>Test the inbound endpoint</h3></div>
            <div className="card-body col" style={{ gap: 12 }}>
              <div className="small muted">This sends a real payload to the API link. A new quotation appears in Documents.</div>
              <Field label="Client name"><input className="input" value={testClient} onChange={(e) => setTestClient(e.target.value)} placeholder="e.g. Hala Fahmy" /></Field>
              <Field label="Description"><input className="input" value={testDesc} onChange={(e) => setTestDesc(e.target.value)} placeholder="e.g. Brand audit" /></Field>
              <div className="grid grid-2" style={{ gap: 10 }}>
                <Field label="Qty"><input className="input" type="number" min={1} value={testQty} onChange={(e) => setTestQty(e.target.value)} /></Field>
                <Field label="Unit price"><input className="input" type="number" min={0} value={testPrice} onChange={(e) => setTestPrice(e.target.value)} placeholder="0" /></Field>
              </div>
              <button className="btn btn-primary" disabled={testing || !primary} onClick={() => void runTest()}>
                <Send size={15} /> {testing ? 'Sending…' : 'Send test payload'}
              </button>
              {testResult ? (
                <div className="small" style={{ padding: '10px 12px', borderRadius: 10, background: testResult.startsWith('Created') ? 'var(--success-soft)' : 'var(--danger-soft)', color: testResult.startsWith('Created') ? 'var(--success)' : 'var(--danger)' }}>
                  {testResult.startsWith('Created') ? <Check size={12} /> : null} {testResult}
                </div>
              ) : null}
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h3>Example request</h3></div>
            <div className="card-body">
              <pre style={{ margin: 0, fontSize: 11, lineHeight: 1.6, background: 'var(--canvas-2)', padding: 12, borderRadius: 10, overflowX: 'auto' }}>
{`POST ${endpointUrl}
apikey: ${primary?.api_key ?? 'YOUR_KEY'}
content-type: application/json

{
  "p_key": "${primary?.api_key ?? 'YOUR_KEY'}",
  "p_payload": {
    "client_name": "Hala Fahmy",
    "description": "Brand audit",
    "qty": 1,
    "unit_price": 1500
  }
}`}
              </pre>
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="New integration"
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setNewOpen(false)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy} onClick={() => void create()}>Create</button>
          </>
        }
      >
        <Field label="Name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Website forms" /></Field>
        <Field label="Kind">
          <select className="select" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="api">Inbound API</option>
            <option value="webhook">Outgoing webhook</option>
          </select>
        </Field>
        {kind === 'webhook' ? (
          <Field label="Destination URL" hint="Documents events are posted here">
            <input className="input" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} placeholder="https://…" />
          </Field>
        ) : null}
      </Modal>
    </div>
  );
}
