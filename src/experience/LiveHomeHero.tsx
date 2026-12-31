import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import RotatingBrandMark from '../components/RotatingBrandMark';
import { prefersReducedMotion, type ScrollBridge } from './scrollBridge';
import type { LiveHome } from './live/scene';
import './experience.css';
import './live/live-home.css';

type Act = { from: number; to: number; eyebrow: string; title: [string, string]; accent: string; sub: string };

/** Scroll windows line up with the choreography in live/scene.ts. */
const ACTS: Act[] = [
  { from: -1, to: 0.1, eyebrow: 'Bangalore · Architecture & Interiors', title: ['A home should feel', 'unmistakably yours.'], accent: 'yours', sub: 'Scroll to watch one take shape.' },
  { from: 0.15, to: 0.32, eyebrow: 'The plan', title: ['It begins as', 'a line on paper.'], accent: 'line', sub: 'Then the walls find their place.' },
  { from: 0.37, to: 0.54, eyebrow: 'The making', title: ['Every piece, made', 'for its own corner.'], accent: 'made', sub: 'Kitchen · Wardrobes · Furniture' },
  { from: 0.65, to: 0.745, eyebrow: 'The evening', title: ['Light that knows', 'you are home.'], accent: 'home', sub: 'Day softens. The lamps come on.' },
  { from: 0.945, to: 2, eyebrow: 'Now, let’s design yours', title: ['A home with room', 'for every ritual.'], accent: 'ritual', sub: 'Your style story starts here.' },
];

const LEFT = [['Home', '', '/'], ['Services', 'services', '/services'], ['Projects', 'projects', '/projects']];
const RIGHT = [['About', 'about', '/about'], ['Contact', 'contact', '/#contact']];

/** False when the processor would have to draw the 3D: that freezes the page and can crash it. */
function hasGraphicsCard() {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

type Props = {
  bridge: ScrollBridge | null;
  onComplete: () => void;
  onSkipWebsite: () => void;
  onNavigate?: (section: string) => void;
};

export default function LiveHomeHero({ bridge, onComplete, onSkipWebsite, onNavigate }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadRef = useRef<HTMLSpanElement>(null);
  const [act, setAct] = useState(0);
  const [evening, setEvening] = useState(false);
  const [ready, setReady] = useState(false);
  // still: no motion wanted, or this device cannot draw the live home
  const [still, setStill] = useState(prefersReducedMotion);

  useEffect(() => {
    if (still) return;
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    if (typeof DecompressionStream === 'undefined' || !hasGraphicsCard()) {
      setStill(true);
      return;
    }
    const phone = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
    let home: LiveHome | null = null;
    let gone = false;
    let raf = 0;
    let begun = 0;
    let last = 0;
    let p = 0;
    let shown = -1;
    let busyUntil = Infinity; // keep drawing while the plan draws itself and the home arrives
    let mx = 0;
    let my = 0;
    let tx = 0;
    let ty = 0;
    let quality = 1;
    let slow = 0;
    let current = 0;
    let dark = false;

    const size = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const cap = phone ? 2.6e6 : 8.4e6; // up to a full 4K screen
      const ratio = Math.min(window.devicePixelRatio || 1, phone ? 2.2 : 2.5, Math.sqrt(cap / (w * h)));
      home?.resize(w, h, Math.max(1, ratio * quality)); // never softer than the screen's own layout pixels
      shown = -1;
    };
    const progress = () => {
      const r = root.getBoundingClientRect();
      return Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - window.innerHeight)));
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!home) return;
      if (!begun) begun = now;
      const gap = now - last;
      const dt = Math.min(100, gap);
      last = now;
      const goal = progress();
      const ease = 1 - Math.exp(-dt / 130);
      p = Math.abs(goal - p) < 0.00004 ? goal : p + (goal - p) * ease;
      mx = Math.abs(tx - mx) < 0.0005 ? tx : mx + (tx - mx) * (1 - Math.exp(-dt / 320));
      my = Math.abs(ty - my) < 0.0005 ? ty : my + (ty - my) * (1 - Math.exp(-dt / 320));
      const key = p + mx * 1e-1 + my * 1e-2;
      if (key !== shown || now < busyUntil) {
        shown = key;
        home.render(p, (now - begun) / 1000, mx, my);
        // a slow graphics chip gets fewer pixels rather than fewer frames
        slow = gap > 30 && gap < 120 ? slow + 1 : Math.max(0, slow - 0.5);
        if (slow > 24 && quality > 0.55 && now > busyUntil) {
          quality *= 0.82;
          slow = 0;
          size();
        }
      }
      const next = ACTS.findIndex((a) => p >= a.from && p < a.to);
      if (next !== current) {
        current = next;
        setAct(next);
      }
      if ((p > 0.615 && p < 0.872) !== dark) {
        dark = !dark;
        setEvening(dark);
      }
    };
    const point = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
    };

    import('./live/scene')
      .then(({ createLiveHome }) => createLiveHome(canvas, phone))
      .then(async (made) => {
        if (gone) {
          made.dispose();
          return;
        }
        home = made;
        size();
        raf = requestAnimationFrame(frame);
        await made.load((f) => loadRef.current?.style.setProperty('--f', f.toFixed(3)));
        if (gone) return;
        setReady(true);
        busyUntil = performance.now() + 4500;
      })
      .catch(() => {
        if (!gone) setStill(true);
      });

    const watch = new ResizeObserver(size);
    watch.observe(canvas);
    window.addEventListener('pointermove', point, { passive: true });
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      watch.disconnect();
      window.removeEventListener('pointermove', point);
      home?.dispose();
    };
  }, [still]);

  const go = useCallback(
    (index: number) => {
      const root = rootRef.current;
      if (!root) return;
      const a = ACTS[Math.min(index, ACTS.length - 1)];
      const middle = index >= ACTS.length - 1 ? 1 : (Math.max(0, a.from) + a.to) / 2;
      const top = root.offsetTop + middle * (root.offsetHeight - window.innerHeight);
      if (bridge) bridge.lenis.scrollTo(top, { duration: 2.6 });
      else window.scrollTo({ top, behavior: 'smooth' });
    },
    [bridge],
  );

  const link = ([label, section, href]: string[]) => (
    <a
      key={label}
      href={href}
      className="dp-walk__nav-link"
      onClick={(event) => {
        if (!section || !onNavigate) return;
        event.preventDefault();
        onNavigate(section);
      }}
    >
      {label}
    </a>
  );
  const end = ACTS.length - 1;

  return (
    <div ref={rootRef} className={`lh${still ? ' lh--still' : ''}`} data-tone={evening ? 'dark' : 'light'} data-end={act === end || still}>
      <div className="lh__stage">
        {still ? (
          <picture className="lh__picture">
            <source media="(max-width: 767px)" srcSet="/live-home/still-phone.webp" />
            <img src="/live-home/still.webp" alt="Luxury living and dining room with white carved wall mouldings, crystal chandeliers and a marble television wall" />
          </picture>
        ) : (
          <canvas ref={canvasRef} className="lh__canvas" role="img" aria-label="A floor plan that grows into a furnished three-bedroom home as you scroll" />
        )}
        <header className="dp-exp__bar dp-walk__bar">
          <nav className="dp-walk__nav" aria-label="Site">{LEFT.map(link)}</nav>
          <RotatingBrandMark className="dp-walk__logo object-contain" rotationProgress={still ? 0 : Math.max(0, act) / end} />
          <div className="dp-walk__bar-end">
            <a
              href="/#contact"
              className="dp-walk__mobile-enquire"
              onClick={(event) => {
                if (!onNavigate) return;
                event.preventDefault();
                onNavigate('lead-form');
              }}
            >
              Enquire
            </a>
            <nav className="dp-walk__nav dp-walk__nav--secondary" aria-label="More">{RIGHT.map(link)}</nav>
            <button type="button" className="dp-walk__skip" onClick={onComplete}>
              <span className="dp-walk__live-dot" aria-hidden="true" />
              <span>Discover my style</span>
              <span className="dp-walk__skip-chip" aria-hidden="true">
                <ArrowRight size={16} strokeWidth={1.6} />
              </span>
            </button>
          </div>
        </header>

        {ACTS.map((a, i) => {
          const on = still ? i === end : act === i;
          const Title = i === 0 ? 'h1' : 'h2';
          return (
            <section key={a.eyebrow} className="lh__act" data-on={on} aria-hidden={!on} data-last={i === end}>
              <p className="lh__eyebrow">{a.eyebrow}</p>
              <Title className="lh__title">
                {a.title.map((line) => {
                  const [before, after] = line.split(a.accent);
                  return (
                    <span className="lh__line" key={line}>
                      <span>{after === undefined ? line : <>{before}<em>{a.accent}</em>{after}</>}</span>
                    </span>
                  );
                })}
              </Title>
              <p className="lh__sub">{a.sub}</p>
              {i === end && (
                <button type="button" className="lh__cta" onClick={onComplete} tabIndex={on ? 0 : -1}>
                  Discover my style <ArrowRight size={17} strokeWidth={1.6} aria-hidden="true" />
                </button>
              )}
            </section>
          );
        })}

        {!still && (
          <button type="button" className="lh__cue" data-on={act !== end} onClick={() => go(Math.max(0, act) + 1)} aria-label="Move to the next part of the story">
            <span ref={loadRef} className="lh__rail" data-ready={ready} aria-hidden="true" />
            <span>Scroll</span>
            <ArrowDown size={15} strokeWidth={1.5} aria-hidden="true" />
          </button>
        )}
        <button type="button" className="lh__site" onClick={onSkipWebsite}>
          Skip to website
        </button>
      </div>
    </div>
  );
}
