import { prefersReducedMotion } from './motionTokens';

/**
 * The completion burst: confetti from a point plus a word that floats up, drawn on one shared
 * full-screen canvas that ignores the pointer. Skipped entirely under "reduce motion".
 */

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  spin: number;
  angle: number;
  color: string;
};

type Word = { text: string; x: number; y: number; born: number; color: string };

const LIFE_MS = 900;
let canvas: HTMLCanvasElement | null = null;
let particles: (Particle & { born: number })[] = [];
let words: Word[] = [];
let frame = 0;

function ensureCanvas(): CanvasRenderingContext2D | null {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, {
      position: 'fixed',
      inset: '0',
      width: '100vw',
      height: '100vh',
      pointerEvents: 'none',
      zIndex: '70',
    });
    document.body.appendChild(canvas);
  }
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== innerWidth * dpr || canvas.height !== innerHeight * dpr) {
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function cssVar(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function tick(now: number) {
  const ctx = ensureCanvas();
  if (!ctx || !canvas) return;
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  particles = particles.filter((p) => now - p.born < LIFE_MS);
  words = words.filter((w) => now - w.born < LIFE_MS);

  for (const p of particles) {
    const t = (now - p.born) / LIFE_MS;
    p.vy += 0.22;
    p.vx *= 0.985;
    p.x += p.vx;
    p.y += p.vy;
    p.angle += p.spin;
    ctx.save();
    ctx.globalAlpha = 1 - t * t;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.roundRect(-p.size / 2, -p.size / 4, p.size, p.size / 2, p.size / 4);
    ctx.fill();
    ctx.restore();
  }

  for (const w of words) {
    const t = (now - w.born) / LIFE_MS;
    ctx.save();
    ctx.globalAlpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
    ctx.font = `700 15px ${cssVar('--font-text', 'system-ui')}`;
    ctx.fillStyle = w.color;
    ctx.textAlign = 'center';
    ctx.fillText(w.text, w.x, w.y - 26 - t * 34);
    ctx.restore();
  }

  if (particles.length || words.length) frame = requestAnimationFrame(tick);
  else {
    frame = 0;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
  }
}

/** Bursts from (x, y) in viewport coordinates. `word` floats up from the same point. */
export function celebrate(x: number, y: number, word?: string) {
  if (typeof window === 'undefined' || prefersReducedMotion()) return;
  const ctx = ensureCanvas();
  if (!ctx) return; // No canvas support (tests).
  const palette = [
    cssVar('--accent', '#ff6a13'),
    cssVar('--accent-2', '#2e7cf6'),
    cssVar('--pri-med', '#f59300'),
    cssVar('--ink', '#111115'),
  ];
  const now = performance.now();
  for (let i = 0; i < 22; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3;
    const speed = 3 + Math.random() * 5;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 5 + Math.random() * 5,
      spin: (Math.random() - 0.5) * 0.4,
      angle: Math.random() * Math.PI,
      color: palette[i % palette.length]!,
      born: now,
    });
  }
  if (word) words.push({ text: word, x, y, born: now, color: cssVar('--accent-ink', '#b93c00') });
  if (!frame) frame = requestAnimationFrame(tick);
}
