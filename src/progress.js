// Scroll -> journey progress (0 .. number of valleys), shared by the scene and the UI.
// The ball rests in a valley while its section is read, and rolls to the next
// valley while the next section scrolls in.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const ease = (t) => t * t * (3 - 2 * t);
const listeners = new Set();
const sections = [...document.querySelectorAll('.stop')];
const legs = sections.slice(1).map(() => 0);

export const STOPS = sections.length - 1;
export const progress = { value: 0 };

function emit() {
  progress.value = legs.reduce((a, b) => a + b, 0);
  listeners.forEach((fn) => fn(progress.value));
}

sections.slice(1).forEach((section, i) => {
  ScrollTrigger.create({
    trigger: section,
    start: 'top 85%',
    end: 'top 12%',
    onUpdate: (self) => { legs[i] = ease(self.progress); emit(); },
    onRefresh: (self) => { legs[i] = ease(self.progress); emit(); },
  });
});

export function onProgress(fn) {
  listeners.add(fn);
  fn(progress.value);
  return () => listeners.delete(fn);
}

export { gsap, ScrollTrigger };
