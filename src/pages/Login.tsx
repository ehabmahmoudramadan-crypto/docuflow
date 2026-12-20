import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, FileCheck2, Loader2, ShieldCheck } from 'lucide-react';
import { useStore } from '../lib/store';
import { Field } from '../components/ui';
import { DEMO_EMAIL, DEMO_PASSWORD, remoteEnabled } from '../lib/db';

export default function Login() {
  const { signInAs, signInDemo, error } = useStore();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'demo' | 'form' | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy('form');
    try {
      await signInAs(email.trim(), password);
      nav('/', { replace: true });
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not sign in');
    } finally { setBusy(null); }
  };

  const demo = async () => {
    setErr(null);
    setBusy('demo');
    try {
      await signInDemo();
      nav('/', { replace: true });
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not open the demo');
    } finally { setBusy(null); }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-art">
        <div className="row" style={{ gap: 10 }}>
          <div className="brand-mark" style={{ background: 'rgba(255,255,255,.12)', color: '#fff' }}>DF</div>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 15 }}>DocuFlow</div>
            <div style={{ fontSize: 10, letterSpacing: '.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,.55)' }}>Document office</div>
          </div>
        </div>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <h2>Paperwork that writes itself.</h2>
          <p>Quotations, invoices and contracts generated from a template, approved in order, and signed off by the client — without opening a word processor.</p>
          <div className="row" style={{ gap: 18, marginTop: 28, color: 'rgba(255,255,255,.75)', fontSize: 12.5 }}>
            <span className="row" style={{ gap: 6 }}><FileCheck2 size={14} /> Live preview</span>
            <span className="row" style={{ gap: 6 }}><ShieldCheck size={14} /> Tenant isolation</span>
          </div>
        </div>
        <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,.45)' }}>Every version kept. Every approval recorded.</div>
      </div>

      <div className="auth-form">
        <div className="auth-card">
          <h2 style={{ fontSize: 24, marginBottom: 6 }}>Sign in</h2>
          <p className="muted" style={{ marginTop: 0, marginBottom: 22, fontSize: 13 }}>Use your workspace account, or open the demo workspace.</p>

          <form onSubmit={submit} className="col" style={{ gap: 14 }}>
            <Field label="Email">
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="username" required />
            </Field>
            <Field label="Password">
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" required />
            </Field>
            {err || error ? <div className="small" style={{ color: 'var(--danger)' }}>{err ?? error}</div> : null}
            <button className="btn btn-primary" style={{ width: '100%' }} disabled={busy !== null} type="submit">
              {busy === 'form' ? <Loader2 size={15} className="spin" /> : null} Sign in <ArrowRight size={15} />
            </button>
          </form>

          <div className="row" style={{ gap: 10, margin: '18px 0' }}>
            <div style={{ height: 1, background: 'var(--line)', flex: 1 }} />
            <span className="small muted">or</span>
            <div style={{ height: 1, background: 'var(--line)', flex: 1 }} />
          </div>

          <button className="btn btn-outline" style={{ width: '100%' }} onClick={() => void demo()} disabled={busy !== null}>
            {busy === 'demo' ? <Loader2 size={15} className="spin" /> : null} Enter the demo workspace
          </button>
          <div className="small muted" style={{ marginTop: 10, textAlign: 'center' }}>
            {remoteEnabled ? `Demo account: ${DEMO_EMAIL}` : 'Demo data is local to this browser.'}
          </div>
          <div className="small muted" style={{ marginTop: 18, textAlign: 'center' }}>
            <a href="#/pricing" style={{ color: 'var(--primary)' }}>Plans and pricing</a>
          </div>
          <style>{`.spin { animation: spin 900ms linear infinite; } @keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <input type="hidden" value={DEMO_PASSWORD} readOnly />
        </div>
      </div>
    </div>
  );
}
