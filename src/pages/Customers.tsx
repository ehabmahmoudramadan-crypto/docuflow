import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Phone, Plus, Search, Trash2, Pencil, FileText } from 'lucide-react';
import { useStore } from '../lib/store';
import { Confirm, Empty, Field, Modal, PageHead } from '../components/ui';
import { canEdit, docTotal, money, shortDate } from '../lib/format';
import type { Customer } from '../lib/types';

export default function Customers() {
  const { ws, role, saveCustomer, removeCustomer } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Partial<Customer> | null>(null);
  const [toDelete, setToDelete] = useState<Customer | null>(null);
  const [busy, setBusy] = useState(false);

  const customers = ws?.customers ?? [];
  const docs = ws?.documents ?? [];

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return customers
      .map((c) => {
        const own = docs.filter((d) => d.customer_id === c.id && d.status !== 'archived');
        return { c, count: own.length, value: own.reduce((s, d) => s + docTotal(d), 0), last: own.map((d) => d.updated_at).sort().pop() };
      })
      .filter(({ c }) => !needle || [c.name, c.company ?? '', c.email ?? '', c.phone ?? ''].join(' ').toLowerCase().includes(needle))
      .sort((a, b) => a.c.name.localeCompare(b.c.name));
  }, [customers, docs, q]);

  const submit = async () => {
    if (!editing?.name?.trim()) return;
    setBusy(true);
    try { await saveCustomer({ ...editing, name: editing.name.trim() }); setEditing(null); }
    finally { setBusy(false); }
  };

  return (
    <div className="page-enter">
      <PageHead title="Customers" sub="Everyone the office issues documents to, with what is open and what it is worth.">
        {canEdit(role) ? (
          <button className="btn btn-primary" onClick={() => setEditing({ name: '', company: '', email: '', phone: '', notes: '' })}>
            <Plus size={16} /> Add customer
          </button>
        ) : null}
      </PageHead>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body">
          <div className="search" style={{ maxWidth: 420 }}>
            <Search size={15} />
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customers" aria-label="Search customers" />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>{rows.length} customer{rows.length === 1 ? '' : 's'}</h3></div>
        {rows.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Contact</th>
                  <th className="num">Documents</th>
                  <th className="num">Open value</th>
                  <th className="num">Last activity</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map(({ c, count, value, last }) => (
                  <tr key={c.id}>
                    <td>
                      <div className="cell-strong">{c.name}</div>
                      <div className="cell-sub">{c.company ?? '—'}</div>
                    </td>
                    <td>
                      <div className="row small" style={{ gap: 6 }}><Mail size={12} className="muted" /> {c.email ?? '—'}</div>
                      <div className="row small muted" style={{ gap: 6 }}><Phone size={12} /> {c.phone ?? '—'}</div>
                    </td>
                    <td className="num">{count}</td>
                    <td className="num">{money(value)}</td>
                    <td className="num cell-sub">{last ? shortDate(last) : '—'}</td>
                    <td>
                      <div className="cell-actions">
                        <button className="btn btn-ghost btn-sm btn-icon" title="Documents" onClick={() => nav(`/documents?q=${encodeURIComponent(c.name)}`)}><FileText size={15} /></button>
                        <button className="btn btn-ghost btn-sm btn-icon" title="Edit" onClick={() => setEditing(c)}><Pencil size={15} /></button>
                        <button className="btn btn-ghost btn-sm btn-icon" title="Delete" onClick={() => setToDelete(c)}><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty title="No customers yet" body="Add the first customer to start issuing documents." />}
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit customer' : 'Add customer'}
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy || !editing?.name?.trim()} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save customer'}</button>
          </>
        }
      >
        {editing ? (
          <>
            <Field label="Name"><input className="input" value={editing.name ?? ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Company"><input className="input" value={editing.company ?? ''} onChange={(e) => setEditing({ ...editing, company: e.target.value })} /></Field>
            <Field label="Email"><input className="input" type="email" value={editing.email ?? ''} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></Field>
            <Field label="Phone"><input className="input" value={editing.phone ?? ''} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} /></Field>
            <Field label="Notes"><textarea className="textarea" value={editing.notes ?? ''} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} /></Field>
          </>
        ) : null}
      </Modal>

      <Confirm
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={() => { if (toDelete) void removeCustomer(toDelete.id); }}
        title="Delete customer?"
        body={`${toDelete?.name ?? ''} will be removed from the customer list. Their documents stay in the office.`}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
