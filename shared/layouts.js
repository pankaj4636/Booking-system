// Seat maps used by BOTH the server (prices, validation) and the browser (3D positions).
// Units are metres. The stage or screen is towards -z, and y is up.

const rad = (deg) => (deg * Math.PI) / 180;
const rowName = (i) => String.fromCharCode(65 + i);
const round = (n) => Math.round(n * 1000) / 1000;

export const STAGE = { x: 0, y: 5, z: -32 };
export const SCREEN = { x: 0, y: 4.7, z: -7, width: 17, height: 7.1 };

// Bowl geometry, also used to draw the concrete steps under the seats.
export const BOWL = {
  from: -38, to: 218, sections: 16,
  lower: { a: 36, b: 46, y: 2, rows: 14, depth: 0.95, rise: 0.5 },
  upper: { a: 56, b: 66, y: 15, rows: 14, depth: 0.95, rise: 0.72 },
  boxes: { a: 51.5, b: 61.5, y: 10.4, count: 12 },
};

const facing = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));

function seat(list, section, row, num, tier, x, y, z, ry) {
  list.push({
    id: `${section}-${row}-${num}`, section, row, num, tier,
    x: round(x), y: round(y), z: round(z), ry: round(ry),
  });
}

// Seats at equal spacing along an elliptical arc.
function arcSeats(a, b, t0, t1, spacing, aisle) {
  const steps = 40;
  const pts = [];
  let length = 0;
  for (let i = 0; i <= steps; i++) {
    const t = t0 + ((t1 - t0) * i) / steps;
    const p = { x: a * Math.cos(t), z: b * Math.sin(t) };
    if (i) length += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    pts.push({ ...p, s: length });
  }
  const count = Math.floor((length - aisle) / spacing);
  const start = (length - (count - 1) * spacing) / 2;
  const out = [];
  let k = 1;
  for (let i = 0; i < count; i++) {
    const s = start + i * spacing;
    while (pts[k].s < s) k++;
    const f = (s - pts[k - 1].s) / (pts[k].s - pts[k - 1].s);
    out.push({
      x: pts[k - 1].x + (pts[k].x - pts[k - 1].x) * f,
      z: pts[k - 1].z + (pts[k].z - pts[k - 1].z) * f,
    });
  }
  return out;
}

function stadium() {
  const seats = [];
  // Floor: nine blocks in front of the stage.
  for (let block = 0; block < 9; block++) {
    const cx = ((block % 3) - 1) * 12.6;
    const front = -20.5 + Math.floor(block / 3) * 13;
    for (let r = 0; r < 10; r++) {
      for (let n = 0; n < 14; n++) {
        const x = cx + (n - 6.5) * 0.76;
        const z = front + r * 1.02;
        seat(seats, `F${block + 1}`, rowName(r), n + 1, 'floor', x, 0, z, 0);
      }
    }
  }
  const step = (BOWL.to - BOWL.from) / BOWL.sections;
  for (const [tier, base] of [['lower', 101], ['upper', 301]]) {
    const ring = BOWL[tier];
    for (let s = 0; s < BOWL.sections; s++) {
      const t0 = rad(BOWL.from + s * step);
      const t1 = rad(BOWL.from + (s + 1) * step);
      for (let r = 0; r < ring.rows; r++) {
        const a = ring.a + r * ring.depth;
        const b = ring.b + r * ring.depth;
        arcSeats(a, b, t0, t1, 0.8, 1.7).forEach((p, i) =>
          seat(seats, String(base + s), rowName(r), i + 1, tier,
            p.x, ring.y + r * ring.rise, p.z, facing(p.x, p.z, 0, -14)));
      }
    }
  }
  // VIP boxes between the two tiers.
  const { boxes } = BOWL;
  const gap = (BOWL.to - BOWL.from - 20) / boxes.count;
  for (let i = 0; i < boxes.count; i++) {
    const mid = BOWL.from + 10 + gap * (i + 0.5);
    for (let r = 0; r < 2; r++) {
      arcSeats(boxes.a + r * 1.3, boxes.b + r * 1.3, rad(mid - 3), rad(mid + 3), 1.15, 0.6)
        .forEach((p, n) => seat(seats, `Box ${i + 1}`, rowName(r), n + 1, 'box',
          p.x, boxes.y + r * 0.35, p.z, facing(p.x, p.z, 0, -20)));
    }
  }
  return seats;
}

function cinema() {
  const seats = [];
  let z = 3;
  let y = 0;
  for (let r = 0; r < 14; r++) {
    const recliner = r >= 12;
    const tier = recliner ? 'recliner' : r < 4 ? 'classic' : 'prime';
    const count = recliner ? 12 : 20;
    const width = recliner ? 1.1 : 0.7;
    const side = recliner ? 2 : 4;
    for (let n = 0; n < count; n++) {
      const aisle = n < side ? -1 : n >= count - side ? 1 : 0;
      const x = (n - (count - 1) / 2) * width + aisle * 1.15;
      const sz = z - x * x * 0.012;
      seat(seats, tier[0].toUpperCase() + tier.slice(1), rowName(r), n + 1, tier,
        x, y, sz, facing(x, sz, 0, SCREEN.z - 14));
    }
    z += r >= 11 ? 1.95 : 1.22;
    y += r >= 11 ? 0.55 : 0.36;
  }
  return seats;
}

export const LAYOUTS = {
  concert: {
    build: stadium,
    tiers: [
      { id: 'floor', name: 'Floor', color: '#ff6a3d' },
      { id: 'box', name: 'VIP box', color: '#ffd9a0' },
      { id: 'lower', name: 'Lower tier', color: '#ff8fb1' },
      { id: 'upper', name: 'Upper tier', color: '#6fc3d6' },
    ],
  },
  movie: {
    build: cinema,
    tiers: [
      { id: 'recliner', name: 'Recliner', color: '#ffd9a0' },
      { id: 'prime', name: 'Prime', color: '#ff6a3d' },
      { id: 'classic', name: 'Classic', color: '#6fc3d6' },
    ],
  },
};

const cache = {};
export function getSeats(kind) {
  return (cache[kind] ??= LAYOUTS[kind].build());
}
