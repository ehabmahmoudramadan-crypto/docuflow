import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, FileText, LayoutTemplate, Wand2, PenLine, Eye, CheckSquare, Users, Workflow,
  Archive, Plug, Settings, Menu, X, LogOut, Search, Plus, ChevronsUpDown, Sparkles, Building2,
} from 'lucide-react';
import { useStore } from '../lib/store';
import { canEdit } from '../lib/format';
import { ToastHost } from './ui';

export const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, group: 'Workspace' },
  { to: '/documents', label: 'Documents', icon: FileText, group: 'Workspace' },
  { to: '/templates', label: 'Templates', icon: LayoutTemplate, group: 'Workspace' },
  { to: '/builder', label: 'Template Builder', icon: Wand2, group: 'Create' },
  { to: '/editor', label: 'Document Editor', icon: PenLine, group: 'Create' },
  { to: '/preview', label: 'Preview', icon: Eye, group: 'Create' },
  { to: '/approvals', label: 'Approvals', icon: CheckSquare, group: 'Flow' },
  { to: '/customers', label: 'Customers', icon: Users, group: 'Flow' },
  { to: '/workflows', label: 'Workflows', icon: Workflow, group: 'Flow' },
  { to: '/archive', label: 'Archive', icon: Archive, group: 'System' },
  { to: '/integrations', label: 'Integrations', icon: Plug, group: 'System' },
  { to: '/settings', label: 'Settings', icon: Settings, group: 'System' },
];

const GROUPS = ['Workspace', 'Create', 'Flow', 'System'];

function Brand() {
  const { ws } = useStore();
  const logo = ws?.tenant.brand?.logoText ?? 'DF';
  return (
    <div className="brand">
      <div className="brand-mark" style={{ background: `linear-gradient(150deg, ${ws?.tenant.brand?.primary ?? '#4F46E5'}, #6D63EE)` }}>
        {logo}
      </div>
      <div>
        <div className="brand-name">Docu<span>Flow</span></div>
        <div className="brand-sub">Documents</div>
      </div>
    </div>
  );
}

function NavList({ onNavigate, counts }: { onNavigate?: () => void; counts: Record<string, number> }) {
  return (
    <nav className="nav">
      {GROUPS.map((g) => (
        <div key={g}>
          <div className="nav-label">{g}</div>
          {NAV.filter((n) => n.group === g).map((n) => {
            const Icon = n.icon;
            const c = counts[n.to];
            return (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === '/'}
                onClick={onNavigate}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={16} />
                <span>{n.label}</span>
                {c ? <span className="count">{c}</span> : null}
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { ws, signOutUser, role } = useStore();
  const [drawer, setDrawer] = useState(false);
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const loc = useLocation();

  useEffect(() => { setDrawer(false); }, [loc.pathname]);

  const docs = ws?.documents ?? [];
  const counts: Record<string, number> = {
    '/documents': docs.filter((d) => d.status !== 'archived').length || 0,
    '/approvals': docs.filter((d) => ['in_review', 'changes_requested', 'manager_approved'].includes(d.status)).length || 0,
    '/archive': docs.filter((d) => d.status === 'archived').length || 0,
  };

  const current = NAV.find((n) => (n.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(n.to)));

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim()) nav(`/documents?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <Brand />
        <NavList counts={counts} />
        <div className="sidebar-foot">
          <div className="row" style={{ gap: 10 }}>
            <div className="brand-mark" style={{ width: 30, height: 30, background: 'var(--canvas-2)', color: 'var(--ink-2)', fontSize: 12 }}>
              {(ws?.member.full_name ?? 'U').slice(0, 1)}
            </div>
            <div className="grow" style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12.5, fontWeight: 550, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {ws?.member.full_name ?? ws?.member.email}
              </div>
              <div className="small muted" style={{ textTransform: 'capitalize' }}>{role}</div>
            </div>
            <button className="btn btn-ghost btn-icon btn-sm" onClick={() => void signOutUser()} aria-label="Sign out" title="Sign out">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      {drawer ? (
        <>
          <div className="drawer-scrim" onClick={() => setDrawer(false)} />
          <div className="drawer" role="dialog" aria-label="Menu">
            <div className="row" style={{ padding: '0 16px', height: 68, borderBottom: '1px solid var(--line)' }}>
              <div className="grow"><Brand /></div>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setDrawer(false)} aria-label="Close menu"><X size={18} /></button>
            </div>
            <NavList counts={counts} onNavigate={() => setDrawer(false)} />
            <div className="sidebar-foot">
              <button className="btn btn-outline" style={{ width: '100%' }} onClick={() => void signOutUser()}>
                <LogOut size={15} /> Sign out
              </button>
            </div>
          </div>
        </>
      ) : null}

      <div className="main">
        <header className="topbar">
          <button className="btn btn-ghost btn-icon" onClick={() => setDrawer(true)} aria-label="Open menu" style={{ display: 'none' }} id="menu-btn">
            <Menu size={18} />
          </button>
          <div>
            <div className="topbar-crumb">{ws?.tenant.name ?? 'Workspace'}</div>
            <h1>{current?.label ?? 'DocuFlow'}</h1>
          </div>
          <div className="topbar-spacer" />
          <form onSubmit={onSearch} className="search" style={{ maxWidth: 320 }}>
            <Search size={15} />
            <input className="input" placeholder="Search documents, numbers, clients" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
          </form>
          {canEdit(role) ? (
            <button className="btn btn-primary" onClick={() => nav('/documents?new=1')}>
              <Plus size={16} /> New document
            </button>
          ) : null}
        </header>
        <main className="content">{children}</main>
      </div>
      <ToastHost />
      <style>{`
        @media (max-width: 900px) { #menu-btn { display: inline-flex !important; } }
      `}</style>
    </div>
  );
}

export const IconMap = { Sparkles, ChevronsUpDown, Building2 };
