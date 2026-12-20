import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, FileText, CheckSquare, Send, Clock, Plus, Eye, PenLine, Workflow as WfIcon } from 'lucide-react';
import { useStore } from '../lib/store';
import { PageHead, StatusBadge, Empty } from '../components/ui';
import { docTotal, money, relative, shortDate } from '../lib/format';
import type { Doc } from '../lib/types';

export default function Dashboard() {
  const { ws } = useStore();
  const nav = useNavigate();
  const [filter, setFilter] = useState<'all' | 'review' | 'sent'>('all');

  const docs = ws?.documents ?? [];
  const active = docs.filter((d) => d.status !== 'archived');
  const review = docs.filter((d) => ['in_review', 'changes_requested', 'manager_approved'].includes(d.status));
  const sent = docs.filter((d) => d.status === 'sent');
  const drafts = docs.filter((d) => d.status === 'draft');
  const inCirculation = sent.reduce((s, d) => s + docTotal(d), 0);

  const recent = useMemo(() => {
    const list = filter === 'all' ? active : filter === 'review' ? review : sent;
    return [...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 7);
  }, [active, filter, review, sent]);

  const activity = (ws?.activity ?? []).slice(0, 7);

  const openDoc = (d: Doc, mode: 'edit' | 'preview') => nav(`/${mode === 'edit' ? 'editor' : 'preview'}?doc=${d.id}`);

  return (
    <div className="page-enter">
      <PageHead
        title={`Good to see you, ${(ws?.member.full_name ?? 'there').split(' ')[0]}`}
        sub="Recent documents and the operations moving through the office today."
      >
        <button className="btn btn-outline" onClick={() => nav('/approvals')}>
          <CheckSquare size={15} /> Review queue
        </button>
        <button className="btn btn-primary" onClick={() => nav('/documents?new=1')}>
          <Plus size={16} /> New document
        </button>
      </PageHead>

      <div className="stat-grid stagger" style={{ marginBottom: 18 }}>
        <div className="card stat">
          <div className="label">Active documents</div>
          <div className="value">{active.length}</div>
          <div className="foot">{drafts.length} draft{drafts.length === 1 ? '' : 's'} in progress</div>
        </div>
        <div className="card stat">
          <div className="label">Awaiting approval</div>
          <div className="value indigo">{review.length}</div>
          <div className="foot">Review, manager and change requests</div>
        </div>
        <div className="card stat">
          <div className="label">With clients</div>
          <div className="value">{sent.length}</div>
          <div className="foot">{money(inCirculation)} in circulation</div>
        </div>
        <div className="card stat">
          <div className="label">Final approvals</div>
          <div className="value gold">{docs.filter((d) => d.status === 'client_approved').length}</div>
          <div className="foot">Signed off and stored</div>
        </div>
      </div>

      <div className="split">
        <div className="card">
          <div className="card-head">
            <h3>Recent documents</h3>
            <div className="grow" />
            <div className="row" style={{ gap: 4 }}>
              {([['all', 'All'], ['review', 'In review'], ['sent', 'Sent']] as const).map(([id, label]) => (
                <button key={id} className={`btn btn-sm ${filter === id ? 'btn-gold' : 'btn-ghost'}`} onClick={() => setFilter(id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          {recent.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Client</th>
                    <th>Status</th>
                    <th className="num">Total</th>
                    <th className="num">Updated</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {recent.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <div className="cell-strong">{d.title}</div>
                        <div className="cell-sub">{d.number} · {d.type}</div>
                      </td>
                      <td>{ws?.customers.find((c) => c.id === d.customer_id)?.name ?? d.data?.client_name ?? '—'}</td>
                      <td><StatusBadge status={d.status} /></td>
                      <td className="num">{money(docTotal(d), d.data?.currency)}</td>
                      <td className="num cell-sub">{relative(d.updated_at)}</td>
                      <td>
                        <div className="cell-actions">
                          <button className="btn btn-ghost btn-sm btn-icon" title="Edit" onClick={() => openDoc(d, 'edit')}><PenLine size={15} /></button>
                          <button className="btn btn-ghost btn-sm btn-icon" title="Preview" onClick={() => openDoc(d, 'preview')}><Eye size={15} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="Nothing here yet" body="Create a document to see it on the dashboard." />
          )}
          <div className="card-foot">
            <Link to="/documents" className="btn btn-ghost btn-sm">All documents <ArrowUpRight size={14} /></Link>
          </div>
        </div>

        <div className="col">
          <div className="card">
            <div className="card-head"><h3>Recent operations</h3></div>
            <div className="card-body" style={{ paddingTop: 6 }}>
              <div className="timeline">
                {activity.length ? activity.map((a) => (
                  <div className="tl-item" key={a.id}>
                    <div className="tl-dot">
                      {a.kind === 'sent' ? <Send size={13} /> : a.kind === 'automation' ? <WfIcon size={13} /> : a.kind === 'approved' ? <CheckSquare size={13} /> : <FileText size={13} />}
                    </div>
                    <div className="tl-body">
                      <div className="t">{a.message}</div>
                      <div className="s">{a.actor ?? 'System'} · {relative(a.created_at)}</div>
                    </div>
                  </div>
                )) : <Empty title="No activity yet" />}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h3>Next due</h3></div>
            <div className="card-body" style={{ paddingTop: 8 }}>
              {docs
                .filter((d) => d.type === 'Invoice' && d.status !== 'archived' && d.data?.due_date)
                .sort((a, b) => (a.data.due_date ?? '').localeCompare(b.data.due_date ?? ''))
                .slice(0, 3)
                .map((d) => (
                  <div key={d.id} className="row" style={{ padding: '9px 0', borderBottom: '1px solid var(--line)' }}>
                    <Clock size={14} className="muted" />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500 }}>{d.number}</div>
                      <div className="cell-sub">{d.data?.client_name ?? '—'}</div>
                    </div>
                    <div className="small muted">{shortDate(d.data?.due_date)}</div>
                  </div>
                ))}
              {!docs.some((d) => d.type === 'Invoice' && d.data?.due_date) ? (
                <div className="small muted" style={{ padding: '8px 0' }}>No invoices with a due date.</div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
