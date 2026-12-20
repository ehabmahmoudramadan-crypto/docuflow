import { Link } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';

const PLANS = [
  {
    name: 'Pilot',
    price: '$0',
    per: 'for 14 days',
    blurb: 'The full product, on your own templates, with the demo workspace to learn in.',
    features: ['1 workspace', '3 team members', 'Up to 30 documents a month', 'Templates and PDF export', 'Client portal'],
    cta: 'Start the pilot',
    featured: false,
  },
  {
    name: 'Studio',
    price: '$49',
    per: 'per month',
    blurb: 'For a services business issuing documents every day.',
    features: ['1 workspace', '10 team members', 'Unlimited documents', 'Approval workflow with versions', 'Automations and bulk generation', 'API link to your other systems'],
    cta: 'Choose Studio',
    featured: true,
  },
  {
    name: 'Firm',
    price: '$129',
    per: 'per month',
    blurb: 'For firms running several brands or departments from one office.',
    features: ['Everything in Studio', 'Unlimited team members', 'Role-based permissions per document', 'Multiple brands and identities', 'Priority support'],
    cta: 'Choose Firm',
    featured: false,
  },
];

export default function Pricing() {
  return (
    <div className="page-enter" style={{ maxWidth: 1100, margin: '0 auto', padding: '32px 24px 64px' }}>
      <div className="row" style={{ marginBottom: 28 }}>
        <Link to="/" className="btn btn-ghost btn-sm"><ArrowLeft size={14} /> Back to the workspace</Link>
        <div className="grow" />
        <div className="row" style={{ gap: 10 }}>
          <div className="brand-mark">DF</div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600 }}>DocuFlow</div>
        </div>
      </div>

      <div style={{ textAlign: 'center', marginBottom: 34 }}>
        <h2 style={{ fontSize: 32, letterSpacing: '-.02em' }}>Plans for an office that issues documents</h2>
        <p className="muted" style={{ maxWidth: 620, margin: '10px auto 0', fontSize: 14 }}>
          Every plan includes the template builder, the approval workflow and the client portal. Introductory pricing for the first pilot clients.
        </p>
      </div>

      <div className="price-grid">
        {PLANS.map((p) => (
          <div className={`card price-card ${p.featured ? 'featured' : ''}`} key={p.name}>
            <div className="row">
              <h3 style={{ fontSize: 16 }}>{p.name}</h3>
              <div className="grow" />
              {p.featured ? <span className="badge gold">Most chosen</span> : null}
            </div>
            <div className="amount" style={{ marginTop: 14 }}>{p.price} <small>{p.per}</small></div>
            <p className="small muted" style={{ marginTop: 8, minHeight: 40 }}>{p.blurb}</p>
            <ul className="price-list">
              {p.features.map((f) => <li key={f}><Check size={14} /> {f}</li>)}
            </ul>
            <div style={{ marginTop: 'auto', paddingTop: 20 }}>
              <Link to="/" className={`btn ${p.featured ? 'btn-primary' : 'btn-outline'}`} style={{ width: '100%' }}>{p.cta}</Link>
            </div>
          </div>
        ))}
      </div>

      <div className="card card-pad" style={{ marginTop: 26 }}>
        <div className="row wrap" style={{ gap: 18 }}>
          <div className="grow">
            <h3 style={{ fontSize: 15, marginBottom: 4 }}>First pilot</h3>
            <p className="small muted" style={{ margin: 0 }}>
              The demo workspace is loaded with a working office: documents at every approval stage, eight templates and the automations already running. Walk through it with a real client in the room.
            </p>
          </div>
          <Link to="/" className="btn btn-primary">Open the demo workspace</Link>
        </div>
      </div>
    </div>
  );
}
