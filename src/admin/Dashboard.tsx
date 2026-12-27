import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Eye, EyeOff, LogOut, Moon, Pencil, Plus, Sun, Trash2, X } from 'lucide-react';
import { ACCENTS, applyAccent, AssetOverrides, type Content, type Section } from '@/shared/content';
import { useTheme } from '@/shared/theme';
import { Fields, UploadContext } from './Fields';
import { publish, waitUntilLive } from './github';
import type { Session } from './Login';
import { COLLECTIONS, CUSTOM_ITEM_BLANK, CUSTOM_ITEM_FIELDS, findProblems, HERO_FIELDS, PROFILE_FIELDS, type Field } from './schema';

type Update = (fn: (c: Content) => Content) => void;
type Status = { kind: 'idle' | 'busy' | 'ok' | 'error'; text: string };
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}`;

export default function Dashboard({ session, onLogOut }: { session: Session; onLogOut: () => void }) {
  const [content, setContent] = useState(session.content);
  const [saved, setSaved] = useState(session.content);
  const [panel, setPanel] = useState('profile');
  const [status, setStatus] = useState<Status>({ kind: 'idle', text: '' });
  const [previewing, setPreviewing] = useState(false);
  const [showProblems, setShowProblems] = useState(false);
  const [undo, setUndo] = useState<{ text: string; restore: () => void } | null>(null);
  const [assets, setAssets] = useState<Record<string, string>>({});
  const pending = useRef<Record<string, Blob>>({});
  const sha = useRef(session.sha);
  const polling = useRef<AbortController | null>(null);
  const { theme, toggle } = useTheme('system');

  const dirty = useMemo(() => JSON.stringify(content) !== JSON.stringify(saved), [content, saved]);
  const problems = useMemo(() => findProblems(content), [content]);
  const custom = content.sections.filter(s => s.type === 'custom');
  const update: Update = useCallback(fn => setContent(fn), []);

  useEffect(() => applyAccent(content.settings.accent), [content.settings.accent]);
  useEffect(() => () => polling.current?.abort(), []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(t);
  }, [undo]);

  const addUpload = useCallback((path: string, blob: Blob) => {
    pending.current[path] = blob;
    setAssets(a => ({ ...a, [path]: URL.createObjectURL(blob) }));
  }, []);

  async function onPublish() {
    if (problems.length) { setShowProblems(true); return; }
    polling.current?.abort();
    setStatus({ kind: 'busy', text: 'Publishing' });
    const next: Content = { ...content, updatedAt: new Date().toISOString() };
    const text = JSON.stringify(next);
    const uploads = Object.fromEntries(Object.entries(pending.current).filter(([path]) => text.includes(path)));
    try {
      await publish(session.token, next, uploads, sha.current, s => { sha.current = s; });
    } catch (e) { setStatus({ kind: 'error', text: (e as Error).message }); return; }
    Object.keys(uploads).forEach(p => delete pending.current[p]);
    // Edits typed while publishing stay in `content` and still count as unsaved.
    setSaved({ ...content, updatedAt: next.updatedAt });
    setContent(c => ({ ...c, updatedAt: next.updatedAt }));
    setStatus({ kind: 'busy', text: 'Saved. Waiting for GitHub to update the site' });
    const controller = polling.current = new AbortController();
    const live = await waitUntilLive(next.updatedAt, controller.signal);
    if (!controller.signal.aborted) {
      setStatus({ kind: 'ok', text: live ? 'Your changes are live' : 'Saved. GitHub is taking longer than usual, so check the site in a few minutes' });
    }
  }

  function logOut() {
    if (!dirty || confirm('You have changes that are not published. Log out and lose them?')) onLogOut();
  }

  const nav = [
    { id: 'profile', label: 'Profile' }, { id: 'hero', label: 'Top of page' },
    ...COLLECTIONS.map(c => ({ id: c.key as string, label: c.label })),
    ...custom.map(s => ({ id: s.id, label: s.title || 'New section' })),
    { id: 'sections', label: 'Sections' }, { id: 'appearance', label: 'Appearance' },
  ];
  const collection = COLLECTIONS.find(c => c.key === panel);
  const customSection = custom.find(s => s.id === panel);
  const setPart = (part: 'profile' | 'hero') => (key: string, v: any) => update(c => ({ ...c, [part]: { ...c[part], [key]: v } }));
  const go = (id: string) => { setPanel(id); window.scrollTo(0, 0); };

  return (
    <AssetOverrides.Provider value={assets}>
      <UploadContext.Provider value={addUpload}>
        <header className="bar">
          <strong>Dashboard</strong>
          <p className={`status ${status.kind}`} role="status">
            {status.kind !== 'idle' && !(status.kind === 'ok' && dirty) ? status.text : dirty ? 'You have unpublished changes' : 'Everything is published'}
          </p>
          <div>
            <button className="icon-btn" onClick={toggle} aria-label={theme === 'dark' ? 'Switch to day mode' : 'Switch to night mode'}>{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button>
            <button className="icon-btn" onClick={logOut} aria-label="Log out"><LogOut size={19} /></button>
            <button className="btn small" onClick={() => setPreviewing(true)}>Preview</button>
            <button className="btn small primary" disabled={!dirty || (status.kind === 'busy' && status.text === 'Publishing')} onClick={onPublish}>Publish</button>
          </div>
        </header>
        <div className="layout">
          <nav aria-label="Dashboard">
            {nav.map(n => (
              <button key={n.id} aria-current={panel === n.id ? 'page' : undefined} onClick={() => go(n.id)}>
                {n.label}{showProblems && problems.some(p => p.panel === n.id) && <span className="flag">Fix</span>}
              </button>
            ))}
          </nav>
          <main>
            {showProblems && problems.length > 0 && (
              <div className="problems" role="alert">
                <h2>Fix {problems.length === 1 ? 'this' : 'these'} before publishing</h2>
                <ul>{problems.map((p, i) => <li key={i}><button className="text-btn" onClick={() => go(p.panel)}>{p.message}</button></li>)}</ul>
              </div>
            )}
            {panel === 'profile' && <Panel title="Profile"><Fields fields={PROFILE_FIELDS} value={content.profile} onChange={setPart('profile')} /></Panel>}
            {panel === 'hero' && <Panel title="Top of page"><Fields fields={HERO_FIELDS} value={content.hero} onChange={setPart('hero')} /><Workflows content={content} update={update} /></Panel>}
            {panel === 'sections' && <Sections content={content} update={update} go={go} setUndo={setUndo} />}
            {panel === 'appearance' && <Appearance content={content} update={update} />}
            {collection && (
              <Panel title={collection.label} about={collection.about}>
                <ItemList key={collection.key} items={content[collection.key]} fields={collection.fields} one={collection.one} subtitle={collection.subtitle} blank={collection.blank}
                  setUndo={setUndo} onChange={fn => update(c => ({ ...c, [collection.key]: fn(c[collection.key]) }))} />
              </Panel>
            )}
            {customSection && <CustomSection key={customSection.id} section={customSection} update={update} setUndo={setUndo} />}
          </main>
        </div>
        {undo && <div className="toast" role="status">{undo.text}<button className="text-btn" onClick={() => { undo.restore(); setUndo(null); }}>Undo</button></div>}
        {previewing && <Preview content={content} assets={assets} onClose={() => setPreviewing(false)} />}
      </UploadContext.Provider>
    </AssetOverrides.Provider>
  );
}

function Panel({ title, about, children }: { title: string; about?: string; children: React.ReactNode }) {
  return <section className="panel"><h1>{title}</h1>{about && <p className="about-panel">{about}</p>}{children}</section>;
}

const move = <T,>(list: T[], from: number, to: number) => {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};
type SetUndo = (u: { text: string; restore: () => void }) => void;

type ItemListProps = {
  items: any[]; fields: Field[]; one: string; subtitle: (i: any) => string; blank: object;
  onChange: (fn: (items: any[]) => any[]) => void; setUndo: SetUndo;
};
function ItemList({ items, fields, one, subtitle, blank, onChange, setUndo }: ItemListProps) {
  const [open, setOpen] = useState<string | null>(null);
  const patch = (id: string, change: object) => onChange(list => list.map(i => (i.id === id ? { ...i, ...change } : i)));
  function add() {
    const id = newId('item');
    onChange(list => [{ ...blank, id, visible: true }, ...list]);
    setOpen(id);
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-item="${id}"] input:not([type=checkbox]):not([hidden])`)?.focus());
  }
  function remove(item: any, index: number) {
    onChange(list => list.filter(i => i.id !== item.id));
    setUndo({ text: `Deleted ${item.title || one}`, restore: () => onChange(list => [...list.slice(0, index), item, ...list.slice(index)]) });
  }
  return (
    <>
      <button className="btn add" onClick={add}><Plus size={18} />Add {one}</button>
      {items.length === 0 && <p className="empty">Nothing here yet.</p>}
      <ul className="items">
        {items.map((item, i) => {
          const name = item.title || `New ${one}`;
          return (
            <li key={item.id} data-item={item.id} className={item.visible ? '' : 'hidden-item'}>
              <div className="item-head">
                <button className="item-title" aria-expanded={open === item.id} onClick={() => setOpen(open === item.id ? null : item.id)}>
                  <ChevronDown size={18} /><span><b>{name}</b><small>{!item.visible && 'Hidden. '}{subtitle(item)}</small></span>
                </button>
                <RowTools name={name} index={i} count={items.length} visible={item.visible}
                  onMove={to => onChange(list => move(list, i, to))} onToggle={() => patch(item.id, { visible: !item.visible })} onDelete={() => remove(item, i)} />
              </div>
              {open === item.id && <div className="item-body"><Fields fields={fields} value={item} onChange={(k, v) => patch(item.id, { [k]: v })} /></div>}
            </li>
          );
        })}
      </ul>
    </>
  );
}

type RowToolsProps = { name: string; index: number; count: number; visible: boolean; onMove: (to: number) => void; onToggle: () => void; onDelete?: () => void };
function RowTools({ name, index, count, visible, onMove, onToggle, onDelete }: RowToolsProps) {
  return (
    <div className="row-tools">
      <button className="icon-btn" disabled={index === 0} onClick={() => onMove(index - 1)} aria-label={`Move ${name} up`} title="Move up"><ArrowUp size={17} /></button>
      <button className="icon-btn" disabled={index === count - 1} onClick={() => onMove(index + 1)} aria-label={`Move ${name} down`} title="Move down"><ArrowDown size={17} /></button>
      <button className="icon-btn" onClick={onToggle} aria-label={`${visible ? 'Hide' : 'Show'} ${name}`} title={visible ? 'Hide from the site' : 'Show on the site'}>{visible ? <Eye size={17} /> : <EyeOff size={17} />}</button>
      {onDelete && <button className="icon-btn" onClick={onDelete} aria-label={`Delete ${name}`} title="Delete"><Trash2 size={17} /></button>}
    </div>
  );
}

function Workflows({ content, update }: { content: Content; update: Update }) {
  const patch = (w: number, change: (f: Content['hero']['workflows'][0]) => Content['hero']['workflows'][0]) =>
    update(c => ({ ...c, hero: { ...c.hero, workflows: c.hero.workflows.map((f, i) => (i === w ? change(f) : f)) } }));
  return (
    <>
      <h2>Animated workflows</h2>
      <p className="about-panel">The layout is fixed, so you can change any wording safely. Keep it short.</p>
      {content.hero.workflows.map((flow, w) => (
        <fieldset key={flow.id} className="workflow">
          <legend>{flow.label || `Workflow ${w + 1}`}</legend>
          <div className="field"><label className="label" htmlFor={`flow-${w}`}>What you build</label>
            <input id={`flow-${w}`} value={flow.label} maxLength={28} onChange={e => patch(w, f => ({ ...f, label: e.target.value }))} /></div>
          <div className="steps">
            {flow.nodes.map((n, i) => (
              <div key={i}>
                <input aria-label={`Step ${i + 1} title`} maxLength={18} value={n.title} onChange={e => patch(w, f => ({ ...f, nodes: f.nodes.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) }))} />
                <input aria-label={`Step ${i + 1} detail`} maxLength={24} value={n.text} onChange={e => patch(w, f => ({ ...f, nodes: f.nodes.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) }))} />
              </div>
            ))}
          </div>
        </fieldset>
      ))}
    </>
  );
}

const SECTION_FIELDS: Field[] = [
  { key: 'title', label: 'Heading', type: 'text', required: true },
  { key: 'nav', label: 'Menu name', type: 'text', hint: 'Leave empty to keep it out of the menu.' },
  { key: 'intro', label: 'Introduction', type: 'textarea' },
];

function Sections({ content, update, go, setUndo }: { content: Content; update: Update; go: (id: string) => void; setUndo: SetUndo }) {
  const [open, setOpen] = useState<string | null>(null);
  const change = (fn: (s: Section[]) => Section[]) => update(c => ({ ...c, sections: fn(c.sections) }));
  function add() {
    const id = newId('section');
    change(list => [...list, { id, type: 'custom', title: 'New section', nav: 'New section', intro: '', visible: true, layout: 'list', items: [] }]);
    go(id);
  }
  function remove(s: Section, index: number) {
    change(list => list.filter(x => x.id !== s.id));
    setUndo({ text: `Deleted ${s.title}`, restore: () => change(list => [...list.slice(0, index), s, ...list.slice(index)]) });
  }
  return (
    <Panel title="Sections" about="Change the order, hide a section, or add your own, such as Publications, Talks or Volunteering.">
      <button className="btn add" onClick={add}><Plus size={18} />Add section</button>
      <ul className="items">
        {content.sections.map((s, i) => (
          <li key={s.id} className={s.visible ? '' : 'hidden-item'}>
            <div className="item-head">
              <button className="item-title" aria-expanded={s.type === 'custom' ? undefined : open === s.id} onClick={() => (s.type === 'custom' ? go(s.id) : setOpen(open === s.id ? null : s.id))}>
                {s.type === 'custom' ? <Pencil size={16} /> : <ChevronDown size={18} />}<span><b>{s.title || 'Untitled'}</b>{!s.visible && <small>Hidden</small>}</span>
              </button>
              <RowTools name={s.title} index={i} count={content.sections.length} visible={s.visible} onMove={to => change(list => move(list, i, to))}
                onToggle={() => change(list => list.map(x => (x.id === s.id ? { ...x, visible: !x.visible } : x)))}
                onDelete={s.type === 'custom' ? () => remove(s, i) : undefined} />
            </div>
            {open === s.id && <div className="item-body"><Fields fields={SECTION_FIELDS} value={s} onChange={(k, v) => change(list => list.map(x => (x.id === s.id ? { ...x, [k]: v } : x)))} /></div>}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function CustomSection({ section, update, setUndo }: { section: Section; update: Update; setUndo: SetUndo }) {
  const patch = (fn: (s: Section) => Section) => update(c => ({ ...c, sections: c.sections.map(s => (s.id === section.id ? fn(s) : s)) }));
  const fields: Field[] = [...SECTION_FIELDS, { key: 'layout', label: 'Layout', type: 'select', options: [{ value: 'list', label: 'List' }, { value: 'cards', label: 'Cards' }] }];
  return (
    <Panel title={section.title || 'New section'} about="Change its position or delete it under Sections.">
      <Fields fields={fields} value={section} onChange={(k, v) => patch(s => ({ ...s, [k]: v }))} />
      <h2>Items</h2>
      <ItemList items={section.items ?? []} fields={CUSTOM_ITEM_FIELDS} one="item" subtitle={i => i.subtitle} blank={CUSTOM_ITEM_BLANK} setUndo={setUndo}
        onChange={fn => patch(s => ({ ...s, items: fn(s.items ?? []) }))} />
    </Panel>
  );
}

function Appearance({ content, update }: { content: Content; update: Update }) {
  const set = (key: string, v: string) => update(c => ({ ...c, settings: { ...c.settings, [key]: v } as Content['settings'] }));
  return (
    <Panel title="Appearance">
      <fieldset className="choices"><legend>Theme colour</legend>
        {Object.entries(ACCENTS).map(([id, a]) => (
          <label key={id}><input type="radio" name="accent" checked={content.settings.accent === id} onChange={() => set('accent', id)} />
            <span className="swatch" style={{ background: `linear-gradient(90deg, ${a.light} 50%, ${a.dark} 50%)` }} />{a.label}</label>
        ))}
      </fieldset>
      <fieldset className="choices"><legend>First visit opens in</legend>
        {[['system', 'The visitor’s own setting'], ['light', 'Day mode'], ['dark', 'Night mode']].map(([v, label]) => (
          <label key={v}><input type="radio" name="theme" checked={content.settings.defaultTheme === v} onChange={() => set('defaultTheme', v)} />{label}</label>
        ))}
      </fieldset>
    </Panel>
  );
}

function Preview({ content, assets, onClose }: { content: Content; assets: Record<string, string>; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null), dialog = useRef<HTMLDialogElement>(null);
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    const send = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow || e.data?.type !== 'preview-ready') return;
      frame.current.contentWindow!.postMessage({ type: 'preview-content', content, assets }, location.origin);
    };
    window.addEventListener('message', send);
    return () => window.removeEventListener('message', send);
  }, [content, assets]);
  return (
    <dialog ref={dialog} className="preview" aria-label="Preview" onClose={onClose}>
      <div className="preview-bar">
        <strong>Preview</strong><span>Not published yet</span>
        <button className="btn small" aria-pressed={phone} onClick={() => setPhone(!phone)}>{phone ? 'Desktop size' : 'Phone size'}</button>
        <button className="icon-btn" onClick={() => dialog.current?.close()} aria-label="Close preview"><X size={20} /></button>
      </div>
      <iframe ref={frame} className={phone ? 'phone' : ''} title="Portfolio preview" src={`${import.meta.env.BASE_URL}?preview`} />
    </dialog>
  );
}
