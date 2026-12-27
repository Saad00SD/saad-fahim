import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, Github, Linkedin, Mail, MapPin, Menu, Moon, Phone, Sun, X } from 'lucide-react';
import { safeUrl, useAsset, type Content, type Profile, type Section } from '@/shared/content';
import type { Theme } from '@/shared/theme';

type HeaderProps = { content: Content; sections: Section[]; theme: Theme; onToggleTheme: (e: React.MouseEvent) => void };

export function Header({ content, sections, theme, onToggleTheme }: HeaderProps) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [hovered, setHovered] = useState<string | null>(null);
  const lit = hovered ?? current;
  const menuButton = useRef<HTMLButtonElement>(null);
  const asset = useAsset();
  const links = [...sections.filter(s => s.nav).map(s => ({ id: s.id, label: s.nav })), { id: 'contact', label: 'Contact' }];
  const ids = links.map(l => l.id).join();

  useEffect(() => {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) setCurrent(e.target.id);
    }), { rootMargin: '-35% 0px -60% 0px' });
    ['home', ...ids.split(',')].forEach(id => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [ids]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); menuButton.current?.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className={`header${open ? ' open' : ''}`}>
      <div className="shell header-inner">
        <a className="wordmark" href="#home">{content.profile.name}</a>
        <nav id="site-nav" aria-label="Main" onPointerLeave={() => setHovered(null)}>
          {links.map(l => (
            <a key={l.id} href={`#${l.id}`} aria-current={current === l.id ? 'true' : undefined} className={lit === l.id ? 'lit' : undefined}
              onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(l.id); }} onClick={() => setOpen(false)}>
              {lit === l.id && <motion.span className="nav-pill" layoutId="nav-pill" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />}
              <span>{l.label}</span>
            </a>
          ))}
          {content.profile.cv && <a className="nav-cv" href={asset(content.profile.cv)} target="_blank" rel="noreferrer">Download CV</a>}
        </nav>
        <div className="header-tools">
          <button className="icon-btn" onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Switch to day mode' : 'Switch to night mode'}>
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button className="icon-btn menu-btn" ref={menuButton} aria-expanded={open} aria-controls="site-nav"
            aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}

const telLink = (phone: string) => `tel:${phone.replace(/[^+\d]/g, '')}`;

/** Location, phone and email in words; profile links as icons. Sits under the main buttons. */
export function ContactDetails({ profile }: { profile: Profile }) {
  return (
    <ul className="details">
      {profile.location && <li><span><MapPin size={16} />{profile.location}</span></li>}
      {profile.phone && <li><a href={telLink(profile.phone)}><Phone size={16} />{profile.phone}</a></li>}
      {profile.email && <li><a href={`mailto:${profile.email}`}><Mail size={16} />{profile.email}</a></li>}
      <li className="details-icons"><SocialIcons profile={profile} /></li>
    </ul>
  );
}

function SocialIcons({ profile }: { profile: Profile }) {
  const linkedin = safeUrl(profile.linkedin), github = safeUrl(profile.github);
  return (
    <>
      {linkedin && <a className="round-link" href={linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn"><Linkedin size={18} /></a>}
      {github && <a className="round-link" href={github} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub"><Github size={18} /></a>}
    </>
  );
}

export function Footer({ content }: { content: Content }) {
  const { profile } = content;
  const asset = useAsset();
  return (
    <footer className="footer" id="contact">
      <div className="shell">
        <span>© {new Date().getFullYear()} {profile.name}</span>
        <div className="footer-links">
          {profile.email && <a className="round-link" href={`mailto:${profile.email}`} aria-label={`Email ${profile.email}`} title={profile.email}><Mail size={18} /></a>}
          {profile.phone && <a className="round-link" href={telLink(profile.phone)} aria-label={`Call ${profile.phone}`} title={profile.phone}><Phone size={18} /></a>}
          <SocialIcons profile={profile} />
          {profile.cv && <a className="round-link" href={asset(profile.cv)} target="_blank" rel="noreferrer" aria-label="Download CV" title="Download CV"><Download size={18} /></a>}
        </div>
      </div>
    </footer>
  );
}
