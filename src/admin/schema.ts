import type { Content } from '@/shared/content';

export type Field = {
  key: string; label: string; hint?: string; required?: boolean; wide?: boolean;
  type: 'text' | 'textarea' | 'url' | 'lines' | 'tags' | 'image' | 'file' | 'toggle' | 'select';
  options?: { value: string; label: string }[]; max?: number;
};
export type Collection = {
  key: 'experience' | 'projects' | 'skills' | 'education' | 'awards' | 'certifications';
  label: string; one: string; about: string; fields: Field[];
  subtitle: (item: any) => string; blank: object;
};

const title = (label = 'Title'): Field => ({ key: 'title', label, type: 'text', required: true });

export const PROFILE_FIELDS: Field[] = [
  { key: 'avatar', label: 'Profile picture', type: 'image', hint: 'Shown in the frame next to your name. An upright headshot works best.' },
  { key: 'portrait', label: 'About photo', type: 'image', hint: 'Shown next to your summary.' },
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'role', label: 'Job title', type: 'text', required: true, hint: 'Shown in the browser tab.' },
  { key: 'email', label: 'Email', type: 'text', required: true },
  { key: 'phone', label: 'Phone', type: 'text' },
  { key: 'location', label: 'Location', type: 'text' },
  { key: 'linkedin', label: 'LinkedIn link', type: 'url' },
  { key: 'github', label: 'GitHub link', type: 'url' },
  { key: 'cv', label: 'CV', type: 'file', hint: 'A PDF. Anyone can download it, so leave out other people’s contact details.' },
  { key: 'summary', label: 'About me', type: 'lines', hint: 'One box per paragraph.' },
];
export const HERO_FIELDS: Field[] = [
  { key: 'lead', label: 'Word after your name', type: 'text', hint: 'Joins your name to the changing words, as in “Saad Fahim builds AI automations”.' },
  { key: 'intro', label: 'Introduction', type: 'textarea' },
  { key: 'areas', label: 'Areas you work in', type: 'tags', max: 5, hint: 'Shown under the introduction. The first one is highlighted as your main focus.' },
];
export const CUSTOM_ITEM_FIELDS: Field[] = [
  title(),
  { key: 'subtitle', label: 'Subtitle', type: 'text' },
  { key: 'period', label: 'Date', type: 'text' },
  { key: 'url', label: 'Link', type: 'url' },
  { key: 'text', label: 'Text', type: 'textarea' },
  { key: 'image', label: 'Image', type: 'image' },
];
export const CUSTOM_ITEM_BLANK = { title: '', subtitle: '', period: '', text: '', image: '', url: '' };

export const COLLECTIONS: Collection[] = [
  {
    key: 'experience', label: 'Experience', one: 'role', about: 'Roles appear on the page in this order.',
    subtitle: i => [i.company, i.period].filter(Boolean).join(', '),
    blank: { title: '', company: '', location: '', period: '', points: [] },
    fields: [
      title('Job title'),
      { key: 'company', label: 'Company', type: 'text', required: true },
      { key: 'period', label: 'Dates', type: 'text', required: true, hint: 'For example “Jan 2024 – Oct 2026”. Use “Present” for your current job.' },
      { key: 'location', label: 'Location', type: 'text' },
      { key: 'points', label: 'What you did', type: 'lines', hint: 'One box per bullet point.' },
    ],
  },
  {
    key: 'projects', label: 'Projects', one: 'project', about: 'The first three show on the page. Visitors see the rest with “See more”.',
    subtitle: i => i.category,
    blank: { title: '', category: '', description: '', flow: [], tags: [], liveUrl: '', repoUrl: '', image: '' },
    fields: [
      title(),
      { key: 'category', label: 'Category', type: 'text', required: true, hint: 'Used for the filter buttons. Reuse a category to group projects.' },
      { key: 'description', label: 'Description', type: 'textarea', required: true },
      { key: 'flow', label: 'Diagram steps', type: 'tags', max: 4, hint: 'Drawn at the top of the card. Two to four short steps, such as “Question”, “Search”, “Answer”.' },
      { key: 'tags', label: 'Technologies', type: 'tags', hint: 'Known tools get their logo automatically.' },
      { key: 'liveUrl', label: 'Live demo link', type: 'url' },
      { key: 'repoUrl', label: 'Code link', type: 'url' },
      { key: 'image', label: 'Image', type: 'image', hint: 'Optional. Replaces the diagram.' },
    ],
  },
  {
    key: 'skills', label: 'Skills', one: 'skill group', about: 'Skills mentioned in your roles or projects link to them automatically.',
    subtitle: i => `${i.items.length} skills`, blank: { title: '', items: [] },
    fields: [{ ...title('Group name'), wide: true }, { key: 'items', label: 'Skills', type: 'tags' }],
  },
  {
    key: 'education', label: 'Education', one: 'education entry', about: 'Shown in the About section.',
    subtitle: i => i.school, blank: { title: '', school: '', period: '', note: '' },
    fields: [title('Degree'), { key: 'school', label: 'School', type: 'text', required: true }, { key: 'period', label: 'Dates', type: 'text' }, { key: 'note', label: 'Grade or note', type: 'text' }],
  },
  {
    key: 'awards', label: 'Awards', one: 'award', about: 'Shown in the About section.',
    subtitle: i => i.period, blank: { title: '', period: '', text: '', image: '' },
    fields: [title(), { key: 'period', label: 'Date', type: 'text' }, { key: 'text', label: 'Description', type: 'textarea' }, { key: 'image', label: 'Photo', type: 'image' }],
  },
  {
    key: 'certifications', label: 'Certifications', one: 'certificate', about: 'Selecting a certificate’s title opens its PDF. Replace the sample PDFs with your own.',
    subtitle: i => [i.issuer, i.year].filter(Boolean).join(', '),
    blank: { title: '', issuer: '', year: '', credential: '', file: '', url: '' },
    fields: [
      title('Certificate name'), { key: 'issuer', label: 'Issued by', type: 'text', required: true },
      { key: 'year', label: 'Year', type: 'text' }, { key: 'credential', label: 'Credential ID', type: 'text' },
      { key: 'url', label: 'Verification link', type: 'url' }, { key: 'file', label: 'Certificate PDF', type: 'file' },
    ],
  },
];

export type Problem = { panel: string; message: string };

/** Everything that must be right before the site can be published. */
export function findProblems(content: Content): Problem[] {
  const out: Problem[] = [];
  const check = (panel: string, name: string, fields: Field[], item: any) => fields.forEach(f => {
    const v = item[f.key];
    if (f.required && !String(v ?? '').trim()) out.push({ panel, message: `${name}: add “${f.label}”` });
    if (f.type === 'url' && v && !/^https?:\/\/\S+\.\S+/i.test(v)) out.push({ panel, message: `${name}: “${f.label}” must start with https://` });
  });
  check('profile', 'Profile', PROFILE_FIELDS, content.profile);
  COLLECTIONS.forEach(c => content[c.key].forEach((item: any, i) => check(c.key, item.title || `${c.label} ${i + 1}`, c.fields, item)));
  content.sections.forEach(s => {
    if (!s.title.trim()) out.push({ panel: s.type === 'custom' ? s.id : 'sections', message: 'A section needs a title' });
    s.items?.forEach((item, i) => check(s.id, item.title || `${s.title} item ${i + 1}`, CUSTOM_ITEM_FIELDS, item));
  });
  return out;
}
