import { api } from '../api.js';
import { drawArt } from '../art.js';
import { HALLS } from '../../shared/layouts.js';
import { clock, esc, rupees, shortDay } from '../util.js';

export const header = `<header class="top"><a class="brand" href="#/">Sightline</a><nav>
  <a href="#/bookings">My bookings</a></nav></header>`;

const from = (e) => rupees(Math.min(...Object.values(e.prices)));
const showLink = (s, label) => `<a class="time" href="#/show/${s.id}">${label}</a>`;

export async function home(app, current) {
  const events = await api.events();
  if (!current()) return;
  const [lead, ...gigs] = events.filter((e) => e.kind === 'concert');
  const films = events.filter((e) => e.kind === 'movie');
  const dates = [...new Set(films.flatMap((f) => f.shows.map((s) => s.date)))].sort();
  let date = dates[0];

  const concert = (e) => `<p class="tag">${esc(e.tagline)}</p>
    <p class="meta">${esc(e.venue)}. ${esc(e.length)}. From ${from(e)}</p>
    <div class="times">${e.shows.map((s) => showLink(s, `${shortDay(s.date)}, ${clock(s.time)}`)).join('')}</div>`;

  app.innerHTML = `${header}<main>
    <section class="lead">
      <canvas data-art="${lead.id}" width="1600" height="640" role="img" aria-label="Poster art for ${esc(lead.title)}"></canvas>
      <div class="wrap"><h1>${esc(lead.title)}</h1><div>${concert(lead)}</div></div>
    </section>
    ${gigs.map((e) => `<section class="wrap gig"><canvas data-art="${e.id}" width="960" height="540" role="img" aria-label="Poster art for ${esc(e.title)}"></canvas>
      <div><h2>${esc(e.title)}</h2>${concert(e)}</div></section>`).join('')}
    <section class="films"><div class="wrap">
      <div class="split"><h2>At the cinema</h2><div class="days" role="group" aria-label="Day"></div></div>
      <div class="grid"></div>
    </div></section>
    <section class="wrap halls"><h2>Real halls in Lucknow</h2>
      <p>Sit in any seat of a 3D estimate built from published seat counts. Preview only, no tickets sold.</p>
      <div class="pair">${Object.entries(HALLS).filter(([, h]) => h.name).map(([id, h]) => `<a href="#/hall/${id}"><b>${esc(h.place)}</b><span>${esc(h.name)}, ${h.rows * h.perRow} seats</span></a>`).join('')}</div>
    </section></main><footer class="wrap">Sample listings. The artists, films and venues are made up, and no payment is taken.</footer>`;

  const days = app.querySelector('.days');
  const grid = app.querySelector('.grid');
  grid.innerHTML = films.map((f) => `<article><canvas data-art="${f.id}" width="800" height="450" role="img" aria-label="Still from ${esc(f.title)}"></canvas>
    <h3>${esc(f.title)}</h3><p class="tag">${esc(f.tagline)}</p>
    <p class="meta">${esc(f.length)}. ${esc(f.rating)}. From ${from(f)}</p><div class="times" data-film="${f.id}"></div></article>`).join('');
  const drawDay = () => {
    days.innerHTML = dates.map((d) => `<button type="button" data-d="${d}" aria-pressed="${d === date}">${shortDay(d)}</button>`).join('');
    for (const f of films) {
      const shows = f.shows.filter((s) => s.date === date);
      grid.querySelector(`[data-film="${f.id}"]`).innerHTML = shows.map((s) => showLink(s, clock(s.time))).join('') || '<span class="meta">No more shows this day</span>';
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

  const canvases = [...app.querySelectorAll('canvas')];
  canvases.forEach((c) => drawArt(c, c.dataset.art, 8));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const visible = new Set();
  const seen = new IntersectionObserver((list) => list.forEach((x) => (x.isIntersecting ? visible.add(x.target) : visible.delete(x.target))));
  canvases.forEach((c) => seen.observe(c));
  let last = 0;
  let id = requestAnimationFrame(function tick(ms) {
    id = requestAnimationFrame(tick);
    if (ms - last < 40) return;
    last = ms;
    visible.forEach((c) => drawArt(c, c.dataset.art, 8 + ms / 1000));
  });
  return () => { cancelAnimationFrame(id); seen.disconnect(); };
}
