import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { motion, useScroll, useSpring } from 'framer-motion';
import { ArrowUpRight, BadgeCheck, ChevronDown, FileCheck2, Github, GraduationCap, Image as ImageIcon, Trophy, X } from 'lucide-react';
import { safeUrl, useAsset, type Certification, type Content, type CustomItem, type Project, type Role, type Section } from '@/shared/content';
import { TechIcon } from '@/shared/icons';
import PdfView from './PdfView';

type Props = { section: Section; content: Content };

export function SectionView({ section, content }: Props) {
  const Body = { experience: Experience, projects: Projects, skills: Skills, about: About, certifications: Certifications, custom: Custom }[section.type];
  if (!Body) return null;
  return (
    <section className={`section section-${section.type}`} id={section.id} aria-labelledby={`${section.id}-title`}>
      <div className="shell">
        <div className="section-head">
          <h2 id={`${section.id}-title`}>{section.title}</h2>
          {section.intro && <p>{section.intro}</p>}
        </div>
        <Body section={section} content={content} />
      </div>
    </section>
  );
}

/* Experience: the page's scroll position drives the run line. */
function Experience({ content }: Props) {
  const track = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: track, offset: ['start 62%', 'end 62%'] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 160, damping: 30, restDelta: .001 });
  return (
    <ol className="timeline" ref={track}>
      <motion.span className="timeline-fill" style={{ scaleY }} aria-hidden="true" />
      {content.experience.filter(r => r.visible).map(r => <TimelineRole key={r.id} role={r} />)}
    </ol>
  );
}

function TimelineRole({ role }: { role: Role }) {
  const current = /present|current|now/i.test(role.period);
  return (
    <motion.li className={`role${current ? ' current' : ''}`} initial="off" whileInView="on" viewport={{ once: true, margin: '0px 0px -38% 0px' }}>
      <motion.span className="role-node" aria-hidden="true"
        variants={{ off: { backgroundColor: 'var(--bg)', borderColor: 'var(--line-strong)' }, on: { backgroundColor: 'var(--accent)', borderColor: 'var(--accent)' } }} />
      <p className="period">{role.period}</p>
      <div className="role-body">
        <h3>{role.title}</h3>
        <p className="role-company"><b>{role.company}</b>{role.location && <span>{role.location}</span>}</p>
        {role.points.length > 0 && <ul>{role.points.map((p, i) => <li key={i}>{p}</li>)}</ul>}
      </div>
    </motion.li>
  );
}

const FIRST_PROJECTS = 3;

function Projects({ content }: Props) {
  const projects = content.projects.filter(p => p.visible);
  const categories = [...new Set(projects.map(p => p.category).filter(Boolean))];
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const chosen = categories.includes(filter) ? filter : '';
  const matching = projects.filter(p => !chosen || p.category === chosen);
  const shown = expanded ? matching : matching.slice(0, FIRST_PROJECTS);
  const extra = matching.length - FIRST_PROJECTS;

  // A skill can link to a project that is tucked away, so reveal everything before scrolling to it.
  useEffect(() => {
    const reveal = (id: string) => {
      flushSync(() => { setFilter(''); setExpanded(true); });
      document.getElementById(id)?.scrollIntoView();
    };
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.('a[href^="#project-"]');
      if (link) reveal(link.getAttribute('href')!.slice(1));
    };
    document.addEventListener('click', onClick);
    if (location.hash.startsWith('#project-')) queueMicrotask(() => reveal(decodeURIComponent(location.hash.slice(1))));
    return () => document.removeEventListener('click', onClick);
  }, []);

  function toggle() {
    setExpanded(!expanded);
    if (expanded) top.current?.scrollIntoView({ block: 'start' });
  }
  return (
    <div className="projects-wrap" ref={top}>
      {categories.length > 1 && (
        <div className="filters" role="group" aria-label="Filter projects">
          {['', ...categories].map(c => (
            <button key={c} aria-pressed={chosen === c} onClick={() => setFilter(c)}>{c || 'All'}</button>
          ))}
        </div>
      )}
      <div className="projects" id="project-list">
          {shown.map(p => (
            <motion.article key={p.id} id={`project-${p.id}`} layout="position" className="project"
              initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: .3, ease: [.2, .7, .2, 1] }}
              viewport={{ once: true, amount: .5 }} onViewportEnter={e => e?.target.classList.add('seen')}>
              <ProjectCard project={p} />
            </motion.article>
          ))}
      </div>
      {extra > 0 && (
        <button className="btn more" aria-expanded={expanded} aria-controls="project-list" onClick={toggle}>
          {expanded ? 'Hide' : `See more (${extra})`}<ChevronDown size={18} />
        </button>
      )}
    </div>
  );
}

function ProjectCard({ project: p }: { project: Project }) {
  const asset = useAsset();
  const live = safeUrl(p.liveUrl), repo = safeUrl(p.repoUrl);
  const flow = (p.flow.length ? p.flow : p.tags.slice(0, 3)).slice(0, 4);
  return (
    <>
      {p.image ? <img className="project-image" src={asset(p.image)} alt="" loading="lazy" /> : (
        <div className="flow" aria-hidden="true">
          {flow.map((step, i) => (
            <span className="flow-part" key={i} style={{ '--i': i } as React.CSSProperties}>
              {i > 0 && <i className="flow-line" />}
              <span className="flow-step">{step}</span>
            </span>
          ))}
        </div>
      )}
      <div className="project-body">
        <h3>{p.title}</h3>
        <p>{p.description}</p>
        <ul className="tags">{p.tags.map(t => <li key={t}><TechIcon name={t} size={13} />{t}</li>)}</ul>
        {(live || repo) && (
          <div className="project-links">
            {live && <a href={live} target="_blank" rel="noreferrer">Live demo<span className="sr-only"> of {p.title}</span><ArrowUpRight size={16} /></a>}
            {repo && <a href={repo} target="_blank" rel="noreferrer"><Github size={16} />Code<span className="sr-only"> for {p.title}</span></a>}
          </div>
        )}
      </div>
    </>
  );
}

const ALIASES: Record<string, string[]> = {
  llms: ['LLM', 'LLMs'], 'ai agents': ['AI agent', 'AI agents', 'agentic AI'], 'multi-agent systems': ['multi-agent'],
  gcp: ['GCP', 'Google Cloud', 'Vertex AI'], 'microsoft azure': ['Azure'], aws: ['AWS'], 'orkes conductor': ['Orkes'],
  'multi-agent orchestration': ['multi-agent'], 'semantic search': ['semantic retrieval', 'semantic search'],
  'mcp integration': ['MCP'], pyspark: ['Apache Spark', 'PySpark'], 'etl pipelines': ['ETL'], 'data analytics': ['analytics', 'data analysis'], 'api integration': ['external APIs'], 'workflow optimization': ['workflow orchestration'],
};

/** Finds the roles and projects whose own text mentions a skill, so the links stay right as content changes. */
function findUses(skill: string, content: Content) {
  const terms = ALIASES[skill.toLowerCase()] ?? [skill];
  const pattern = new RegExp(`(?<![\\w])(${terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\w+#])`, 'i');
  const shown = (type: string) => content.sections.find(s => s.type === type && s.visible)?.id;
  const roleSection = shown('experience'), projectSection = shown('projects');
  return [
    ...(roleSection ? content.experience.filter(r => r.visible && pattern.test(r.points.join('\n'))).map(r => ({ label: `${r.title}, ${r.company}`, href: `#${roleSection}` })) : []),
    ...(projectSection ? content.projects.filter(p => p.visible && pattern.test([p.title, p.description, p.category, ...p.tags].join('\n'))).map(p => ({ label: p.title, href: `#project-${p.id}` })) : []),
  ];
}

function Skills({ content }: Props) {
  const [selected, setSelected] = useState('');
  const groups = useMemo(() => content.skills.filter(g => g.visible).map(g => ({
    ...g, items: g.items.map(name => ({ name, uses: findUses(name, content) })),
  })), [content]);
  const open = groups.flatMap(g => g.items).find(s => s.name === selected);
  return (
    <div className="skills">
      {groups.map(g => (
        <div className="skill-group" key={g.id}>
          <h3>{g.title}</h3>
          <ul className="chips">
            {g.items.map(s => (
              <li key={s.name}>
                {s.uses.length ? (
                  <button className="chip" aria-pressed={selected === s.name} onClick={() => setSelected(selected === s.name ? '' : s.name)}>
                    <TechIcon name={s.name} size={13} />{s.name}
                  </button>
                ) : <span className="chip"><TechIcon name={s.name} size={13} />{s.name}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className={`uses${open ? ' open' : ''}`} role="status">
        {open && (
          <motion.div key={open.name} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .22 }}>
            <h3>Where I used {open.name}</h3>
            <ul>{open.uses.map((u, i) => <li key={i}><a href={u.href}>{u.label}</a></li>)}</ul>
            <button className="icon-btn" aria-label="Close" onClick={() => setSelected('')}><X size={16} /></button>
          </motion.div>
        )}
      </div>
    </div>
  );
}

function PhotoButton({ src, title }: { src: string; title: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button className="link-btn" onClick={() => dialog.current?.showModal()}><ImageIcon size={16} />See photo<span className="sr-only"> of {title}</span></button>
      <dialog ref={dialog} className="photo" aria-label={title} onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <figure><img src={src} alt={title} loading="lazy" /><figcaption>{title}</figcaption></figure>
        <button className="icon-btn" onClick={() => dialog.current?.close()} aria-label="Close photo"><X size={20} /></button>
      </dialog>
    </>
  );
}

function About({ content }: Props) {
  const asset = useAsset();
  const { profile } = content;
  const education = content.education.filter(e => e.visible), awards = content.awards.filter(a => a.visible);
  return (
    <>
      <div className={`about${profile.portrait ? '' : ' no-photo'}`}>
        {profile.portrait && <img className="portrait" src={asset(profile.portrait)} alt={profile.name} loading="lazy" />}
        <div>
            <div className="summary">{profile.summary.map((p, i) => <p key={i}>{p}</p>)}</div>
          {education.length > 0 && (
            <div className="about-block">
              <h3><GraduationCap size={19} />Education</h3>
              <ul className="facts">{education.map(e => (
                <li key={e.id}><b>{e.title}</b><span>{e.school}</span><span className="period">{[e.period, e.note].filter(Boolean).join(', ')}</span></li>
              ))}</ul>
            </div>
          )}
        </div>
      </div>
      {awards.length > 0 && (
        <div className="about-block">
          <h3><Trophy size={19} />Awards</h3>
          <ul className="facts two">{awards.map(a => (
            <li key={a.id}><b>{a.title}</b><span>{a.text}</span><span className="period">{a.period}</span>{a.image && <PhotoButton src={asset(a.image)} title={a.title} />}</li>
          ))}</ul>
        </div>
      )}
    </>
  );
}

function Certifications({ content }: Props) {
  const asset = useAsset();
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState<Certification | null>(null);
  useEffect(() => { if (active) dialog.current?.showModal(); }, [active]);
  const close = () => dialog.current?.close();
  return (
    <>
      <ul className="certs">
        {content.certifications.filter(c => c.visible).map(c => {
          const verify = safeUrl(c.url);
          return (
            <li key={c.id}>
              {c.file ? <FileCheck2 size={20} /> : <BadgeCheck size={20} />}
              <div>
                <h3>{c.file ? <button aria-haspopup="dialog" onClick={() => setActive(c)}>{c.title}</button> : c.title}</h3>
                <p>{[c.issuer, c.year].filter(Boolean).join(', ')}</p>
                {c.credential && <p className="credential">Credential ID {c.credential}</p>}
                {verify && <a className="link-btn" href={verify} target="_blank" rel="noreferrer">Verify<span className="sr-only"> {c.title}</span><ArrowUpRight size={15} /></a>}
              </div>
            </li>
          );
        })}
      </ul>
      <dialog ref={dialog} className="pdf" aria-label={active?.title} onClose={() => setActive(null)} onClick={e => { if (e.target === e.currentTarget) close(); }}>
        {active && (
          <div>
            <header>
              <div><h3>{active.title}</h3><p>{active.issuer}</p></div>
              <a className="btn" href={asset(active.file)} target="_blank" rel="noreferrer">Open PDF<ArrowUpRight size={16} /></a>
              <button className="icon-btn" onClick={close} aria-label="Close certificate"><X size={20} /></button>
            </header>
            <PdfView src={asset(active.file)} title={active.title} />
          </div>
        )}
      </dialog>
    </>
  );
}

function Custom({ section }: Props) {
  const asset = useAsset();
  const items = (section.items ?? []).filter(i => i.visible);
  return (
    <ul className={`custom ${section.layout}`}>
      {items.map((i: CustomItem) => (
        <li key={i.id}>
          {i.image && <img src={asset(i.image)} alt="" loading="lazy" />}
          {i.period && <p className="period">{i.period}</p>}
          <div>
            <h3>{i.title}</h3>
            {i.subtitle && <p className="custom-sub">{i.subtitle}</p>}
            {i.text && <p>{i.text}</p>}
            {safeUrl(i.url) && <a className="link-btn" href={safeUrl(i.url)} target="_blank" rel="noreferrer">Open link<span className="sr-only">: {i.title}</span><ArrowUpRight size={16} /></a>}
          </div>
        </li>
      ))}
    </ul>
  );
}
