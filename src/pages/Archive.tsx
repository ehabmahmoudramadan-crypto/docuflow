import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, RotateCcw, Trash2, Archive as ArchiveIcon } from 'lucide-react';
import { useStore } from '../lib/store';
import { Confirm, Empty, PageHead, SearchInput } from '../components/ui';
import { docTotal, money, shortDate } from '../lib/format';
import type { Doc } from '../lib/types';

export default function Archive() {
  const { ws, restoreDocument, removeDocument } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [toDelete, setToDelete] = useState<Doc | null>(null);

  const archived = (ws?.documents ?? []).filter((d) => d.status === 'archived');
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return archived
      .filter((d) => !needle || [d.title, d.number, d.data?.client_name ?? '', d.type].join(' ').toLowerCase().includes(needle))
      .sort((a, b) => (b.archived_at ?? b.updated_at).localeCompare(a.archived_at ?? a.updated_at));
  }, [archived, q]);

  return (
    <div className="page-enter">
      <PageHead title="Archive" sub="Documents taken out of the working list, kept with their versions and history." />

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body row wrap" style={{ gap: 10 }}>
          <SearchInput value={q} onChange={setQ} placeholder="Search the archive" />
          <div className="grow" />
          <span className="small muted">{archived.length} archived</span>
        </div>
      </div>

      <div className="card">
        {rows.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Client</th>
                  <th className="num">Total</th>
                  <th className="num">Archived</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="cell-strong">{d.title}</div>
                      <div className="cell-sub">{d.number} · {d.type}</div>
                    </td>
                    <td>{d.data?.client_name ?? '—'}</td>
                    <td className="num">{money(docTotal(d), d.data?.currency)}</td>
                    <td className="num cell-sub">{shortDate(d.archived_at ?? d.updated_at)}</td>
                    <td>
                      <div className="cell-actions">
                        <button className="btn btn-ghost btn-sm btn-icon" title="Preview" onClick={() => nav(`/preview?doc=${d.id}`)}><Eye size={15} /></button>
                        <button className="btn btn-ghost btn-sm btn-icon" title="Restore" onClick={() => void restoreDocument(d.id)}><RotateCcw size={15} /></button>
                        <button className="btn btn-ghost btn-sm btn-icon" title="Delete" onClick={() => setToDelete(d)}><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="The archive is empty" body="Archived documents land here instead of being deleted." action={<ArchiveIcon size={18} className="muted" />} />
        )}
      </div>

      <Confirm
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={() => { if (toDelete) void removeDocument(toDelete.id); }}
        title="Delete permanently?"
        body={`${toDelete?.title ?? ''} and its versions will be removed for good.`}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
