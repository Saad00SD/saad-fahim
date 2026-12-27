import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

export type Theme = 'light' | 'dark';
const KEY = 'portfolio-theme';

function stored(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch { return null; }
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0f1318' : '#eff2f5');
}

export function useTheme(defaultTheme: 'system' | Theme = 'system') {
  const system = () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') as Theme;
  const [theme, setTheme] = useState<Theme>(() => stored() ?? (defaultTheme === 'system' ? system() : defaultTheme));

  useEffect(() => apply(theme), [theme]);
  useEffect(() => {
    if (defaultTheme !== 'system') return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { if (!stored()) setTheme(system()); };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [defaultTheme]);

  /** Switch theme, wiping the new one outward from the button that was pressed. */
  function toggle(event: React.MouseEvent) {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    const commit = () => { flushSync(() => setTheme(next)); apply(next); };
    try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
    if (!doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return commit();
    const box = event.currentTarget.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    doc.startViewTransition(commit).ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 520, easing: 'cubic-bezier(.6,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
      );
    }).catch(() => {});
  }
  return { theme, toggle };
}
