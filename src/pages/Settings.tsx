import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, LogOut, ShieldCheck, Users, Palette, Sparkles } from 'lucide-react';
import { useStore } from '../lib/store';
import { Field, PageHead } from '../components/ui';
import { isAdmin, shortDate } from '../lib/format';
import type { Role } from '../lib/types';

const ROLES: Role[] = ['owner', 'admin', 'manager', 'agent', 'viewer'];

export default function Settings() {
  const { ws, role, saveTenant, saveMemberRole, signOutUser, localMode, email } = useStore();
  const nav = useNavigate();
  const [name, setName] = useState(ws?.tenant.name ?? '');
  const [logoText, setLogoText] = useState(ws?.tenant.brand?.logoText ?? 'DF');
  const [primary, setPrimary] = useState(ws?.tenant.brand?.primary ?? '#4F46E5');
  const [accent, setAccent] = useState(ws?.tenant.brand?.accent ?? '#C7D2FE');
  const [gold, setGold] = useState(ws?.tenant.brand?.gold ?? '#D8A65A');
  const [font, setFont] = useState(ws?.tenant.brand?.font ?? 'DM Sans');

  useEffect(() => {
    if (!ws) return;
    setName(ws.tenant.name);
    setLogoText(ws.tenant.brand?.logoText ?? 'DF');
    setPrimary(ws.tenant.brand?.primary ?? '#4F46E5');
    setAccent(ws.tenant.brand?.accent ?? '#C7D2FE');
    setGold(ws.tenant.brand?.gold ?? '#D8A65A');
    setFont(ws.tenant.brand?.font ?? 'DM Sans');
  }, [ws?.tenant.id]);

  const admin = isAdmin(role);

  const saveIdentity = async () => {
    await saveTenant({
      name: name.trim() || ws?.tenant.name,
      brand: { logoText: logoText.toUpperCase(), primary, accent, gold, font },
    });
  };

  return (
    <div className="page-enter">
      <PageHead title="Settings" sub="Workspace identity, the team, and what each role is allowed to do." />

      <div className="split">
        <div className="col" style={{ gap: 14 }}>
          <div className="card">
            <div className="card-head"><Building2 size={15} /><h3>Workspace identity</h3></div>
            <div className="card-body col" style={{ gap: 14 }}>
              <Field label="Workspace name">
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} disabled={!admin} />
              </Field>
              <div className="grid grid-2" style={{ gap: 12 }}>
                <Field label="Logo mark" hint="Up to three characters">
                  <input className="input" value={logoText} maxLength={3} onChange={(e) => setLogoText(e.target.value)} disabled={!admin} />
                </Field>
                <Field label="Document font">
                  <select className="select" value={font} onChange={(e) => setFont(e.target.value)} disabled={!admin}>
                    {['DM Sans', 'Inter', 'Alexandria'].map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </Field>
              </div>
              <div className="grid grid-3" style={{ gap: 12 }}>
                <Field label="Primary"><input className="input" type="color" value={primary} onChange={(e) => setPrimary(e.target.value)} disabled={!admin} style={{ padding: 4 }} /></Field>
                <Field label="Accent"><input className="input" type="color" value={accent} onChange={(e) => setAccent(e.target.value)} disabled={!admin} style={{ padding: 4 }} /></Field>
                <Field label="Gold"><input className="input" type="color" value={gold} onChange={(e) => setGold(e.target.value)} disabled={!admin} style={{ padding: 4 }} /></Field>
              </div>
              <div className="row">
                <button className="btn btn-primary" onClick={() => void saveIdentity()} disabled={!admin}><Palette size={15} /> Save identity</button>
                <span className="small muted">Used on every document this workspace issues.</span>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><Users size={15} /><h3>Team and roles</h3><div className="grow" /><span className="small muted">{ws?.members.length ?? 0} members</span></div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Member</th><th>Email</th><th>Role</th><th className="num">Joined</th></tr>
                </thead>
                <tbody>
                  {(ws?.members ?? []).map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div className="row" style={{ gap: 10 }}>
                          <div className="brand-mark" style={{ width: 28, height: 28, fontSize: 11, background: 'var(--canvas-2)', color: 'var(--ink-2)' }}>
                            {(m.full_name ?? m.email ?? 'U').slice(0, 1)}
                          </div>
                          <span className="cell-strong">{m.full_name ?? '—'}</span>
                        </div>
                      </td>
                      <td className="cell-sub">{m.email ?? '—'}</td>
                      <td>
                        <select
                          className="select"
                          style={{ height: 36, width: 140, textTransform: 'capitalize' }}
                          value={m.role}
                          disabled={!admin || m.role === 'owner'}
                          onChange={(e) => void saveMemberRole(m.id, e.target.value as Role)}
                        >
                          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </td>
                      <td className="num cell-sub">{shortDate(m.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card-foot">
              <span className="small muted"><ShieldCheck size={12} /> Owners and admins manage the workspace; managers approve; agents create; viewers read.</span>
            </div>
          </div>
        </div>

        <div className="col" style={{ gap: 14 }}>
          <div className="card">
            <div className="card-head"><h3>Workspace</h3></div>
            <div className="card-body col small" style={{ gap: 10 }}>
              <div className="row"><span className="muted">Plan</span><span className="right badge gold">{ws?.tenant.plan}</span></div>
              <div className="row"><span className="muted">Signed in as</span><span className="right">{email ?? ws?.member.email}</span></div>
              <div className="row"><span className="muted">Your role</span><span className="right" style={{ textTransform: 'capitalize' }}>{role}</span></div>
              <div className="row"><span className="muted">Documents</span><span className="right">{ws?.documents.length ?? 0}</span></div>
              <div className="row"><span className="muted">Templates</span><span className="right">{ws?.templates.length ?? 0}</span></div>
              <div className="row"><span className="muted">Data</span><span className="right">{localMode ? 'Local demo store' : 'Live database, row-level security'}</span></div>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><Sparkles size={15} /><h3>Demo workspace</h3></div>
            <div className="card-body col small" style={{ gap: 10 }}>
              <div className="muted">This workspace is seeded so a first pilot can be walked through end to end: documents at every approval stage, eight templates, five customers and four automations.</div>
              <button className="btn btn-outline btn-sm" onClick={() => nav('/pricing')}>See plans</button>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h3>Session</h3></div>
            <div className="card-body">
              <button className="btn btn-outline" style={{ width: '100%' }} onClick={() => void signOutUser()}><LogOut size={15} /> Sign out</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
