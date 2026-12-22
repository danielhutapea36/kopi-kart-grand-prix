// Kopi Kart — Grand Prix Warung: the track.
// One job: the "Sirkuit Senja Kopi" centreline, its geometry helpers, and where
// the start line and the item boxes sit. Nothing here draws or moves a kart.

import { TRACK_HALF, WORLD } from './config.js';

/** Control points of the loop, in world pixels. The race runs through them in order.
 *  The first point is the start line: it sits on the long top straight, so the
 *  grid gets a proper run-up before the first corner. */
const CONTROL = [
  [1380, 280], [1820, 330], [2200, 520], [2360, 860], [2200, 1220],
  [1880, 1460], [1380, 1500], [980, 1430], [660, 1260], [430, 1080],
  [300, 850], [480, 520], [860, 320],
];

/** Samples per Catmull-Rom segment; more samples, smoother corners. */
const SAMPLES_PER_SEGMENT = 26;

/** Catmull-Rom interpolation between p1 and p2, guided by p0 and p3. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline: [{x, y, angle, nx, ny}] with a tangent and a unit normal. */
function buildCentreline() {
  const raw = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      raw.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const points = raw.map(([x, y], i) => {
    const next = raw[(i + 1) % raw.length];
    const prev = raw[(i - 1 + raw.length) % raw.length];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    const angle = Math.atan2(dy, dx);
    return { x, y, angle, nx: -dy / len, ny: dx / len, dist: 0 };
  });
  // Distance along the loop from the start line, in pixels.
  let total = 0;
  for (let i = 0; i < points.length; i += 1) {
    points[i].dist = total;
    const next = points[(i + 1) % points.length];
    total += Math.hypot(next.x - points[i].x, next.y - points[i].y);
  }
  return { points, length: total };
}

const centreline = buildCentreline();

/** Item boxes sit at these fractions of a lap, alternating across the track. */
const BOX_FRACTIONS = [0.08, 0.22, 0.36, 0.52, 0.68, 0.84];

export const track = {
  points: centreline.points,
  length: centreline.length,
  count: centreline.points.length,
  halfWidth: TRACK_HALF,
  world: WORLD,
  /** Item box spots: {x, y, angle} on the centreline, spread around the lap. */
  boxes: BOX_FRACTIONS.map((fraction, i) => {
    const p = centreline.points[Math.floor(fraction * centreline.points.length) % centreline.points.length];
    const side = i % 2 === 0 ? -1 : 1;
    return { x: p.x + p.nx * 24 * side, y: p.y + p.ny * 24 * side, angle: p.angle };
  }),
  /**
   * Nearest centreline sample to (x, y). `hint` is the last known sample index,
   * so the search stays local and cheap; without a hint the whole loop is scanned.
   */
  nearest(x, y, hint) {
    const pts = centreline.points;
    const n = pts.length;
    let best = hint ?? 0;
    let bestDist = Infinity;
    const scan = (from, to) => {
      for (let i = from; i < to; i += 1) {
        const idx = ((i % n) + n) % n;
        const dx = pts[idx].x - x;
        const dy = pts[idx].y - y;
        const d = dx * dx + dy * dy;
        if (d < bestDist) {
          bestDist = d;
          best = idx;
        }
      }
    };
    if (hint === undefined) {
      scan(0, n);
    } else {
      // A kart moves at most a few samples a step; a window of 60 each way is plenty,
      // with a full scan as a safety net if the kart was teleported.
      scan(hint - 60, hint + 60);
      if (bestDist > (TRACK_HALF + 220) * (TRACK_HALF + 220)) scan(0, n);
    }
    return { index: best, dist: Math.sqrt(bestDist), point: pts[best] };
  },
  /** Signed progress difference between two sample indices, wrapped to (-n/2, n/2]. */
  wrapDelta(from, to) {
    const n = centreline.points.length;
    let d = to - from;
    if (d > n / 2) d -= n;
    if (d <= -n / 2) d += n;
    return d;
  },
};
