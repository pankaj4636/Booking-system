import { api } from '../api.js';
import { drawArt } from '../art.js';
import { EKANA, HALLS, getSeats, LAYOUTS } from '../../shared/layouts.js';
import { clock, esc, rupees, seatName, shortDay } from '../util.js';

export const header = `<header class="top"><a class="brand" href="#/">Sightline</a><nav>
  <a href="#/bookings">My bookings</a></nav></header>`;

const HERO_SEAT = 'F5-A-7';
const from = (e) => rupees(Math.min(...Object.values(e.prices)));
const showLink = (s, label) => `<a class="time" href="#/show/${s.id}">${label}</a>`;
const art = (e, w, h) => `<canvas data-art="${e.id}" width="${w}" height="${h}" role="img" aria-label="Poster art for ${esc(e.title)}"></canvas>`;

export async function home(app, current) {
  const events = await api.events();
  if (!current()) return;
  const gigs = events.filter((e) => e.kind === 'concert');
  const films = events.filter((e) => e.kind === 'movie');
  const lead = gigs[0];
  const dates = [...new Set(films.flatMap((f) => f.shows.map((s) => s.date)))].sort();
  let date = dates[0];
  const seats = getSeats('concert');
  const seat = seats.find((s) => s.id === HERO_SEAT);
  const film = films.find((f) => f.shows.length);

  app.innerHTML = `${header}<main class="home">
    <section class="hero"><div class="pin">
      <img src="/hero.jpg" alt="A 3D stadium seen from above, stage lights sweeping the crowd" width="1600" height="900" fetchpriority="high">
      <canvas aria-hidden="true"></canvas>
      <div class="cap first"><h1>Know your view before you book</h1>
        <p>Concert and cinema seats in live 3D. Sit in any one of them first.</p>
        <div class="times"><a class="button" href="#/show/${lead.shows[0].id}">Explore the stadium</a>
          ${film ? `<a class="button glass" href="#/show/${film.shows[0].id}">Step into the cinema</a>` : ''}</div></div>
      <div class="cap mid"><h2>${seats.length.toLocaleString('en-IN')} seats, every one with its own view</h2>
        <p>Tap a section and the camera takes you there.</p></div>
      <div class="cap last"><h2>This is ${esc(seatName(seat))}</h2>
        <p>${esc(lead.title)}, ${rupees(lead.prices[seat.tier])}. Drag to look around once you are in.</p>
        <a class="button" href="#/show/${lead.shows[0].id}">Find your seat</a></div>
      <i class="track" aria-hidden="true"><b></b></i>
    </div></section>

    <section class="gigs" aria-label="Concerts">${gigs.map((e) => `<article>${art(e, 960, 900)}
      <div><h2>${esc(e.title)}</h2><p>${esc(e.tagline)}</p><p class="meta">${esc(e.venue)}. From ${from(e)}</p>
      <div class="times">${e.shows.map((s) => showLink(s, `${shortDay(s.date)}, ${clock(s.time)}`)).join('')}</div></div></article>`).join('')}</section>

    <section class="films"><div class="wrap">
      <div class="split"><h2>At the cinema</h2><div class="days" role="group" aria-label="Day"></div></div>
      <div class="grid">${films.map((f) => `<article>${art(f, 720, 900)}<h3>${esc(f.title)}</h3><p class="tag">${esc(f.tagline)}</p>
        <p class="meta">${esc(f.length)}. ${esc(f.rating)}. From ${from(f)}</p><div class="times" data-film="${f.id}"></div></article>`).join('')}</div>
    </div></section>

    <section class="halls"><div class="wrap"><div class="split"><h2>Real venues in Lucknow</h2>
      <p>3D estimates built from published layouts and seat counts. Preview only, no tickets sold.</p></div>
      <a class="ground" href="#/ground/ekana"><img src="/ekana.jpg" alt="3D estimate of a night match seen from a seat at Ekana Cricket Stadium" width="1600" height="800" loading="lazy">
        <b>${esc(EKANA.name)}</b><span>Night match, about 50,000 seats</span></a>
      <div class="pair">${Object.entries(HALLS).filter(([, h]) => h.name).map(([id, h]) => `<a href="#/hall/${id}">
        <img src="/${id}.jpg" alt="3D estimate of the view from a seat at ${esc(h.place)}" width="1200" height="750" loading="lazy">
        <b>${esc(h.place)}</b><span>${esc(h.name)}, ${h.rows * h.perRow} seats</span></a>`).join('')}</div></div></section>

    <section class="close"><div class="wrap"><h2>Already have a seat?</h2><p>Open your ticket with the booking reference and your email.</p>
      <a class="button" href="#/bookings">Find my booking</a></div></section>
    </main><footer><div class="wrap">Sightline is a demo. The artists, films, booking venues and sold seats are made up, and no payment is taken.</div></footer>`;

  // ---- film times by day ------------------------------------------------
  const days = app.querySelector('.days');
  const drawDay = () => {
    days.innerHTML = dates.map((d) => `<button type="button" data-d="${d}" aria-pressed="${d === date}">${shortDay(d)}</button>`).join('');
    for (const f of films) {
      const shows = f.shows.filter((s) => s.date === date);
      app.querySelector(`[data-film="${f.id}"]`).innerHTML = shows.map((s) => showLink(s, clock(s.time))).join('') || '<span class="meta">No more shows this day</span>';
    }
  };
  days.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    date = b.dataset.d;
    drawDay();
    days.querySelector('[aria-pressed=true]').focus();
  });
  drawDay();

  // ---- poster art -------------------------------------------------------
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvases = [...app.querySelectorAll('canvas[data-art]')];
  canvases.forEach((c) => drawArt(c, c.dataset.art, 8));
  if (calm) return;
  const visible = new Set();
  const seen = new IntersectionObserver((list) => list.forEach((x) => (x.isIntersecting ? visible.add(x.target) : visible.delete(x.target))));
  canvases.forEach((c) => seen.observe(c));
  let last = 0;
  let raf = requestAnimationFrame(function tick(ms) {
    raf = requestAnimationFrame(tick);
    if (ms - last < 40) return;
    last = ms;
    visible.forEach((c) => drawArt(c, c.dataset.art, 8 + ms / 1000));
  });

  // ---- scroll flight into a seat ----------------------------------------
  const hero = app.querySelector('.hero');
  const stage = hero.querySelector('.pin > canvas');
  const caps = [...hero.querySelectorAll('.cap')];
  const bar = hero.querySelector('.track b');
  let venue = null;
  let closed = false;
  let watch = null;
  const onScroll = () => {
    const room = hero.offsetHeight - innerHeight;
    const p = room > 0 ? Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / room)) : 0;
    if (venue) venue.progress = Math.min(1, p / 0.86);
    const on = p < 0.2 ? 0 : p > 0.3 && p < 0.62 ? 1 : p > 0.78 ? 2 : -1;
    caps.forEach((c, i) => { c.classList.toggle('on', i === on); c.inert = i !== on; });
    bar.style.transform = `scaleX(${p})`;
  };

  // The still stays in place on data saver, very small devices and browsers without WebGL.
  const light = navigator.connection?.saveData || (navigator.deviceMemory ?? 8) < 4;
  if (!light) {
    import('../scene/venue.js').then(({ Venue }) => {
      if (closed) return;
      const taken = new Set(seats.filter((s, i) => (i * 7919) % 100 < 62 && s.id !== HERO_SEAT).map((s) => s.id));
      venue = new Venue(stage, {
        kind: 'concert', seats, tiers: LAYOUTS.concert.tiers, eventId: lead.id, taken, flyover: HERO_SEAT,
        onHover() {}, onMode() {},
      });
      hero.classList.add('flight');
      watch = new IntersectionObserver(([x]) => venue.play(x.isIntersecting));
      watch.observe(hero);
      addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }).catch((error) => console.warn('Showing the still hero instead.', error));
  }

  return () => {
    closed = true;
    cancelAnimationFrame(raf);
    seen.disconnect();
    watch?.disconnect();
    removeEventListener('scroll', onScroll);
    venue?.dispose();
  };
}
