import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Download, History, Loader2, MessageSquareWarning, FileText } from 'lucide-react';
import { fetchPortal, portalDecision, remoteEnabled, type PortalPayload } from '../lib/db';
import { Paper } from '../components/Paper';
import { exportPdf } from '../lib/pdf';
import { toast } from '../lib/toast';
import { STATUS_LABEL, type Doc } from '../lib/types';
import { money, shortDate, docTotal } from '../lib/format';

export default function Portal() {
  const { token = '' } = useParams();
  const [data, setData] = useState<PortalPayload | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [err, setErr] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [decided, setDecided] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const p = await fetchPortal(token);
        if (!p) { setState('missing'); return; }
        setData(p);
        setState('ready');
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'Could not open this document');
        setState('error');
      }
    })();
  }, [token]);

  const doc: Doc | null = data?.document ?? null;

  const decide = async (decision: 'approved' | 'changes_requested') => {
    if (!remoteEnabled) {
      setDecided(decision);
      toast.success(decision === 'approved' ? 'Approval recorded' : 'Changes requested');
      return;
    }
    setBusy(true);
    try {
      await portalDecision(token, decision, comment.trim());
      setDecided(decision);
      toast.success(decision === 'approved' ? 'Approval recorded' : 'Changes requested', 'The office has been notified');
    } catch (e) {
      toast.error('Could not record the decision', e instanceof Error ? e.message : '');
    } finally { setBusy(false); }
  };

  const doExport = async () => {
    try { await exportPdf(document.getElementById('docuflow-paper'), `${doc?.number ?? 'document'}.pdf`); }
    catch { toast.error('Export failed'); }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--canvas)' }}>
      <div className="topbar" style={{ position: 'sticky' }}>
        <div className="brand-mark">DF</div>
        <div>
          <div className="topbar-crumb">{data?.tenant_name ?? 'Document portal'}</div>
          <h1 style={{ fontSize: 15 }}>Client portal</h1>
        </div>
        <div className="topbar-spacer" />
        {doc ? <span className="badge gold">{STATUS_LABEL[doc.status]}</span> : null}
      </div>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '24px 20px 60px' }}>
        {state === 'loading' ? (
          <div className="card card-pad row" style={{ gap: 10 }}><Loader2 size={16} className="muted" /> Opening the document…</div>
        ) : null}

        {state === 'missing' ? (
          <div className="card card-pad">
            <h3 style={{ fontSize: 16, marginBottom: 6 }}>This link is not valid</h3>
            <p className="small muted" style={{ margin: 0 }}>Ask the office to send a fresh link to the document.</p>
          </div>
        ) : null}

        {state === 'error' ? (
          <div className="card card-pad">
            <h3 style={{ fontSize: 16, marginBottom: 6 }}>The document could not be opened</h3>
            <p className="small muted" style={{ margin: 0 }}>{err}</p>
          </div>
        ) : null}

        {state === 'ready' && doc ? (
          <div className="split">
            <div className="stage">
              <Paper doc={doc} template={null} companyName={data?.tenant_name} />
            </div>

            <div className="col" style={{ gap: 14 }}>
              <div className="card">
                <div className="card-head"><FileText size={15} /><h3>{doc.number}</h3></div>
                <div className="card-body col small" style={{ gap: 8 }}>
                  <div className="row"><span className="muted">Document</span><span className="right">{doc.type}</span></div>
                  <div className="row"><span className="muted">Issued</span><span className="right">{shortDate(doc.data?.date)}</span></div>
                  {doc.data?.due_date ? <div className="row"><span className="muted">Due</span><span className="right">{shortDate(doc.data.due_date)}</span></div> : null}
                  <div className="row"><span className="muted">Total</span><span className="right" style={{ fontWeight: 600 }}>{money(docTotal(doc), doc.data?.currency)}</span></div>
                  <div className="row"><span className="muted">Status</span><span className="right">{STATUS_LABEL[doc.status]}</span></div>
                </div>
                <div className="card-foot">
                  <button className="btn btn-outline btn-sm" onClick={() => void doExport()}><Download size={14} /> Download PDF</button>
                </div>
              </div>

              <div className="card">
                <div className="card-head"><h3>Your decision</h3></div>
                <div className="card-body col" style={{ gap: 10 }}>
                  {decided || doc.status === 'client_approved' ? (
                    <div className="row" style={{ gap: 8, color: 'var(--success)', fontSize: 13 }}>
                      <CheckCircle2 size={16} /> Approved. Thank you.
                    </div>
                  ) : (
                    <>
                      <textarea className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Anything you would like changed (optional)" />
                      <button className="btn btn-primary" disabled={busy} onClick={() => void decide('approved')}>
                        <CheckCircle2 size={15} /> Approve this document
                      </button>
                      <button className="btn btn-outline" disabled={busy} onClick={() => void decide('changes_requested')}>
                        <MessageSquareWarning size={15} /> Request changes
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="card">
                <div className="card-head"><History size={15} /><h3>Version history</h3></div>
                <div className="card-body">
                  <div className="timeline">
                    {(data?.versions ?? []).slice(0, 5).map((v) => (
                      <div className="tl-item" key={v.id} style={{ padding: '8px 0' }}>
                        <div className="tl-dot">{v.version}</div>
                        <div className="tl-body">
                          <div className="t">Version {v.version}</div>
                          <div className="s">{v.note ?? 'Saved'} · {shortDate(v.created_at)}</div>
                        </div>
                      </div>
                    ))}
                    {!(data?.versions ?? []).length ? <div className="small muted">No versions shared with you yet.</div> : null}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
