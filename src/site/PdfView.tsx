import { useEffect, useRef, useState } from 'react';

/**
 * Draws a PDF into the page, because phones and some browsers cannot show one inside a frame.
 * The PDF library is large, so it only loads when a certificate is opened.
 */
export default function PdfView({ src, title }: { src: string; title: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let stopped = false;
    let destroy = () => {};
    setState('loading');
    (async () => {
      const [pdfjs, worker] = await Promise.all([
        import('pdfjs-dist/legacy/build/pdf.mjs'),
        import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
      ]);
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      if (stopped) return;
      const task = pdfjs.getDocument({ url: src });
      destroy = () => { task.destroy(); };
      const pdf = await task.promise;
      const pages: HTMLCanvasElement[] = [];
      for (let n = 1; n <= Math.min(pdf.numPages, 10) && !stopped; n++) {
        const page = await pdf.getPage(n);
        const natural = page.getViewport({ scale: 1 });
        const width = Math.min(box.current!.clientWidth, 900) * Math.min(devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: width / natural.width });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise;
        pages.push(canvas);
      }
      if (stopped) return;
      box.current!.replaceChildren(...pages);
      setState('ready');
    })().catch(() => { if (!stopped) setState('failed'); });
    return () => { stopped = true; destroy(); };
  }, [src]);

  return (
    <div className="pdf-body">
      {state !== 'ready' && <p role="status">{state === 'loading' ? 'Loading certificate' : 'This PDF could not be shown here. Use “Open PDF” instead.'}</p>}
      <div ref={box} role="img" aria-label={`${title} certificate`} />
    </div>
  );
}
