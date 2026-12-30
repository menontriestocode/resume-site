import './style.css';
import { onProgress, STOPS } from './progress.js';

const root = document.documentElement;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- loss readout: falls from 1.000 to ~0.001 along the journey ----------
const lossEl = document.getElementById('loss');
onProgress((p) => {
  const loss = Math.exp(-(Math.log(1000) / STOPS) * p);
  lossEl.textContent = loss.toFixed(3);
});

// ---------- nav: highlight the valley in view ----------
const links = new Map([...document.querySelectorAll('.nav ul a')].map((a) => [a.hash.slice(1), a]));
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    links.forEach((a) => a.removeAttribute('aria-current'));
    links.get(e.target.id)?.setAttribute('aria-current', 'true');
  });
}, { rootMargin: '-45% 0px -45% 0px' });
document.querySelectorAll('.stop').forEach((s) => io.observe(s));

// ---------- 3D scene, with a static fallback if WebGL is unavailable ----------
function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

if (!webglAvailable()) {
  root.classList.add('no-webgl');
} else {
  import('./scene.js')
    .then((m) => m.start({ reducedMotion }))
    .catch((err) => {
      console.warn('3D scene unavailable, showing fallback.', err);
      root.classList.add('no-webgl');
    });
}

// ---------- gentle panel entrance (skipped for reduced motion) ----------
if (!reducedMotion) {
  import('./progress.js').then(({ gsap, ScrollTrigger }) => {
    document.querySelectorAll('.stop:not(.hero) .panel').forEach((panel) => {
      gsap.from(panel, {
        y: 40, opacity: 0, duration: 0.8, ease: 'power3.out',
        scrollTrigger: { trigger: panel, start: 'top 88%', once: true },
      });
    });
    ScrollTrigger.refresh();
  });
}
