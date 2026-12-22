'use client';
import * as React from 'react';
import { CheckCircle, Flask, Microphone, NotePencil, Sparkle, Stethoscope, UsersThree, Warning, Wind, type Icon } from '@phosphor-icons/react';
import MarkLoader from '@/components/brand/MarkLoader';
import PatientAvatar from '@/components/ui/PatientAvatar';
import { OrderSign, orderTitle } from '@/components/visit/parts';
import type { DemoCase } from '@/data/demo/case';
import { prefersReducedMotion } from '@/services/demo/demoTiming';
import { cn } from '@/lib/utils';
import styles from './DemoReel.module.css';

// What the product gives a clinician, as one moving picture. It is all made of
// her voice: the bars of the recording are the sentence, then the lines of the
// note, then the columns of her chart. No text explains it; the row of icons
// under it says which part is on, and pressing one holds it there.

const SCENES: { id: string; label: string; icon: Icon; ms: number }[] = [
  { id: 'transcript', label: 'Transcript', icon: Microphone, ms: 4000 },
  { id: 'alerts', label: 'Alerts', icon: Warning, ms: 3000 },
  { id: 'note', label: 'Note', icon: NotePencil, ms: 2800 },
  { id: 'plan', label: 'Diagnosis', icon: Stethoscope, ms: 3800 },
  { id: 'ask', label: 'Ask', icon: Sparkle, ms: 4000 },
  { id: 'patients', label: 'Patients', icon: UsersThree, ms: 3400 },
];
const NOTE = 2, PLAN = 3, ASK = 4;

const WORDS: { text: string; hot?: boolean }[] = [
  { text: '“I' }, { text: 'had' }, { text: 'a' }, { text: 'nosebleed', hot: true }, { text: 'yesterday,' }, { text: 'and' }, { text: 'I’m' }, { text: 'on' }, { text: 'warfarin.”', hot: true },
];

const BARS = 40;
/** The room the icons take at the foot of the stage. */
const FOOT = 58;
const NOTE_ROWS = 11;

interface Bar { x: number; y: number; w: number; h: number; turn?: number; color?: string; opacity: number }
interface Box { x: number; y: number; w: number; h: number }

/** Where the note's sheet stands: in the middle, and beside the plan once that arrives, if there is room. */
function sheetBox(W: number, H: number, scene: number): Box {
  const w = Math.min(250, W * 0.66), h = H - FOOT - 40;
  return { w, h, y: 24, x: scene === PLAN && W >= 560 ? W / 2 - w - 6 : (W - w) / 2 };
}

/** The chart under the question. */
function chartBox(W: number, H: number): Box {
  const w = Math.min(340, W - 56);
  return { w, h: H - FOOT - 130, x: (W - w) / 2, y: 98 };
}

const at = (seed: number) => { const v = Math.sin(seed * 127.1) * 43758.5; return v - Math.floor(v); };

/** Every bar's place in a scene. The same forty bars all the way through. */
function barsOf(scene: number, W: number, H: number, inr: number[]): Bar[] {
  if (scene === NOTE || scene === PLAN) {
    // Each bar lies down and is a word of the note
    const s = sheetBox(W, H, scene), left = s.x + 22, room = s.w - 44, step = (s.h - 74) / NOTE_ROWS;
    const per = BARS / NOTE_ROWS;
    return Array.from({ length: BARS }, (_, i) => {
      const row = Math.min(NOTE_ROWS - 1, Math.floor(i / per)), first = Math.ceil(row * per), mates = Array.from({ length: BARS }, (_, k) => k).filter((k) => Math.min(NOTE_ROWS - 1, Math.floor(k / per)) === row);
      const size = (k: number) => 0.6 + at(k + 3);
      const short = row % 4 === 2 || row === NOTE_ROWS - 1 ? 0.62 : 1;
      const total = mates.reduce((t, k) => t + size(k), 0), gaps = (mates.length - 1) * 6, unit = (room * short - gaps) / total;
      const before = mates.filter((k) => k < i).reduce((t, k) => t + size(k) * unit + 6, 0), len = size(i) * unit;
      return { x: left + before + len / 2, y: s.y + 64 + row * step, w: 5, h: len, turn: 90, color: i === first && row % 4 === 0 ? 'hsl(161 40% 45%)' : 'hsl(158 18% 80%)', opacity: 1 };
    });
  }
  if (scene === ASK) {
    // Eight bars stand together as one column: one blood test
    const c = chartBox(W, H), max = 4.6, gap = c.w / inr.length;
    return Array.from({ length: BARS }, (_, i) => {
      const col = Math.floor(i / 8), k = i % 8, h = Math.max(6, (inr[col] / max) * c.h);
      return { x: c.x + gap * (col + 0.5) + (k - 3.5) * 4.4, y: c.y + c.h - h / 2, w: 5.2, h, color: col === inr.length - 1 ? '#F28B78' : 'hsl(154 44% 62%)', opacity: 1 };
    });
  }
  // The voice. Behind the patients it is only a murmur.
  const gap = Math.min(14, (W - 44) / BARS), quiet = scene === 5;
  return Array.from({ length: BARS }, (_, i) => {
    const d = Math.abs(i - (BARS - 1) / 2) / ((BARS - 1) / 2);
    const h = Math.max(9, 14 + (1 - d) * 148 * (0.55 + 0.45 * Math.sin(i * 1.7)));
    return { x: W / 2 + (i - (BARS - 1) / 2) * gap, y: (H - FOOT) * (quiet ? 0.5 : 0.67), w: 5, h, opacity: quiet ? 0.12 : 0.3 + (1 - d) * 0.65 };
  });
}

export default function DemoReel({ demoCase }: { demoCase: DemoCase }) {
  const root = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState<{ W: number; H: number } | null>(null);
  const [scene, setScene] = React.useState(0);
  const [held, setHeld] = React.useState(false);
  const [started, setStarted] = React.useState(false);

  React.useLayoutEffect(() => {
    const el = root.current!;
    const measure = () => setSize({ W: el.offsetWidth, H: el.offsetHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  React.useEffect(() => {
    // Asked for less motion: the fullest scene, still
    if (prefersReducedMotion()) { setScene(PLAN); setHeld(true); setStarted(true); return; }
    const t = window.setTimeout(() => setStarted(true), 350);
    return () => window.clearTimeout(t);
  }, []);

  React.useEffect(() => {
    if (held) return;
    const t = window.setTimeout(() => setScene((s) => (s + 1) % SCENES.length), SCENES[scene].ms);
    return () => window.clearTimeout(t);
  }, [scene, held]);

  const inr = React.useMemo(() => [...demoCase.labs[0].points, demoCase.labs[0].today].map((p) => p.value), [demoCase]);
  const { W, H } = size ?? { W: 672, H: 380 };
  const bars = React.useMemo(() => barsOf(scene, W, H, inr), [scene, W, H, inr]);
  const sheet = sheetBox(W, H, scene), chart = chartBox(W, H);
  const wide = W >= 560;
  const alert = demoCase.alerts[1], primary = demoCase.diagnoses[0];
  const orders = demoCase.orders.slice(0, 3);
  const day = [
    { patient: demoCase.patient, icon: <CheckCircle size={24} weight="fill" className="text-iris" /> },
    { patient: { name: 'Walter Hughes', firstName: 'Walter', lastName: 'Hughes' }, icon: <Flask size={22} className="text-critical" /> },
    { patient: { name: 'Aisha Bello', firstName: 'Aisha', lastName: 'Bello' }, icon: <Wind size={22} className="text-flag" /> },
  ];

  return (
    <div ref={root} className={styles.stage} data-scene={started ? SCENES[scene].id : 'before'} style={{ visibility: size ? undefined : 'hidden' }}>
      <div aria-hidden>
        {/* The note's sheet, under the bars that become its words */}
        <div className={styles.sheet} style={{ translate: `${sheet.x}px ${sheet.y}px`, width: sheet.w, height: sheet.h }}><span>Note</span></div>
        <div className={styles.band} style={{ left: chart.x - 8, width: chart.w + 16, top: chart.y + chart.h * (1 - 3 / 4.6), height: chart.h / 4.6 }} />

        <div className={styles.bars}>
          {bars.map((b, i) => (
            <span key={i} style={{ width: b.w, height: b.h, transform: `translate(${b.x - b.w / 2}px, ${b.y - b.h / 2}px) rotate(${b.turn ?? 0}deg)`, opacity: b.opacity, transitionDelay: `${(i % 20) * 11}ms` }}>
              <i style={{ background: b.color, animationDelay: `${(i % 9) * -0.17}s` }} />
            </span>
          ))}
        </div>

        <p className={styles.words}>
          {WORDS.map((w, i) => <span key={i} data-hot={w.hot} style={{ '--i': i } as React.CSSProperties}>{w.text} </span>)}
        </p>

        <div className={styles.alert}>
          <Warning size={30} weight="fill" className="shrink-0 text-critical" />
          <b>{alert.title}</b>
          <span className={styles.press}>{alert.action}</span>
        </div>

        <div className={styles.plan} style={wide ? { left: W / 2 - 14 } : undefined}>
          <div className={styles.verdict}>
            <svg viewBox="0 0 64 64" width="58" height="58">
              <circle cx="32" cy="32" r="27" fill="none" stroke="hsl(153 40% 90%)" strokeWidth="6" />
              <circle className={styles.ring} cx="32" cy="32" r="27" fill="none" stroke="hsl(161 54% 24%)" strokeWidth="6" strokeLinecap="round" pathLength="100" style={{ '--to': 100 - (primary.likelihood ?? 0) } as React.CSSProperties} transform="rotate(-90 32 32)" />
              <text x="32" y="37" textAnchor="middle" fontSize="15" fontWeight="600" fill="currentColor">{primary.likelihood}%</text>
            </svg>
            <b>{primary.plain}</b>
          </div>
          <ul>
            {orders.map((o, i) => (
              <li key={o.id} style={{ '--i': i } as React.CSSProperties}><OrderSign action={o.action} size={28} />{orderTitle(o.action, o.name)}</li>
            ))}
          </ul>
        </div>

        <div className={styles.question}><Sparkle size={17} weight="fill" />How has her INR moved?</div>
        <div className={styles.values} style={{ left: chart.x, width: chart.w, top: chart.y, height: chart.h }}>
          {inr.map((v, i) => (
            <span key={i} data-last={i === inr.length - 1 || undefined} style={{ bottom: `${(v / 4.6) * 100}%`, left: `${((i + 0.5) / inr.length) * 100}%`, '--i': i } as React.CSSProperties}>{v.toFixed(1)}</span>
          ))}
        </div>

        <ul className={styles.day}>
          {day.map(({ patient, icon }, i) => (
            <li key={patient.name} style={{ '--i': i } as React.CSSProperties}><PatientAvatar patient={patient} size={40} /><b>{patient.name}</b>{icon}</li>
          ))}
        </ul>

        <span className={styles.mark}><MarkLoader size={40} /></span>
      </div>

      <div className={styles.parts} role="group" aria-label="What it does">
        {SCENES.map(({ id, label, icon: PartIcon }, i) => (
          <button key={id} type="button" aria-label={label} aria-pressed={scene === i} title={label} onClick={() => { setScene(i); setHeld(true); setStarted(true); }} className={cn(scene === i && styles.on)}>
            <PartIcon size={18} weight={scene === i ? 'fill' : 'regular'} aria-hidden /><span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
