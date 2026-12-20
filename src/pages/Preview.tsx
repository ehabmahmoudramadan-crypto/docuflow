import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Copy, Download, Eye, Send, Share2, Sparkles } from 'lucide-react';
import { useStore } from '../lib/store';
import { Empty, PageHead } from '../components/ui';
import { Paper } from '../components/Paper';
import { exportPdf } from '../lib/pdf';
import { toast } from '../lib/toast';
import { FLOW_LABELS, canApprove, canEdit, docTotal, flowIndex, money } from '../lib/format';
import type { Doc } from '../lib/types';

export default function Preview() {
  const { ws, role, advance, log } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const docs = (ws?.documents ?? []).filter((d) => d.status !== 'archived');
  const doc = docs.find((d) => d.id === params.get('doc')) ?? docs[0] ?? null;
  const [flip, setFlip] = useState(0);
  const [highlight, setHighlight] = useState(true);

  useEffect(() => { if (doc && !params.get('doc')) { params.set('doc', doc.id); setParams(params, { replace: true }); } }, [doc?.id]);
  useEffect(() => { setFlip((f) => f + 1); }, [doc?.id]);

  if (!doc) {
    return (
      <div className="page-enter">
        <PageHead title="Preview" sub="Check the document before it leaves the office." />
        <div className="card"><Empty title="No document to preview" body="Create a document first." /></div>
      </div>
    );
  }

  const template = ws?.templates.find((t) => t.id === doc.template_id) ?? null;
  const idx = flowIndex(doc.status);
  const next = docs[(docs.findIndex((d) => d.id === doc.id) + 1) % docs.length];
  const prev = docs[(docs.findIndex((d) => d.id === doc.id) - 1 + docs.length) % docs.length];
  const portalUrl = `${window.location.origin}${window.location.pathname}#/portal/${doc.portal_token}`;

  const doExport = async () => {
    try {
      await exportPdf(document.getElementById('docuflow-paper'), `${doc.number}.pdf`);
      await log('exported', `${doc.number} exported to PDF`, doc.id);
      toast.success('PDF exported', `${doc.number}.pdf`);
    } catch {
      toast.error('Export failed');
    }
  };

  const go = (d: Doc) => { params.set('doc', d.id); setParams(params); };

  return (
    <div className="page-enter">
      <PageHead title="Preview" sub="The document exactly as the client will receive it.">
        <select className="select" style={{ width: 300 }} value={doc.id} onChange={(e) => { params.set('doc', e.target.value); setParams(params); }} aria-label="Document">
          {docs.map((d) => <option key={d.id} value={d.id}>{d.number} — {d.title}</option>)}
        </select>
        <button className="btn btn-outline btn-icon" title="Previous document" onClick={() => go(prev)}><ArrowLeft size={16} /></button>
        <button className="btn btn-outline btn-icon" title="Next document" onClick={() => go(next)}><ArrowRight size={16} /></button>
        <button className="btn btn-outline" onClick={() => setHighlight((h) => !h)}><Sparkles size={15} /> {highlight ? 'Hide' : 'Show'} variables</button>
        <button className="btn btn-primary" onClick={() => void doExport()}><Download size={15} /> Export PDF</button>
      </PageHead>

      <div className="split">
        <div className="col" style={{ gap: 12 }}>
          <div className="stage">
            <Paper
              doc={doc}
              template={template}
              flipKey={flip}
              highlight={highlight}
              companyName={ws?.tenant.name}
            />
          </div>
          <div className="row small muted" style={{ gap: 14 }}>
            <span><Eye size={12} /> Page 1 of 1</span>
            <span>·</span>
            <span>{doc.number}</span>
            <span>·</span>
            <span>{money(docTotal(doc), doc.data?.currency)}</span>
            <div className="grow" />
            <button className="btn btn-ghost btn-sm" onClick={() => setFlip((f) => f + 1)}>Flip page</button>
          </div>
        </div>

        <div className="col" style={{ gap: 14 }}>
          <div className="card">
            <div className="card-head"><h3>Approval progress</h3></div>
            <div className="card-body">
              <div className="steps">
                {FLOW_LABELS.map((l, i) => (
                  <div key={l} className={`step ${i < idx ? 'done' : i === idx ? 'current' : ''}`}>
                    <div className="dot">{i < idx ? '✓' : i + 1}</div>
                    <span className="lbl">{l}</span>
                    {i < FLOW_LABELS.length - 1 ? <div className="bar" /> : null}
                  </div>
                ))}
              </div>
              <div className="progress" style={{ marginTop: 16 }}>
                <span style={{ width: `${((idx + 1) / FLOW_LABELS.length) * 100}%` }} />
              </div>
              <div className="small muted" style={{ marginTop: 8 }}>
                {doc.status === 'changes_requested' ? 'Changes were requested — edit and resubmit.' : `Stage ${idx + 1} of ${FLOW_LABELS.length}`}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h3>Actions</h3></div>
            <div className="card-body col" style={{ gap: 8 }}>
              {canEdit(role) ? (
                <button className="btn btn-outline" style={{ width: '100%' }} onClick={() => nav(`/editor?doc=${doc.id}`)}>Edit document</button>
              ) : null}
              {doc.status === 'draft' ? (
                <button className="btn btn-primary" style={{ width: '100%' }} onClick={async () => { const r = await advance(doc.id, 'review'); toast.success(r.message ?? 'Sent for review'); }}>
                  <Send size={15} /> Send for review
                </button>
              ) : null}
              {doc.status === 'in_review' && canApprove(role) ? (
                <button className="btn btn-primary" style={{ width: '100%' }} onClick={async () => { const r = await advance(doc.id, 'approve_manager'); toast.success(r.message ?? 'Approved'); }}>
                  <CheckCircle2 size={15} /> Manager approval
                </button>
              ) : null}
              {doc.status === 'manager_approved' ? (
                <button className="btn btn-primary" style={{ width: '100%' }} onClick={async () => { const r = await advance(doc.id, 'send_client'); toast.success(r.message ?? 'Sent to client'); }}>
                  <Send size={15} /> Send to client
                </button>
              ) : null}
              {doc.status === 'sent' ? (
                <button className="btn btn-primary" style={{ width: '100%' }} onClick={async () => { const r = await advance(doc.id, 'approve_final'); toast.success(r.message ?? 'Final approval recorded'); }}>
                  <CheckCircle2 size={15} /> Record final approval
                </button>
              ) : null}
              <button className="btn btn-outline" style={{ width: '100%' }} onClick={() => { void navigator.clipboard?.writeText(portalUrl); toast.success('Portal link copied', 'Share it with the client'); }}>
                <Share2 size={15} /> Copy client portal link
              </button>
              <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => nav('/approvals')}>
                <Copy size={15} /> Open approvals queue
              </button>
            </div>
          </div>

          <div className="card card-pad">
            <div className="small muted" style={{ marginBottom: 6 }}>Client portal</div>
            <div className="small" style={{ wordBreak: 'break-all', color: 'var(--ink-2)' }}>{portalUrl}</div>
            <div className="small muted" style={{ marginTop: 8 }}>The client opens this to view the document, download the PDF, approve or request changes.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
