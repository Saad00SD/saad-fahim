import { useEffect, useRef, useState } from 'react';
import {
  Binary, Bell, Check, Database, FileText, GitBranch, Inbox, ListChecks, MessageSquareText, MessageCircleQuestion,
  PenLine, RefreshCw, Search, Send, Table2, UserCheck, Webhook, type LucideIcon,
} from 'lucide-react';
import type { Workflow } from '@/shared/content';

/** From, to, and optionally 'h' to force the line to leave and arrive sideways. */
type Edge = [number, number, 'h'?];
type Point = [number, number];
type Shape = { icons: LucideIcon[]; steps: Edge[][]; wide: Point[]; tall: Point[] };

const AGENT = 6;

/** Positions are percentages of the canvas. Index 6 is the AI agent; 0–5 are the steps edited in the dashboard. */
const SHAPES: Record<string, Shape> = {
  agents: {
    icons: [Inbox, Search, Table2, PenLine, UserCheck, Send],
    steps: [[[0, 6]], [[6, 1, 'h'], [6, 2, 'h'], [6, 3, 'h']], [[1, 4, 'h'], [2, 4, 'h'], [3, 4, 'h']], [[4, 5]]],
    wide: [[14, 11], [54, 14], [54, 50], [54, 86], [88, 50], [88, 86], [21, 50]],
    tall: [[50, 6], [17, 57], [50, 57], [83, 57], [50, 77], [50, 94], [50, 30]],
  },
  rag: {
    icons: [FileText, Binary, Database, MessageCircleQuestion, MessageSquareText, ListChecks],
    steps: [[[0, 1]], [[1, 2]], [[2, 6], [3, 6]], [[6, 4]], [[4, 5]]],
    wide: [[14, 12], [49, 12], [85, 12], [14, 56], [85, 56], [85, 88], [49, 56]],
    tall: [[17, 7], [50, 7], [83, 7], [17, 40], [62, 74], [62, 93], [62, 40]],
  },
  automation: {
    icons: [Webhook, ListChecks, GitBranch, UserCheck, RefreshCw, Bell],
    steps: [[[0, 1]], [[1, 6]], [[6, 2]], [[2, 3]], [[3, 4], [3, 5]]],
    wide: [[14, 14], [14, 50], [84, 14], [84, 50], [84, 86], [46, 90], [49, 45]],
    tall: [[17, 7], [58, 7], [83, 48], [83, 70], [83, 92], [40, 92], [42, 34]],
  },
};
const shapeFor = (w: Workflow, index: number) => SHAPES[w.id] ?? Object.values(SHAPES)[index % 3];

const TRAVEL = 850, WORK = 620, AGENT_WORK = 1150, HOLD = 2300;

function bezier(a: { x: number; y: number; w: number; h: number }, b: typeof a, sideways: boolean) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const gapX = Math.abs(dx) - a.w - b.w, gapY = Math.abs(dy) - a.h - b.h;
  if (gapX >= gapY || sideways) {
    const s = Math.sign(dx) || 1, x1 = a.x + s * a.w, x2 = b.x - s * b.w, c = Math.max(18, Math.abs(x2 - x1) * .5) * s;
    return [x1, a.y, x1 + c, a.y, x2 - c, b.y, x2, b.y];
  }
  const s = Math.sign(dy) || 1, y1 = a.y + s * a.h, y2 = b.y - s * b.h, c = Math.max(14, Math.abs(y2 - y1) * .5) * s;
  return [a.x, y1, a.x, y1 + c, b.x, y2 - c, b.x, y2];
}
function pointOn(b: number[], t: number) {
  const u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [k[0] * b[0] + k[1] * b[2] + k[2] * b[4] + k[3] * b[6], k[0] * b[1] + k[1] * b[3] + k[2] * b[5] + k[3] * b[7]];
}

type Props = {
  workflows: Workflow[]; active: number; playing: boolean;
  onFinished: () => void;
};

/**
 * A running workflow graph. Positions and edges are written straight to the DOM on
 * each frame, so React only renders when the workflow itself changes.
 */
export default function WorkflowCanvas({ workflows, active, playing, onFinished }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const nodes = useRef<(HTMLDivElement | null)[]>([]);
  const base = useRef<(SVGPathElement | null)[]>([]);
  const live = useRef<(SVGPathElement | null)[]>([]);
  const dots = useRef<(SVGCircleElement | null)[]>([]);
  const drag = useRef(Array.from({ length: 7 }, () => ({ x: 0, y: 0 })));
  const playingRef = useRef(playing);
  const finishedRef = useRef(onFinished);
  playingRef.current = playing;
  finishedRef.current = onFinished;
  const [reduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);

  const workflow = workflows[active];
  const shape = shapeFor(workflow, active);
  const edgeCount = shape.steps.flat().length;
  const positions = useRef<{ x: number; y: number; vx: number; vy: number }[] | null>(null);

  useEffect(() => {
    const el = root.current!;
    const edges = shape.steps.flat();
    drag.current.forEach(d => { d.x = 0; d.y = 0; });
    let width = 0, height = 0, sizes: { w: number; h: number }[] = [], targets: Point[] = shape.wide;
    const measure = () => {
      width = el.clientWidth; height = el.clientHeight;
      targets = width < 560 ? shape.tall : shape.wide;
      sizes = nodes.current.map(n => ({ w: (n?.offsetWidth ?? 0) / 2, h: (n?.offsetHeight ?? 0) / 2 }));
      if (reduced || !positions.current) {
        positions.current = targets.map(([x, y]) => ({ x: x / 100 * width, y: y / 100 * height, vx: 0, vy: 0 }));
      }
      if (reduced) draw(0);
    };

    // Run state. Each step sends a pulse down its edges, then its target nodes do their work.
    let step = 0, phase: 'travel' | 'work' | 'hold' = 'travel', clock = -500;
    const offsets = shape.steps.map((_, i) => shape.steps.slice(0, i).flat().length);
    const setState = (i: number, state: string) => { const n = nodes.current[i]; if (n && n.dataset.state !== state) n.dataset.state = state; };
    for (let i = 0; i < 7; i++) setState(i, reduced ? 'done' : 'idle');

    function advance(dt: number) {
      clock += dt;
      const current = shape.steps[step];
      if (phase === 'travel') {
        if (clock > 0) current.forEach(([from]) => setState(from, 'done'));
        if (clock >= TRAVEL) { phase = 'work'; clock = 0; current.forEach(([, to]) => setState(to, 'running')); }
      } else if (phase === 'work') {
        if (clock >= (current.some(([, to]) => to === AGENT) ? AGENT_WORK : WORK)) {
          current.forEach(([, to]) => setState(to, 'done'));
          clock = 0;
          if (step < shape.steps.length - 1) { step++; phase = 'travel'; } else phase = 'hold';
        }
      } else if (clock >= HOLD) {
        clock = -Infinity;
        finishedRef.current();
      }
    }

    function draw(now: number) {
      const p = positions.current!;
      const boxes = p.map((q, i) => ({
        x: q.x, y: q.y + (reduced ? 0 : Math.sin(now / 1500 + i * 1.7) * 2.2), w: sizes[i]?.w ?? 0, h: sizes[i]?.h ?? 0,
      }));
      boxes.forEach((b, i) => {
        const n = nodes.current[i];
        if (n) n.style.transform = `translate(${(b.x - b.w).toFixed(1)}px, ${(b.y - b.h).toFixed(1)}px)`;
      });
      edges.forEach(([from, to, sideways], i) => {
        const curve = bezier(boxes[from], boxes[to], !!sideways && targets === shape.wide);
        const d = `M${curve[0].toFixed(1)} ${curve[1].toFixed(1)}C${curve.slice(2).map(v => v.toFixed(1)).join(' ')}`;
        base.current[i]?.setAttribute('d', d);
        const s = offsets.findLastIndex(o => o <= i);
        const progress = reduced || s < step || (s === step && phase !== 'travel') ? 1
          : s === step ? Math.min(1, Math.max(0, clock / TRAVEL)) : 0;
        const eased = progress * progress * (3 - 2 * progress);
        const line = live.current[i], dot = dots.current[i];
        if (line) { line.setAttribute('d', d); line.style.strokeDashoffset = String(1 - eased); line.style.opacity = eased > 0 ? '1' : '0'; }
        if (dot) {
          const moving = eased > 0 && eased < 1;
          dot.style.opacity = moving ? '1' : '0';
          if (moving) { const [x, y] = pointOn(curve, eased); dot.setAttribute('cx', x.toFixed(1)); dot.setAttribute('cy', y.toFixed(1)); }
        }
      });
    }

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    nodes.current.forEach(n => n && ro.observe(n));
    if (reduced) return () => ro.disconnect();

    let frame = 0, last = 0, onScreen = true;
    const tick = (now: number) => {
      const dt = Math.min(48, now - (last || now)); last = now;
      const p = positions.current!, k = dt / 1000;
      p.forEach((q, i) => {
        const tx = targets[i][0] / 100 * width + drag.current[i].x, ty = targets[i][1] / 100 * height + drag.current[i].y;
        q.vx += ((tx - q.x) * 90 - q.vx * 15) * k; q.vy += ((ty - q.y) * 90 - q.vy * 15) * k;
        q.x += q.vx * k; q.y += q.vy * k;
      });
      if (playingRef.current) advance(dt);
      draw(now);
      frame = onScreen ? requestAnimationFrame(tick) : 0;
    };
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen && !frame) { last = 0; frame = requestAnimationFrame(tick); }
    });
    io.observe(el);
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); ro.disconnect(); io.disconnect(); };
  }, [shape, reduced]);

  // The agent's eyes follow the pointer.
  useEffect(() => {
    if (reduced) return;
    const look = (e: PointerEvent) => {
      const el = nodes.current[AGENT];
      if (!el) return;
      const box = el.getBoundingClientRect();
      const dx = e.clientX - box.left - box.width / 2, dy = e.clientY - box.top - box.height / 2;
      const reach = Math.min(1, Math.hypot(dx, dy) / 260), angle = Math.atan2(dy, dx);
      el.style.setProperty('--look-x', `${(Math.cos(angle) * reach * 6).toFixed(1)}px`);
      el.style.setProperty('--look-y', `${(Math.sin(angle) * reach * 4).toFixed(1)}px`);
    };
    window.addEventListener('pointermove', look, { passive: true });
    return () => window.removeEventListener('pointermove', look);
  }, [reduced]);

  function startDrag(index: number, event: React.PointerEvent<HTMLDivElement>) {
    // Touch keeps scrolling the page; dragging is for mouse and pen.
    if (reduced || event.pointerType === 'touch' || event.button !== 0) return;
    const target = event.currentTarget, offset = drag.current[index];
    const sx = event.clientX - offset.x, sy = event.clientY - offset.y;
    target.setPointerCapture(event.pointerId);
    const move = (e: PointerEvent) => { offset.x = e.clientX - sx; offset.y = e.clientY - sy; };
    const end = () => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', end);
      target.removeEventListener('pointercancel', end);
      offset.x = 0; offset.y = 0;
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', end);
    target.addEventListener('pointercancel', end);
  }

  return (
    <div className="canvas" ref={root} role="img"
      aria-label={`Workflow diagram of ${workflow.label}, with an AI agent at the centre: ${workflow.nodes.map(n => n.title).join(', ')}`}>
      <svg className="canvas-edges" aria-hidden="true">
        {Array.from({ length: edgeCount }, (_, i) => (
          <g key={i}>
            <path className="edge" ref={n => { base.current[i] = n; }} />
            <path className="edge live" pathLength={1} ref={n => { live.current[i] = n; }} />
            <circle className="pulse" r={5} ref={n => { dots.current[i] = n; }} />
          </g>
        ))}
      </svg>
      {workflow.nodes.map((node, i) => {
        const Icon = shape.icons[i];
        return (
          <div className="node" key={i} ref={n => { nodes.current[i] = n; }} onPointerDown={e => startDrag(i, e)}>
            <span className="node-icon"><Icon size={17} strokeWidth={1.9} /></span>
            <span className="node-text"><b>{node.title}</b><small>{node.text}</small></span>
            <span className="node-check"><Check size={11} strokeWidth={3.2} /></span>
          </div>
        );
      })}
      <div className="agent" ref={n => { nodes.current[AGENT] = n; }} onPointerDown={e => startDrag(AGENT, e)}>
        <span className="agent-ring" />
        <svg className="bot" viewBox="0 0 120 120" aria-hidden="true">
          <path className="bot-line" d="M60 33V22" />
          <circle className="bot-light" cx="60" cy="18" r="5" />
          <rect className="bot-part" x="17" y="49" width="10" height="22" rx="5" />
          <rect className="bot-part" x="93" y="49" width="10" height="22" rx="5" />
          <rect className="bot-head" x="26" y="33" width="68" height="54" rx="19" />
          <rect className="bot-visor" x="35" y="43" width="50" height="32" rx="13" />
          <g className="bot-eyes">
            <rect x="45" y="51" width="8" height="15" rx="4" />
            <rect x="67" y="51" width="8" height="15" rx="4" />
          </g>
          <path className="bot-head" d="M35 108c2-9 11-13 25-13s23 4 25 13" />
        </svg>
      </div>
    </div>
  );
}
