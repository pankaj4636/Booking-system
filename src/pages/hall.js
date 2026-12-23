import { HALLS, hallSeats } from '../../shared/layouts.js';
import { Venue } from '../scene/venue.js';
import { esc, seatName } from '../util.js';

const EYE = 1.3;

export function hallPreview(app, id) {
  const hall = Object.hasOwn(HALLS, id) && HALLS[id].name ? HALLS[id] : null;
  if (!hall) throw new Error('There is no preview for that hall.');
  const seats = hallSeats(hall);
  const { screen } = hall;
  let venue = null;
  let seat = null;

  app.innerHTML = `<main class="book"><section class="stage"><canvas tabindex="0" aria-label="3D estimate of the hall. Use the row and seat menus to choose a seat without a mouse."></canvas>
      <div class="bar"><a href="#/" class="chip">Back</a><div><h1>${esc(hall.place)}</h1><p>${esc(hall.name)}. 3D estimate, not a photo</p></div></div>
      <div class="tip" hidden></div><div class="hud"></div></section>
    <aside><div class="scroll"><h2>See the view</h2>
      <form class="sit"><label for="row">Row, A at the front<select id="row">${Array.from({ length: hall.rows }, (_, i) => `<option>${String.fromCharCode(65 + i)}</option>`).join('')}</select></label>
        <label for="num">Seat<select id="num">${Array.from({ length: hall.perRow }, (_, i) => `<option>${i + 1}</option>`).join('')}</select></label>
        <button class="button">Sit here</button></form>
      <dl class="facts"></dl>
      <h3>Published</h3><ul class="plain">${hall.published.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
      <h3>Estimated</h3><p>${esc(hall.estimated)}. Row letters may not match the real hall.</p>
      <h3>Sources</h3><p>${hall.links.map(([name, url]) => `<a href="${url}" target="_blank" rel="noopener">${esc(name)}</a>`).join(', ')}</p>
      </div><div class="total"><p class="note">Preview only. Not connected with PVR INOX or the mall. Book real tickets with the cinema.</p></div></aside></main>`;
  const $ = (s) => app.querySelector(s);
  const row = $('#row');
  const num = $('#num');

  function hud(inSeat) {
    $('.hud').innerHTML = inSeat
      ? `<div><b>${esc(seatName(seat))}</b><span>Drag to look around</span></div><button type="button" class="chip">Whole hall</button>`
      : '<div><span>Tap a seat to see its view</span></div>';
  }
  function sit(s) {
    seat = s;
    row.value = s.row;
    num.value = s.num;
    const away = s.z - screen.z;
    const left = Math.atan2(screen.x - screen.width / 2 - s.x, away);
    const right = Math.atan2(screen.x + screen.width / 2 - s.x, away);
    const metres = Math.hypot(s.x, s.y + EYE - screen.y, away);
    $('.facts').innerHTML = `<dt>Distance to screen</dt><dd>about ${Math.round(metres)} m</dd>
      <dt>Screen fills</dt><dd>about ${Math.round(((right - left) * 180) / Math.PI)}° of your view</dd>`;
    venue?.setSelected([s.id]);
    venue?.viewSeat(s.id);
  }

  row.value = String.fromCharCode(65 + Math.floor(hall.rows * 0.62));
  num.value = Math.ceil(hall.perRow / 2);
  $('.sit').addEventListener('submit', (e) => {
    e.preventDefault();
    sit(seats.find((s) => s.row === row.value && s.num === Number(num.value)));
  });
  $('.hud').addEventListener('click', (e) => { if (e.target.closest('button')) venue?.overview(); });

  try {
    venue = new Venue($('canvas'), {
      kind: 'movie', hall, seats, tiers: [{ id: 'hall', color: '#ff6a3d' }], eventId: 'tiger-hour', taken: new Set(),
      onSection() {}, onSeat: sit,
      onHover(h) {
        const tip = $('.tip');
        tip.hidden = !h?.seat || !h.w;
        if (tip.hidden) return;
        tip.innerHTML = `<b>${esc(seatName(h.seat))}</b>`;
        tip.style.transform = `translate(${Math.min(h.x + 16, h.w - 170)}px, ${Math.max(h.y - 50, 8)}px)`;
      },
      onMode: (mode) => hud(mode === 'seat'),
    });
  } catch (error) {
    console.error(error);
    $('.stage').classList.add('flat');
    $('.hud').innerHTML = '<div><b>3D is not available in this browser</b></div>';
  }
  return () => venue?.dispose();
}
