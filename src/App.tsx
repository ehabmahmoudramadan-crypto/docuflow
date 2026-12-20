import React, { Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider, useStore } from './lib/store';
import { AppShell } from './components/AppShell';
import { Skeleton } from './components/ui';

const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const Documents = React.lazy(() => import('./pages/Documents'));
const Templates = React.lazy(() => import('./pages/Templates'));
const TemplateBuilder = React.lazy(() => import('./pages/TemplateBuilder'));
const DocumentEditor = React.lazy(() => import('./pages/DocumentEditor'));
const Preview = React.lazy(() => import('./pages/Preview'));
const Approvals = React.lazy(() => import('./pages/Approvals'));
const Customers = React.lazy(() => import('./pages/Customers'));
const Workflows = React.lazy(() => import('./pages/Workflows'));
const Archive = React.lazy(() => import('./pages/Archive'));
const Integrations = React.lazy(() => import('./pages/Integrations'));
const Settings = React.lazy(() => import('./pages/Settings'));
const Login = React.lazy(() => import('./pages/Login'));
const Pricing = React.lazy(() => import('./pages/Pricing'));
const Portal = React.lazy(() => import('./pages/Portal'));

function PageFallback() {
  return <div className="card"><Skeleton rows={6} /></div>;
}

function Gate({ children }: { children: React.ReactNode }) {
  const { ready, authed, ws } = useStore();
  const loc = useLocation();
  if (!ready) {
    return (
      <div className="content" style={{ maxWidth: 900, margin: '0 auto', paddingTop: 60 }}>
        <div className="card"><Skeleton rows={8} /></div>
      </div>
    );
  }
  if (!authed || !ws) {
    if (loc.pathname === '/login') return <>{children}</>;
    return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  }
  if (loc.pathname === '/login') return <Navigate to="/" replace />;
  return <AppShell>{children}</AppShell>;
}

function Router() {
  return (
    <Routes>
      <Route path="/portal/:token" element={<Portal />} />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/login" element={<Gate><Login /></Gate>} />
      <Route path="/" element={<Gate><Dashboard /></Gate>} />
      <Route path="/documents" element={<Gate><Documents /></Gate>} />
      <Route path="/templates" element={<Gate><Templates /></Gate>} />
      <Route path="/builder" element={<Gate><TemplateBuilder /></Gate>} />
      <Route path="/editor" element={<Gate><DocumentEditor /></Gate>} />
      <Route path="/preview" element={<Gate><Preview /></Gate>} />
      <Route path="/approvals" element={<Gate><Approvals /></Gate>} />
      <Route path="/customers" element={<Gate><Customers /></Gate>} />
      <Route path="/workflows" element={<Gate><Workflows /></Gate>} />
      <Route path="/archive" element={<Gate><Archive /></Gate>} />
      <Route path="/integrations" element={<Gate><Integrations /></Gate>} />
      <Route path="/settings" element={<Gate><Settings /></Gate>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Suspense fallback={<PageFallback />}>
          <Router />
        </Suspense>
      </HashRouter>
    </StoreProvider>
  );
}
