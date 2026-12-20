import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, CheckCircle2, Eye, MessageSquareWarning, Send, Clock } from 'lucide-react';
import { useStore } from '../lib/store';
import { Empty, Field, Modal, PageHead, Tabs } from '../components/ui';
import { FLOW_LABELS, canApprove, docTotal, flowIndex, money, relative, shortDate } from '../lib/format';
import { toast } from '../lib/toast';
import type { Doc } from '../lib/types';

type Tab = 'queue' | 'decided';

const STEP_LABEL: Record<string, string> = { review: 'Review', manager: 'Manager approval', client: 'Client', final: 'Final approval' };

export default function Approvals() {
  const { ws, role, advance } = useStore();
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>('queue');
  const [changeFor, setChangeFor] = useState<Doc | null>(null);
  const [comment, setComment] = useState('');

  const docs = ws?.documents ?? [];
  const approvals = ws?.approvals ?? [];
  const queue = docs.filter((d) => ['in_review', 'manager_approved', 'sent', 'changes_requested'].includes(d.status));
  const decided = docs.filter((d) => d.status === 'client_approved');

  const pendingByDoc = useMemo(() => {
    const m: Record<string, typeof approvals> = {};
    approvals.forEach((a) => { (m[a.document_id] ??= []).push(a); });
    return m;
  }, [approvals]);

  const act = async (d: Doc, action: 'approve_manager' | 'send_client' | 'approve_final' | 'review') => {
    const r = await advance(d.id, action);
    if (r.ok) toast.success(r.message ?? 'Done', d.number);
    else toast.error(r.message ?? 'Could not complete');
  };

  const submitChanges = async () => {
    if (!changeFor) return;
    const r = await advance(changeFor.id, 'request_changes', comment.trim() || undefined);
    toast.success(r.message ?? 'Changes requested');
    setChangeFor(null);
    setComment('');
  };

  return (
    <div className="page-enter">
      <PageHead title="Approvals" sub="Review, manager approval, client sign-off — with every version kept." />

      <Tabs
        tabs={[{ id: 'queue' as Tab, label: 'In the queue', count: queue.length }, { id: 'decided' as Tab, label: 'Final approvals', count: decided.length }]}
        value={tab}
        onChange={setTab}
      />

      <div className="col" style={{ gap: 14, marginTop: 16 }}>
        {(tab === 'queue' ? queue : decided).map((d) => {
          const idx = flowIndex(d.status);
          const list = pendingByDoc[d.id] ?? [];
          return (
            <div className="card" key={d.id}>
              <div className="card-body">
                <div className="row wrap" style={{ gap: 12 }}>
                  <div style={{ minWidth: 220 }}>
                    <div className="cell-strong" style={{ fontSize: 14 }}>{d.title}</div>
                    <div className="cell-sub">{d.number} · {d.type} · {ws?.customers.find((c) => c.id === d.customer_id)?.name ?? d.data?.client_name ?? '—'}</div>
                  </div>
                  <div className="grow" />
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 600 }}>{money(docTotal(d), d.data?.currency)}</div>
                    <div className="cell-sub">Updated {relative(d.updated_at)}</div>
                  </div>
                </div>

                <div className="steps" style={{ marginTop: 16 }}>
                  {FLOW_LABELS.map((l, i) => (
                    <div key={l} className={`step ${i < idx ? 'done' : i === idx ? 'current' : ''}`}>
                      <div className="dot">{i < idx ? '✓' : i + 1}</div>
                      <span className="lbl">{l}</span>
                      {i < FLOW_LABELS.length - 1 ? <div className="bar" /> : null}
                    </div>
                  ))}
                </div>

                <div className="row wrap" style={{ gap: 8, marginTop: 16 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => nav(`/preview?doc=${d.id}`)}><Eye size={14} /> Open preview</button>
                  {d.status === 'draft' ? (
                    <button className="btn btn-primary btn-sm" onClick={() => void act(d, 'review')}><Send size={14} /> Send for review</button>
                  ) : null}
                  {d.status === 'in_review' && canApprove(role) ? (
                    <>
                      <button className="btn btn-primary btn-sm" onClick={() => void act(d, 'approve_manager')}><Check size={14} /> Approve as manager</button>
                      <button className="btn btn-danger btn-sm" onClick={() => setChangeFor(d)}><MessageSquareWarning size={14} /> Request changes</button>
                    </>
                  ) : null}
                  {d.status === 'changes_requested' ? (
                    <>
                      <span className="badge changes"><Clock size={11} /> Waiting on edits</span>
                      <button className="btn btn-outline btn-sm" onClick={() => nav(`/editor?doc=${d.id}`)}>Open editor</button>
                      <button className="btn btn-primary btn-sm" onClick={() => void act(d, 'review')}><Send size={14} /> Resubmit for review</button>
                    </>
                  ) : null}
                  {d.status === 'manager_approved' ? (
                    <button className="btn btn-primary btn-sm" onClick={() => void act(d, 'send_client')}><Send size={14} /> Send to client</button>
                  ) : null}
                  {d.status === 'sent' ? (
                    <button className="btn btn-gold btn-sm" onClick={() => void act(d, 'approve_final')}><CheckCircle2 size={14} /> Record final approval</button>
                  ) : null}
                  <div className="grow" />
                  <span className="small muted">{list.length} recorded decision{list.length === 1 ? '' : 's'}</span>
                </div>

                {list.length ? (
                  <div className="timeline" style={{ marginTop: 12 }}>
                    {list.slice(0, 4).map((a) => (
                      <div className="tl-item" key={a.id} style={{ padding: '8px 0' }}>
                        <div className="tl-dot">
                          {a.status === 'approved' ? <Check size={12} /> : a.status === 'changes_requested' ? <MessageSquareWarning size={12} /> : <Clock size={12} />}
                        </div>
                        <div className="tl-body">
                          <div className="t">
                            {STEP_LABEL[a.step]} — {a.status.replace('_', ' ')}
                          </div>
                          <div className="s">
                            {a.actor ?? 'System'} · {shortDate(a.created_at)}
                            {a.comment ? ` · “${a.comment}”` : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}

        {!(tab === 'queue' ? queue : decided).length ? (
          <div className="card">
            <Empty title={tab === 'queue' ? 'Nothing waiting' : 'No final approvals yet'} body={tab === 'queue' ? 'Documents you send for review appear here.' : 'Approved documents are stored with every version.'} />
          </div>
        ) : null}
      </div>

      <Modal
        open={Boolean(changeFor)}
        onClose={() => setChangeFor(null)}
        title="Request changes"
        subtitle={changeFor?.number}
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setChangeFor(null)}>Cancel</button>
            <button className="btn btn-primary" onClick={() => void submitChanges()}>Send back for edits</button>
          </>
        }
      >
        <Field label="What needs changing?" hint="The note is kept on the document timeline.">
          <textarea className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="e.g. Add the payment schedule to section 4." />
        </Field>
      </Modal>
    </div>
  );
}
