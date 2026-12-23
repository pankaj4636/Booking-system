import { EKANA, getSeats } from '../../shared/layouts.js';
import { Venue } from '../scene/venue.js';
import { esc, seatName } from '../util.js';

export function groundPreview(app) {
  const seats = getSeats('cricket');
  const stands = new Map();
  for (const s of seats) {
    if (!stands.has(s.section)) stands.set(s.section, new Map());
    const rows = stands.get(s.section);
    if (!rows.has(s.row)) rows.set(s.row, []);
    rows.get(s.row).push(s);
  }
  let venue = null;
  let seat = null;
  let tier = null;
  let place = null;

  const group = (label, test) => `<optgroup label="${label}">${[...stands.keys()].filter(test).map((n) => `<option>${esc(n)}</option>`).join('')}</optgroup>`;
  app.innerHTML = `<main class="book"><section class="stage"><canvas tabindex="0" aria-label="3D estimate of the stadium. Use the stand, row and seat menus to choose a seat without a mouse."></canvas>
      <div class="bar"><a href="#/" class="chip">Back</a><div><h1>${esc(EKANA.name)}</h1><p>${esc(EKANA.place)}. 3D estimate, not a photo</p></div></div>
      <div class="tip" hidden></div><div class="hud"></div></section>
    <aside><div class="scroll"><h2>See the match view</h2>
      <form class="sit"><label for="stand" class="wide">Stand<select id="stand">
          ${group('East and west, lower', (n) => n.startsWith('Lower'))}${group('East and west, upper', (n) => n.startsWith('Upper'))}
          ${group('Galleries', (n) => n.includes('Gallery'))}${group('Corporate boxes', (n) => n.includes('Box'))}</select></label>
        <label for="row">Row, A at the front<select id="row"></select></label><label for="num">Seat<select id="num"></select></label>
        <button class="button">Sit here</button></form>
      <dl class="facts"></dl>
      <div class="tiers">${EKANA.tiers.map((t) => `<button type="button" data-tier="${t.id}" aria-pressed="false"><i style="background:${t.color}"></i><span>${t.name}</span></button>`).join('')}</div>
      <h3>Published</h3><ul class="plain">${EKANA.published.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
      <h3>Estimated</h3><p>${esc(EKANA.estimated)}. Rows and seat numbers will not match a real ticket.</p>
      <h3>Sources</h3><p>${EKANA.links.map(([name, url]) => `<a href="${url}" target="_blank" rel="noopener">${esc(name)}</a>`).join(', ')}</p>
      </div><div class="total"><p class="note">Preview only. Not connected with the stadium, the BCCI or any team. No tickets are sold here.</p></div></aside></main>`;
  const $ = (s) => app.querySelector(s);
  const stand = $('#stand');
  const row = $('#row');
  const num = $('#num');

  const fillSeats = (want) => {
    const list = stands.get(stand.value).get(row.value);
    num.innerHTML = list.map((s) => `<option>${s.num}</option>`).join('');
    num.value = Math.min(want ?? Math.ceil(list.length / 2), list.length);
  };
  const fillRows = (want) => {
    const rows = [...stands.get(stand.value).keys()];
    row.innerHTML = rows.map((r) => `<option>${r}</option>`).join('');
    row.value = rows.includes(want) ? want : rows[Math.floor(rows.length / 2)];
  };
  function hud(mode) {
    $('.hud').innerHTML = mode === 'seat'
      ? `<div><b>${esc(seatName(seat))}</b><span>Drag to look around</span></div><button type="button" class="chip" data-go="stand">Other seats</button><button type="button" class="chip" data-go="all">Whole stadium</button>`
      : mode === 'section' ? `<div><b>${esc(place)}</b><span>Tap a seat to see its view</span></div><button type="button" class="chip" data-go="all">Whole stadium</button>`
        : '<div><span>Tap a stand to fly in</span></div>';
  }
  function sit(s) {
    seat = s;
    stand.value = s.section;
    fillRows(s.row);
    fillSeats(s.num);
    $('.facts').innerHTML = `<dt>To the middle of the pitch</dt><dd>about ${Math.round(Math.hypot(s.x, s.y + 1.3, s.z))} m</dd>
      <dt>Height above the field</dt><dd>about ${Math.round(s.y + 1.3)} m</dd>`;
    venue?.setSelected([s.id]);
    venue?.viewSeat(s.id);
  }

  stand.value = 'Lower Block 3';
  fillRows();
  fillSeats();
  stand.addEventListener('change', () => { fillRows(); fillSeats(); venue?.focusSection(stand.value); });
  row.addEventListener('change', () => fillSeats());
  $('.sit').addEventListener('submit', (e) => {
    e.preventDefault();
    sit(stands.get(stand.value).get(row.value)[Number(num.value) - 1]);
  });
  $('.hud').addEventListener('click', (e) => {
    const go = e.target.closest('button')?.dataset.go;
    if (go === 'all') venue?.overview();
    if (go === 'stand') venue?.focusSection(seat.section);
  });
  $('.tiers').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    tier = tier === b.dataset.tier ? null : b.dataset.tier;
    app.querySelectorAll('[data-tier]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.tier === tier));
    venue?.setTier(tier);
  });

  try {
    let mode = 'overview';
    venue = new Venue($('canvas'), {
      kind: 'cricket', seats, tiers: EKANA.tiers, eventId: 'cricket', taken: new Set(),
      people: new Set(seats.filter((s, i) => (i * 7919) % 100 < 86).map((s) => s.id)),
      onSection: (name) => { stand.value = name; fillRows(); fillSeats(); venue.focusSection(name); },
      onSeat: sit,
      onHover(h) {
        const tip = $('.tip');
        tip.hidden = !h?.seat || !h.w;
        if (tip.hidden) return;
        tip.innerHTML = `<b>${esc(mode === 'overview' ? h.seat.section : seatName(h.seat))}</b>`;
        tip.style.transform = `translate(${Math.min(h.x + 16, h.w - 250)}px, ${Math.max(h.y - 50, 8)}px)`;
      },
      onMode(m, detail) { mode = m; if (m === 'section') place = detail; hud(m); },
    });
  } catch (error) {
    console.error(error);
    $('.stage').classList.add('flat');
    $('.hud').innerHTML = '<div><b>3D is not available in this browser</b></div>';
  }
  return () => venue?.dispose();
}
