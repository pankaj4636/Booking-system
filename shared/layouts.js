// Seat maps used by BOTH the server (prices, validation) and the browser (3D positions).
// Units are metres. The stage or screen is towards -z, and y is up.

const rad = (deg) => (deg * Math.PI) / 180;
const rowName = (i) => String.fromCharCode(65 + i);
const round = (n) => Math.round(n * 1000) / 1000;

export const STAGE = { x: 0, y: 5, z: -32 };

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
    const front = -15.5 + Math.floor(block / 3) * 12.4;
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

// Cinema halls. "sample" is the invented room used for bookings.
// The Lucknow halls are previews: seat totals are published figures, but nobody publishes
// the row plans, so rows, spacing, rake and room size are estimates that add up to them.
export const HALLS = {
  sample: {
    rows: 8, perRow: 12, pitch: 0.98, front: 3.2, depth: 2.05, rise: 0.42, width: 19, height: 9.4,
    screen: { x: 0, y: 4.6, z: -7, width: 14, height: 5.9 },
  },
  'palassio-imax': {
    name: 'INOX IMAX, Screen 4', place: 'Phoenix Palassio, Lucknow', film: 'tiger-hour',
    rows: 17, perRow: 19, pitch: 0.66, front: 2, depth: 1.3, rise: 0.48, width: 21, height: 13.4,
    screen: { x: 0, y: 6, z: -7, width: 18.38, height: 9.67 },
    published: ['323 seats, from a cinema advertising listing', 'Screen 60.3 ft wide, from a fan-run screen list', 'IMAX picture shape, 1.90 to 1'],
    estimated: '17 rows of 19, the row spacing and slope, the room size and all colours',
    links: [['Seat count', 'https://www.excellentpublicity.com/cinema/inox-phoenix-palassio-mall-gomti-nagar-4-imax-gomti-nagar-lucknow-uttar-pradesh'], ['Screen width', 'https://premiumlargeformats.vercel.app/']],
  },
  'lulu-luxe': {
    name: 'PVR LUXE, Audi 10', place: 'Lulu Mall, Lucknow', film: 'last-ferry',
    rows: 6, perRow: 8, pitch: 1.35, front: 2.6, depth: 2.3, rise: 0.4, width: 16, height: 7.6,
    screen: { x: 0, y: 3.8, z: -6, width: 11, height: 4.6 },
    published: ['48 seats, from a cinema advertising listing', 'A LUXE hall, PVR\'s luxury format'],
    estimated: '6 rows of 8, the screen size, the row spacing and slope, the room size and all colours',
    links: [['Seat count', 'https://connect.pixelspot.in/screens/pvr-superplex-lulu-mall-lucknow-audi-10-lucknow-01a8ab78']],
  },
};

export function hallSeats(hall, tierOf = () => 'hall') {
  const seats = [];
  for (let r = 0; r < hall.rows; r++) {
    const tier = tierOf(r);
    for (let n = 0; n < hall.perRow; n++) {
      const x = (n - (hall.perRow - 1) / 2) * hall.pitch;
      seat(seats, tier[0].toUpperCase() + tier.slice(1), rowName(r), n + 1, tier,
        x, r * hall.rise, hall.front + r * hall.depth, 0);
    }
  }
  return seats;
}

const cinema = () => hallSeats(HALLS.sample, (r) => (r >= 6 ? 'recliner' : r < 2 ? 'classic' : 'prime'));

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
      { id: 'recliner', name: 'Back row luxe', color: '#ffd9a0' },
      { id: 'prime', name: 'Prime', color: '#ff6a3d' },
      { id: 'classic', name: 'Front', color: '#6fc3d6' },
    ],
  },
};

const cache = {};
export function getSeats(kind) {
  return (cache[kind] ??= LAYOUTS[kind].build());
}
