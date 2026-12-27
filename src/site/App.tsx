import { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { applyAccent, AssetOverrides, normalizeContent, type Content } from '@/shared/content';
import { useTheme } from '@/shared/theme';
import { Footer, Header } from './Chrome';
import Hero from './Hero';
import { SectionView } from './Sections';

// The dashboard shows drafts by loading this page in a frame and posting the content to it.
const PREVIEW = new URLSearchParams(location.search).has('preview') && window.parent !== window;

async function loadContent(): Promise<Content> {
  const url = `${import.meta.env.BASE_URL}content/content.json`;
  const attempt = async () => {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(String(res.status));
    return normalizeContent(await res.json());
  };
  return attempt().catch(() => new Promise<void>(r => setTimeout(r, 800)).then(attempt));
}

export default function App() {
  const [content, setContent] = useState<Content | null>(null);
  const [assets, setAssets] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!PREVIEW) { loadContent().then(setContent, () => setFailed(true)); return; }
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent || e.data?.type !== 'preview-content') return;
      setAssets(e.data.assets ?? {});
      setContent(normalizeContent(e.data.content));
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'preview-ready' }, location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (failed) {
    return <div className="load-error"><h1>The page could not load</h1><p>Check your connection, then try again.</p>
      <button className="btn primary" onClick={() => location.reload()}>Reload</button></div>;
  }
  if (!content) return null;
  return <AssetOverrides.Provider value={assets}><MotionConfig reducedMotion="user"><Page content={content} /></MotionConfig></AssetOverrides.Provider>;
}

function Page({ content }: { content: Content }) {
  const { theme, toggle } = useTheme(content.settings.defaultTheme);
  const { profile, settings } = content;
  useEffect(() => applyAccent(settings.accent), [settings.accent]);
  useEffect(() => { document.title = [profile.name, profile.role].filter(Boolean).join(' | '); }, [profile.name, profile.role]);
  // Content and fonts arrive after the browser has tried to jump to a #section link, so do it again.
  useEffect(() => {
    if (location.hash.length < 2) return;
    const jump = () => document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: 'instant' });
    jump();
    // Ask for the font by name: `fonts.ready` can resolve before loading has even started.
    document.fonts.load('1em "Archivo Variable"').then(() => requestAnimationFrame(jump), () => {});
  }, []);
  const sections = content.sections.filter(s => s.visible);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <Header content={content} sections={sections} theme={theme} onToggleTheme={toggle} />
      <main id="main" tabIndex={-1}>
        <Hero content={content} />
        {sections.map(s => <SectionView key={s.id} section={s} content={content} />)}
      </main>
      <Footer content={content} />
    </>
  );
}
