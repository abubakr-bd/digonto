import React, { useEffect } from 'react';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { JudgeHub } from './components/JudgeHub';
import { PublicShell } from './components/PublicShell';
import { AppSessionGate, DemoSessionGate } from './components/SessionGate';

import Overview from './pages/app/Overview';
import Journey from './pages/app/Journey';
import Cases from './pages/app/Cases';
import CaseDetail from './pages/app/CaseDetail';
import Documents from './pages/app/Documents';
import DocumentDetail from './pages/app/DocumentDetail';
import Career from './pages/app/Career';
import Credentials from './pages/app/Credentials';
import Language from './pages/app/Language';
import Housing from './pages/app/Housing';
import Benefits from './pages/app/Benefits';
import Community from './pages/app/Community';
import Agents from './pages/app/Agents';
import Knowledge from './pages/app/Knowledge';
import Automations from './pages/app/Automations';
import Approvals from './pages/app/Approvals';
import Portal from './pages/app/Portal';
import AdminConsole from './pages/app/AdminConsole';
import Settings from './pages/app/Settings';

import Landing from './pages/public/Landing';
import DemoUser from './pages/public/DemoUser';
import DemoAdmin from './pages/public/DemoAdmin';
import Presentation from './pages/public/Presentation';
import PitchDeck from './pages/public/PitchDeck';
import Architecture from './pages/public/Architecture';
import DataModel from './pages/public/DataModel';
import Security from './pages/public/Security';
import AdminGovernance from './pages/public/AdminGovernance';
import Audit from './pages/public/Audit';
import Prompt from './pages/public/Prompt';
import Docs from './pages/public/Docs';
import NotFound from './pages/public/NotFound';

function ScrollToTop() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    document.getElementById('main-content')?.scrollTo({ top: 0 });
  }, [location.pathname]);
  return null;
}

function Public({ children }: { children: React.ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        {/* ------------------------------- public routes ------------------------------ */}
        <Route path="/" element={<Public><Landing /></Public>} />
        <Route path="/demo-user" element={<Public><DemoSessionGate persona="immigrant"><DemoUser /></DemoSessionGate></Public>} />
        <Route path="/demo-admin" element={<Public><DemoSessionGate persona="platform_admin"><DemoAdmin /></DemoSessionGate></Public>} />
        <Route path="/presentation" element={<Public><Presentation /></Public>} />
        <Route path="/pitchdeck" element={<Public><PitchDeck /></Public>} />
        <Route path="/architecture" element={<Public><Architecture /></Public>} />
        <Route path="/data" element={<Public><DataModel /></Public>} />
        <Route path="/security" element={<Public><Security /></Public>} />
        <Route path="/admin" element={<Public><AdminGovernance /></Public>} />
        <Route path="/audit" element={<Public><Audit /></Public>} />
        <Route path="/prompt" element={<Public><Prompt /></Public>} />
        <Route path="/docs" element={<Public><Docs /></Public>} />

        {/* ------------------------------ workspace routes ----------------------------- */}
        <Route
          path="/app"
          element={
            <AppSessionGate>
              <AppShell>
                <Outlet />
              </AppShell>
            </AppSessionGate>
          }
        >
          <Route index element={<Overview />} />
          <Route path="journey" element={<Journey />} />
          <Route path="cases" element={<Cases />} />
          <Route path="cases/:id" element={<CaseDetail />} />
          <Route path="documents" element={<Documents />} />
          <Route path="documents/:id" element={<DocumentDetail />} />
          <Route path="career" element={<Career />} />
          <Route path="credentials" element={<Credentials />} />
          <Route path="language" element={<Language />} />
          <Route path="housing" element={<Housing />} />
          <Route path="benefits" element={<Benefits />} />
          <Route path="community" element={<Community />} />
          <Route path="agents" element={<Agents />} />
          <Route path="knowledge" element={<Knowledge />} />
          <Route path="automations" element={<Automations />} />
          <Route path="approvals" element={<Approvals />} />
          <Route path="portal" element={<Portal />} />
          <Route path="admin" element={<AdminConsole />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="*" element={<Public><NotFound /></Public>} />
      </Routes>
      <JudgeHub />
    </>
  );
}
