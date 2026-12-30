// Loss landscape: one smooth height function with one clear valley per stop.
// The path runs from the peak (z = 0) towards -z.

export const STATIONS = [
  { id: 'top',        x: 0,   z: 0,    h: 17 },   // peak base (mound adds the summit)
  { id: 'education',  x: 16,  z: -46,  h: 12 },
  { id: 'experience', x: -14, z: -90,  h: 8 },
  { id: 'projects',   x: 12,  z: -134, h: 4.5 },
  { id: 'skills',     x: -10, z: -178, h: 1.5 },
  { id: 'contact',    x: 0,   z: -222, h: -2.5 },
];

const LIP = 2.6;          // small ridge between valleys (momentum hops it)
const PEAK_H = 14;        // summit mound
const PEAK_R = 14;
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

function segmentAt(z) {
  // returns [i, t] for the segment between station i and i+1
  for (let i = 0; i < STATIONS.length - 1; i++) {
    const a = STATIONS[i].z, b = STATIONS[i + 1].z;
    if (z <= a && z >= b) return [i, (a - z) / (a - b)];
  }
  return z > 0 ? [-1, 0] : [STATIONS.length - 1, 0];
}

export function pathX(z) {
  const [i, t] = segmentAt(z);
  if (i < 0) return STATIONS[0].x;
  if (i >= STATIONS.length - 1) return STATIONS[STATIONS.length - 1].x;
  const a = STATIONS[i], b = STATIONS[i + 1];
  return a.x + (b.x - a.x) * smooth(t);
}

function profile(z) {
  const [i, t] = segmentAt(z);
  if (i < 0) return STATIONS[0].h - 0.06 * z * z * 0.02;
  if (i >= STATIONS.length - 1) {
    const last = STATIONS[STATIONS.length - 1];
    const d = last.z - z;                       // distance past the end
    return last.h + 22 * smooth(clamp01(d / 50)) + 0.02 * d * d * 0.2;
  }
  const a = STATIONS[i], b = STATIONS[i + 1];
  const lip = i === 0 ? 0 : LIP;
  const s = Math.sin(Math.PI * t);
  return a.h + (b.h - a.h) * smooth(t) + lip * s * s;
}

export function height(x, z) {
  const px = pathX(z);
  const dx = x - px;

  // trough along the path that opens into rounded hills on the sides
  const trough = 9 * (1 - Math.exp(-(dx * dx) / (2 * 11 * 11))) + 0.004 * dx * dx;

  // round bowls at every valley
  let wells = 0;
  for (let i = 1; i < STATIONS.length; i++) {
    const s = STATIONS[i];
    const d2 = (x - s.x) ** 2 + (z - s.z) ** 2;
    wells -= 2.2 * Math.exp(-d2 / (2 * 7 * 7));
  }

  // summit mound on the first station
  const p0 = STATIONS[0];
  const dp2 = (x - p0.x) ** 2 + (z - p0.z) ** 2;
  const mound = PEAK_H * Math.exp(-dp2 / (2 * PEAK_R * PEAK_R));
  const nearPeak = Math.exp(-dp2 / (2 * 20 * 20));

  // big soft hills away from the path (low frequency = round, chunky)
  const side = smooth(clamp01((Math.abs(dx) - 9) / 22));
  const hills =
    side *
    (5.5 * Math.sin(x * 0.075 + 1.3) * Math.cos(z * 0.06 - 0.7) +
      3.2 * Math.sin(x * 0.13 - z * 0.05 + 2.1) +
      2.2 * Math.cos(z * 0.11 + x * 0.04));

  // distant mountains rising at the far edges
  const far = 16 * smooth(clamp01((Math.abs(dx) - 34) / 50));

  return profile(z) + trough * (1 - nearPeak * 0.85) + wells + mound + hills * (1 - nearPeak) + far;
}

// Precomputed downhill path the ball follows: samples along z, arc-length param.
export function buildPath(samples = 1200) {
  const z0 = STATIONS[0].z, z1 = STATIONS[STATIONS.length - 1].z;
  const pts = [];
  for (let k = 0; k <= samples; k++) {
    const z = z0 + (z1 - z0) * (k / samples);
    const x = pathX(z);
    pts.push({ x, y: height(x, z), z });
  }
  // station index -> sample index
  const stationSample = STATIONS.map((s) =>
    Math.round(((s.z - z0) / (z1 - z0)) * samples)
  );
  return { pts, stationSample, samples };
}
