// Sample catalogue. All artists, films and venues are fictional.
// Prices are in rupees, per seat tier.

export const EVENTS = [
  {
    id: 'neon-monsoon', kind: 'concert', title: 'Neon Monsoon',
    tagline: 'Paper Lanterns in concert, under rain and lantern light',
    venue: 'Harbour Stadium, Mumbai', length: '2 h 30 min', rating: 'All ages',
    prices: { floor: 6500, box: 14000, lower: 4200, upper: 1800 }, times: ['19:30'],
  },
  {
    id: 'saaz-static', kind: 'concert', title: 'Saaz and Static',
    tagline: 'Sitar, modular synths and a forty-piece string section',
    venue: 'Lakeside Arena, Bengaluru', length: '2 h', rating: 'All ages',
    prices: { floor: 5200, box: 11500, lower: 3400, upper: 1400 }, times: ['20:00'],
  },
  {
    id: 'last-ferry', kind: 'movie', title: 'The Last Ferry',
    tagline: 'One boat, one storm, eleven passengers with a secret',
    venue: 'Regent Picture House, Screen 1', length: '2 h 08 min', rating: 'UA 13+',
    prices: { recliner: 620, prime: 340, classic: 220 }, times: ['11:15', '15:30', '19:45', '22:40'],
  },
  {
    id: 'orbit-nine', kind: 'movie', title: 'Orbit Nine',
    tagline: 'The rescue crew arrived ninety years early',
    venue: 'Regent Picture House, Screen 2', length: '2 h 24 min', rating: 'UA 13+',
    prices: { recliner: 680, prime: 380, classic: 240 }, times: ['12:00', '16:10', '20:30'],
  },
  {
    id: 'tiger-hour', kind: 'movie', title: 'Tiger Hour',
    tagline: 'A forest guard has until sunrise',
    venue: 'Regent Picture House, Screen 3', length: '1 h 52 min', rating: 'UA 7+',
    prices: { recliner: 580, prime: 320, classic: 200 }, times: ['10:30', '14:00', '18:20', '21:30'],
  },
];

const DAY = 86400000;
const IST = 5.5 * 3600000;

export function showsFor(event, now = Date.now()) {
  const today = Math.floor((now + IST) / DAY); // day number in India
  const days = [];
  if (event.kind === 'movie') {
    for (let i = 0; i < 5; i++) days.push(today + i);
  } else {
    // The next two Saturdays that are at least a week away. Day 0 was a Thursday.
    let d = today + 7;
    while ((d + 4) % 7 !== 6) d++;
    days.push(d, d + 7);
  }
  return days.flatMap((d) => event.times.map((time) => {
    const date = new Date(d * DAY).toISOString().slice(0, 10);
    const [h, m] = time.split(':').map(Number);
    return {
      id: `${event.id}_${date}_${time.replace(':', '')}`, date, time,
      startsAt: d * DAY - IST + (h * 60 + m) * 60000,
    };
  })).filter((s) => s.startsAt > now);
}

export function findShow(showId, now = Date.now()) {
  const event = EVENTS.find((e) => e.id === String(showId).split('_')[0]);
  const show = event && showsFor(event, now).find((s) => s.id === showId);
  return show ? { event, show } : null;
}
