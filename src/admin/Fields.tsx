import { createContext, useContext, useId, useRef, useState } from 'react';
import { FileText, Plus, Trash2, Upload, X } from 'lucide-react';
import { useAsset } from '@/shared/content';
import type { Field } from './schema';

export const UploadContext = createContext<(path: string, blob: Blob) => void>(() => {});

const slug = (name: string) => name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'file';

/** Shrinks photos to a sensible web size. Redrawing also strips location data from phone photos. */
async function prepareImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const make = (type: string) => new Promise<Blob | null>(r => canvas.toBlob(r, type, .86));
  const webp = await make('image/webp');
  const blob = webp?.type === 'image/webp' ? webp : await make('image/jpeg');
  if (!blob) throw new Error('unreadable');
  return blob;
}

export function Fields({ fields, value, onChange }: { fields: Field[]; value: any; onChange: (key: string, v: any) => void }) {
  return <div className="fields">{fields.map(f => <FieldInput key={f.key} field={f} value={value[f.key]} onChange={v => onChange(f.key, v)} />)}</div>;
}

function FieldInput({ field: f, value, onChange }: { field: Field; value: any; onChange: (v: any) => void }) {
  const id = useId();
  const hint = f.hint ? `${id}-hint` : undefined;
  const common = { id, 'aria-describedby': hint };
  if (f.type === 'toggle') return <label className="toggle wide"><input type="checkbox" checked={!!value} onChange={e => onChange(e.target.checked)} /><span>{f.label}</span></label>;

  const wide = f.wide || ['textarea', 'lines', 'tags'].includes(f.type);
  const group = f.type === 'lines' || f.type === 'image' || f.type === 'file';
  const Label = group ? 'span' : 'label';
  return (
    <div className={`field${wide ? ' wide' : ''}`} role={group ? 'group' : undefined} aria-labelledby={group ? `${id}-label` : undefined}>
      <Label className="label" id={`${id}-label`} {...(group ? {} : { htmlFor: id })}>{f.label}{f.required && <em> (required)</em>}</Label>
      {f.type === 'text' && <input {...common} value={value ?? ''} onChange={e => onChange(e.target.value)} />}
      {f.type === 'url' && <input {...common} type="url" inputMode="url" placeholder="https://" value={value ?? ''} onChange={e => onChange(e.target.value.trim())} />}
      {f.type === 'textarea' && <textarea {...common} rows={4} value={value ?? ''} onChange={e => onChange(e.target.value)} />}
      {f.type === 'select' && <select {...common} value={value} onChange={e => onChange(e.target.value)}>{f.options!.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>}
      {f.type === 'lines' && <Lines label={f.label} value={value ?? []} onChange={onChange} />}
      {f.type === 'tags' && <Tags {...common} value={value ?? []} max={f.max} onChange={onChange} />}
      {(f.type === 'image' || f.type === 'file') && <UploadInput label={f.label} image={f.type === 'image'} value={value ?? ''} onChange={onChange} />}
      {f.hint && <small id={hint}>{f.hint}</small>}
    </div>
  );
}

function Lines({ label, value, onChange }: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div className="lines" ref={box}>
      {value.map((line, i) => (
        <div key={i}>
          <textarea rows={2} aria-label={`${label}, ${i + 1}`} value={line} onChange={e => onChange(value.map((l, j) => (j === i ? e.target.value : l)))} />
          <button type="button" className="icon-btn" aria-label={`Remove ${label.toLowerCase()} ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 size={17} /></button>
        </div>
      ))}
      <button type="button" className="add-line" onClick={() => {
        onChange([...value, '']);
        requestAnimationFrame(() => box.current?.querySelector<HTMLTextAreaElement>('div:last-of-type > textarea')?.focus());
      }}><Plus size={16} />Add another</button>
    </div>
  );
}

function Tags({ value, onChange, max, ...common }: { id: string; value: string[]; max?: number; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState('');
  const full = max !== undefined && value.length >= max;
  function add(raw: string) {
    const next = [...value];
    raw.split(',').map(t => t.trim()).filter(Boolean).forEach(t => { if (!next.includes(t) && (max === undefined || next.length < max)) next.push(t); });
    if (next.length !== value.length) onChange(next);
    setDraft('');
  }
  return (
    <div className="tag-input">
      {value.map(t => <span key={t}>{t}<button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter(x => x !== t))}><X size={14} /></button></span>)}
      <input {...common} value={draft} disabled={full} placeholder={full ? `${max} is the most` : 'Type and press Enter'}
        onChange={e => (e.target.value.includes(',') ? add(e.target.value) : setDraft(e.target.value))}
        onBlur={() => add(draft)}
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); add(draft); }
          if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
        }} />
    </div>
  );
}

function UploadInput({ label, image, value, onChange }: { label: string; image: boolean; value: string; onChange: (v: string) => void }) {
  const upload = useContext(UploadContext), asset = useAsset();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function pick(file?: File) {
    if (!file) return;
    setError(''); setBusy(true);
    try {
      let blob: Blob = file, ext = 'pdf';
      if (image) {
        blob = await prepareImage(file);
        ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
      } else {
        if (await file.slice(0, 5).text() !== '%PDF-') throw new Error('Choose a PDF file.');
        if (file.size > 10 * 1024 * 1024) throw new Error('This PDF is larger than 10 MB. Choose a smaller one.');
      }
      const path = `uploads/${slug(file.name)}-${Date.now().toString(36)}.${ext}`;
      upload(path, blob);
      onChange(path);
    } catch (e) {
      setError(image ? 'This image could not be read. Choose a JPG, PNG or WebP file.' : (e as Error).message);
    } finally { setBusy(false); if (input.current) input.current.value = ''; }
  }
  return (
    <div className="upload" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
      {image ? (value ? <img src={asset(value)} alt={`Current ${label.toLowerCase()}`} /> : <span className="upload-empty">None</span>)
        : value ? <a href={asset(value)} target="_blank" rel="noreferrer"><FileText size={18} />Open current PDF</a> : <span className="upload-none">No file yet</span>}
      <div>
        <input ref={input} type="file" hidden accept={image ? 'image/jpeg,image/png,image/webp' : 'application/pdf'} onChange={e => pick(e.target.files?.[0])} />
        <button type="button" className="btn small" disabled={busy} aria-label={`${value ? 'Replace' : 'Upload'} ${label}`} onClick={() => input.current?.click()}><Upload size={16} />{busy ? 'Preparing' : value ? 'Replace' : 'Upload'}</button>
        {value && <button type="button" className="btn small plain" aria-label={`Remove ${label}`} onClick={() => onChange('')}>Remove</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
