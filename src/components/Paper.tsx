// paper renderer
import type { Block, Doc, Template } from '../lib/types';
import { money, shortDate, totals } from '../lib/format';

interface Props {
  doc: Doc;
  template?: Template | null;
  brand?: Template['brand'];
  highlight?: boolean;
  hotVar?: string | null;
  onVarClick?: (variable: string) => void;
  flipKey?: number;
  companyName?: string;
}

const DEFAULT_BLOCKS: Block[] = [
  { id: 'd-logo', type: 'logo', label: 'Company logo' },
  { id: 'd-head', type: 'heading', label: 'Document title' },
  { id: 'd-client', type: 'field', label: 'Client name', variable: 'client_name' },
  { id: 'd-date', type: 'field', label: 'Issue date', variable: 'date' },
  { id: 'd-items', type: 'items_table', label: 'Items and prices' },
  { id: 'd-totals', type: 'totals', label: 'Totals' },
  { id: 'd-sign', type: 'signature', label: 'Signature' },
];

export function Paper({ doc, template, brand, highlight, hotVar, onVarClick, flipKey, companyName }: Props) {
  const blocks = template?.blocks?.length ? template.blocks : DEFAULT_BLOCKS;
  const b = brand ?? template?.brand ?? { primary: '#4F46E5', accent: '#C7D2FE', gold: '#D8A65A', font: 'DM Sans', logoText: 'DF' };
  const t = totals(doc.items ?? [], doc.data?.discount ?? 0);
  const currency = doc.data?.currency || 'USD';

  const Var = ({ variable, fallback }: { variable: string; fallback?: string }) => {
    const raw = (doc.data as Record<string, string | number | undefined>)[variable];
    const value = raw === undefined || raw === '' ? (fallback ?? '—') : String(raw);
    const isDate = variable.toLowerCase().includes('date');
    const shown = isDate && value !== '—' ? shortDate(value) : value;
    const cls = `var-field ${hotVar === variable ? 'hot' : ''}`;
    if (!highlight) return <span>{shown}</span>;
    return (
      <span
        className={cls}
        role={onVarClick ? 'button' : undefined}
        tabIndex={onVarClick ? 0 : undefined}
        onClick={() => onVarClick?.(variable)}
        onKeyDown={(e) => { if (e.key === 'Enter') onVarClick?.(variable); }}
        title={`{{${variable}}}`}
      >
        {shown}
      </span>
    );
  };

  const renderBlock = (block: Block, i: number) => {
    const style = { animationDelay: `${i * 40}ms` };
    switch (block.type) {
      case 'logo':
        return (
          <div className="paper-body-block" style={style} key={block.id}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {b.logoUrl ? (
                <img src={b.logoUrl} alt="Company logo" style={{ height: 44, maxWidth: 140, objectFit: 'contain' }} />
              ) : (
                <div className="paper-logo" style={{ background: b.primary }}>{b.logoText}</div>
              )}
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 15 }}>{companyName ?? 'Your company'}</div>
                <div style={{ fontSize: 11.5, color: '#8A7F6B', letterSpacing: '.06em', textTransform: 'uppercase' }}>Document office</div>
              </div>
            </div>
          </div>
        );
      case 'heading':
        return (
          <div className="paper-body-block" style={style} key={block.id}>
            <div className="paper-title" style={{ marginTop: 22 }}>{block.value || doc.type}</div>
          </div>
        );
      case 'text':
        return (
          <div className="paper-body-block" style={style} key={block.id}>
            <p style={{ margin: '18px 0 0', fontSize: 12.5, lineHeight: 1.75, color: '#4A4F5A' }}>{block.value}</p>
          </div>
        );
      case 'field':
        return (
          <div className="paper-body-block" style={style} key={block.id}>
            <div style={{ display: 'flex', gap: 8, fontSize: 12.5, padding: '5px 0' }}>
              <span style={{ color: '#8A7F6B', minWidth: 120 }}>{block.label}</span>
              <span style={{ fontWeight: 500 }}>
                <Var variable={block.variable ?? 'client_name'} />
              </span>
            </div>
          </div>
        );
      case 'items_table':
        return (
          <div className="paper-body-block" style={style} key={block.id}>
            <h4>Items and prices</h4>
            <table>
              <thead>
                <tr>
                  <th style={{ width: '52%' }}>Description</th>
                  <th style={{ width: 60, textAlign: 'right' }}>Qty</th>
                  <th style={{ width: 110, textAlign: 'right' }}>Unit price</th>
                  <th style={{ width: 70, textAlign: 'right' }}>Tax</th>
                  <th style={{ width: 110, textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {(doc.items ?? []).map((it, idx) => (
                  <tr key={idx}>
                    <td>{it.description || '—'}</td>
                    <td style={{ textAlign: 'right' }}>{it.qty}</td>
                    <td style={{ textAlign: 'right' }}>{money(it.unit_price, currency)}</td>
                    <td style={{ textAlign: 'right' }}>{it.tax_rate ? `${it.tax_rate}%` : '—'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 500 }}>{money(it.qty * it.unit_price, currency)}</td>
                  </tr>
                ))}
                {!doc.items?.length ? (
                  <tr><td colSpan={5} style={{ color: '#9A9385', fontStyle: 'italic' }}>No line items yet</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>
        );
      case 'totals':
        return (
          <div className="paper-body-block" style={style} key={block.id}>
            <div className="totals">
              <div className="row"><span>Subtotal</span><span>{money(t.subtotal, currency)}</span></div>
              {t.tax > 0 ? <div className="row"><span>Tax</span><span>{money(t.tax, currency)}</span></div> : null}
              {t.discount > 0 ? <div className="row"><span>Discount</span><span>-{money(t.discount, currency)}</span></div> : null}
              <div className="row grand"><span>Total</span><span>{money(t.total, currency)}</span></div>
            </div>
          </div>
        );
      case 'signature':
        return (
          <div className="paper-body-block" style={style} key={block.id}>
            <div style={{ display: 'flex', gap: 40, marginTop: 44 }}>
              <div style={{ flex: 1 }}>
                <div style={{ borderTop: `1px solid ${b.gold}`, paddingTop: 8, fontSize: 11.5, color: '#8A7F6B' }}>Authorised signature</div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ borderTop: `1px solid ${b.gold}`, paddingTop: 8, fontSize: 11.5, color: '#8A7F6B' }}>Client acceptance</div>
              </div>
            </div>
          </div>
        );
      case 'note':
        return (
          <div className="paper-body-block" style={style} key={block.id}>
            <div style={{ marginTop: 24, padding: '12px 14px', background: 'rgba(216,166,90,.09)', borderLeft: `3px solid ${b.gold}`, fontSize: 12, color: '#6B6152' }}>
              {block.value || 'Note'}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className={`paper ${flipKey !== undefined ? 'flip' : ''}`} key={flipKey} id="docuflow-paper">
      <div className="paper-head">
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 12, letterSpacing: '.16em', textTransform: 'uppercase', color: '#8A7F6B' }}>
            {doc.type}
          </div>
          <div style={{ fontSize: 10.5, color: '#A29883', marginTop: 6, letterSpacing: '.04em' }}>Prepared for</div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 15, marginTop: 2, fontWeight: 600 }}>
            {doc.data?.client_company || doc.data?.client_name || 'Client'}
          </div>
        </div>
        <div className="paper-meta">
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 13, color: '#23262E', fontWeight: 600 }}>{doc.number}</div>
          <div>Issued {shortDate(doc.data?.date)}</div>
          {doc.type === 'Invoice' && doc.data?.due_date ? <div>Due {shortDate(doc.data.due_date)}</div> : null}
          <div style={{ color: '#8A7F6B' }}>{doc.status.replace(/_/g, ' ')}</div>
        </div>
      </div>
      {blocks.map(renderBlock)}
      <div style={{ marginTop: 34, paddingTop: 12, borderTop: '1px solid #EFEBE3', display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#A9A294' }}>
        <span>{companyName ?? 'DocuFlow'}</span>
        <span>{doc.number} · page 1 of 1</span>
      </div>
    </div>
  );
}
