import { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, Download, Pause, Play } from 'lucide-react';
import { useAsset, type Content } from '@/shared/content';
import { ContactDetails } from './Chrome';
import WorkflowCanvas from './WorkflowCanvas';

const listed = new Intl.ListFormat('en', { type: 'conjunction' });

export default function Hero({ content }: { content: Content }) {
  const { profile, hero, sections } = content;
  const flows = hero.workflows;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const asset = useAsset();
  const active = Math.min(index, Math.max(0, flows.length - 1));
  const next = useCallback(() => setIndex(i => (i + 1) % Math.max(1, flows.length)), [flows.length]);
  const firstWork = sections.find(s => s.visible && s.type === 'projects');

  function trackPointer(e: React.PointerEvent<HTMLElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - box.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - box.top}px`);
  }

  return (
    <section className="hero" id="home" onPointerMove={trackPointer}>
      <div className="shell hero-inner">
        <div className="hero-copy">
          <div className="hero-id">
          {profile.avatar && (
            <div className="photo-frame"><img src={asset(profile.avatar)} alt={profile.name} /><i /><i /><i /><i /></div>
          )}
          <h1>
            <span className="sr-only">{profile.name} {hero.lead} {listed.format(flows.map(f => f.label))}</span>
            <span aria-hidden="true">
              <span className="hero-name">{profile.name}</span>
              <span className="hero-lead">{hero.lead}</span>
              <span className="hero-swap">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={flows[active]?.id ?? 'none'}
                    initial={{ y: '60%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-45%', opacity: 0 }}
                    transition={{ duration: .45, ease: [.2, .7, .2, 1] }}>
                    {flows[active]?.label}
                  </motion.span>
                </AnimatePresence>
              </span>
            </span>
          </h1>
          </div>
          <p className="hero-intro">{hero.intro}</p>
          {hero.areas.length > 0 && <ul className="areas" aria-label="Areas I work in">{hero.areas.map(a => <li key={a}>{a}</li>)}</ul>}
          <div className="hero-actions">
            {firstWork && <a className="btn primary" href={`#${firstWork.id}`}>See projects <ArrowDown size={18} /></a>}
            {profile.cv && <a className="btn" href={asset(profile.cv)} target="_blank" rel="noreferrer"><Download size={18} />Download CV</a>}
          </div>
          <ContactDetails profile={profile} />
        </div>
        {flows.length > 0 && (
          <div className="hero-stage">
            <WorkflowCanvas workflows={flows} active={active} playing={playing} onFinished={next} />
            <div className="stage-controls">
              <div className="stage-tabs" role="group" aria-label="Choose a workflow">
                {flows.map((f, i) => (
                  <button key={f.id} aria-pressed={i === active} onClick={() => setIndex(i)}>
                    {i === active && <motion.span className="tab-pill" layoutId="tab-pill" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                    <span>{f.label}</span>
                  </button>
                ))}
              </div>
              <button className="icon-btn" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause animation' : 'Play animation'}>
                {playing ? <Pause size={18} /> : <Play size={18} />}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
