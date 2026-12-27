import { createContext, useContext } from 'react';

export type Item = { id: string; visible: boolean };
export type WorkflowNode = { title: string; text: string };
export type Workflow = { id: string; label: string; nodes: WorkflowNode[] };
export type Role = Item & { title: string; company: string; location: string; period: string; points: string[] };
export type Project = Item & {
  category: string; title: string; description: string;
  flow: string[]; tags: string[]; liveUrl: string; repoUrl: string; image: string;
};
export type SkillGroup = Item & { title: string; items: string[] };
export type Education = Item & { title: string; school: string; period: string; note: string };
export type Award = Item & { title: string; period: string; text: string; image: string };
export type Certification = Item & { title: string; issuer: string; year: string; credential: string; file: string; url: string };
export type CustomItem = Item & { title: string; subtitle: string; period: string; text: string; image: string; url: string };
export type SectionType = 'experience' | 'projects' | 'skills' | 'about' | 'certifications' | 'custom';
export type Section = Item & {
  type: SectionType; title: string; nav: string; intro: string;
  layout?: 'list' | 'cards'; items?: CustomItem[];
};
export type Profile = {
  name: string; role: string; tagline: string; location: string; email: string; phone: string;
  linkedin: string; github: string; cv: string; avatar: string; portrait: string; summary: string[];
};
export type Content = {
  version: number; updatedAt: string;
  profile: Profile;
  hero: { lead: string; intro: string; areas: string[]; workflows: Workflow[] };
  sections: Section[];
  experience: Role[]; projects: Project[]; skills: SkillGroup[];
  education: Education[]; awards: Award[]; certifications: Certification[];
  settings: { accent: string; defaultTheme: 'system' | 'light' | 'dark' };
};

export const ACCENTS: Record<string, { label: string; light: string; dark: string }> = {
  ember: { label: 'Ember', light: '#c2380a', dark: '#ff7040' },
  lagoon: { label: 'Lagoon', light: '#0c6a82', dark: '#45c3de' },
  cobalt: { label: 'Cobalt', light: '#2a52dc', dark: '#8ba6ff' },
  fern: { label: 'Fern', light: '#1a703e', dark: '#5bd08b' },
};

const text = (v: unknown) => (typeof v === 'string' ? v : '');
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : []);
const objects = (v: unknown): Record<string, any>[] => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);

function items<T extends Item>(value: unknown, textKeys: string[], extra: (raw: Record<string, any>) => object = () => ({})): T[] {
  return objects(value).map((raw, i) => ({
    ...Object.fromEntries(textKeys.map(k => [k, text(raw[k])])),
    ...extra(raw),
    id: text(raw.id) || `item-${i}`,
    visible: raw.visible !== false,
  })) as unknown as T[];
}

const CUSTOM_KEYS = ['title', 'subtitle', 'period', 'text', 'image', 'url'];

/** Fill in anything missing, so an incomplete content file can never break the page. */
export function normalizeContent(raw: any): Content {
  const c = raw && typeof raw === 'object' ? raw : {};
  const p = c.profile ?? {};
  const profile = Object.fromEntries(
    ['name', 'role', 'tagline', 'location', 'email', 'phone', 'linkedin', 'github', 'cv', 'avatar', 'portrait'].map(k => [k, text(p[k])]),
  );
  return {
    version: 1,
    updatedAt: text(c.updatedAt),
    profile: { ...profile, summary: strings(p.summary) } as Profile,
    hero: {
      lead: text(c.hero?.lead),
      intro: text(c.hero?.intro),
      areas: strings(c.hero?.areas),
      workflows: objects(c.hero?.workflows).map(w => ({
        id: text(w.id),
        label: text(w.label),
        nodes: Array.from({ length: 6 }, (_, i) => ({ title: text(w.nodes?.[i]?.title), text: text(w.nodes?.[i]?.text) })),
      })),
    },
    sections: items<Section>(c.sections, ['type', 'title', 'nav', 'intro'], s =>
      s.type === 'custom' ? { layout: s.layout === 'cards' ? 'cards' : 'list', items: items<CustomItem>(s.items, CUSTOM_KEYS) } : {}),
    experience: items<Role>(c.experience, ['title', 'company', 'location', 'period'], r => ({ points: strings(r.points) })),
    projects: items<Project>(c.projects, ['category', 'title', 'description', 'liveUrl', 'repoUrl', 'image'], r => ({
      flow: strings(r.flow), tags: strings(r.tags),
    })),
    skills: items<SkillGroup>(c.skills, ['title'], r => ({ items: strings(r.items) })),
    education: items<Education>(c.education, ['title', 'school', 'period', 'note']),
    awards: items<Award>(c.awards, ['title', 'period', 'text', 'image']),
    certifications: items<Certification>(c.certifications, ['title', 'issuer', 'year', 'credential', 'file', 'url']),
    settings: {
      accent: ACCENTS[c.settings?.accent] ? c.settings.accent : 'ember',
      defaultTheme: ['light', 'dark'].includes(c.settings?.defaultTheme) ? c.settings.defaultTheme : 'system',
    },
  };
}

/** Only allow link types that are safe to click. */
export function safeUrl(url: string): string {
  return /^(https?:\/\/|mailto:|tel:)/i.test(url.trim()) ? url.trim() : '';
}

/** Files uploaded in the dashboard but not live yet, keyed by path. */
export const AssetOverrides = createContext<Record<string, string>>({});

export function useAsset() {
  const overrides = useContext(AssetOverrides);
  return (path: string) => {
    if (!path) return '';
    if (overrides[path]) return overrides[path];
    if (/^https?:\/\//i.test(path)) return path;
    return import.meta.env.BASE_URL + path.replace(/^\/+/, '');
  };
}

export function applyAccent(name: string) {
  const accent = ACCENTS[name] ?? ACCENTS.ember;
  document.documentElement.style.setProperty('--accent-light', accent.light);
  document.documentElement.style.setProperty('--accent-dark', accent.dark);
}
