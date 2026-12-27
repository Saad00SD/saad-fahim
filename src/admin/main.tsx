import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@/shared/base.css';
import './admin.css';
import { applyAccent } from '@/shared/content';
import Dashboard from './Dashboard';
import Login, { type Session } from './Login';

function Admin() {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => applyAccent(session?.content.settings.accent ?? 'ember'), [session]);
  return session ? <Dashboard session={session} onLogOut={() => setSession(null)} /> : <Login onReady={setSession} />;
}

try {
  const t = localStorage.getItem('portfolio-theme');
  document.documentElement.dataset.theme = t ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
} catch { /* storage blocked: stay on day mode */ }
createRoot(document.getElementById('root')!).render(<Admin />);
