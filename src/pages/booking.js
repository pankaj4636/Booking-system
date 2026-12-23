import { api } from '../api.js';
import { bestSeats } from '../best.js';
import { Venue } from '../scene/venue.js';
import { clock, esc, longDay, rupees, seatName, toast } from '../util.js';
import { LAYOUTS, getSeats } from '../../shared/layouts.js';

export async function booking(app, showId, current) {
  const { event, show, taken: takenList, maxSeats, fee } = await api.show(showId);
  if (!current()) return;
  const { tiers } = LAYOUTS[event.kind];
  const cinema = event.kind === 'movie';
  const seats = getSeats(event.kind);
  const byId = new Map(seats.map((s) => [s.id, s]));
  const taken = new Set(takenList);
  let picked = [];
  let hold = null;
  let step = 'pick';
  let tier = null;
  let mode = 'overview';
  let place = null;
  let venue = null;
  let ticking = 0;
  let closed = false;

  app.innerHTML = `<main class="book">
    <section class="stage"><canvas tabindex="0" aria-label="3D view of the venue. Use Best seats in the panel to choose seats without a mouse."></canvas>
      <div class="bar"><a href="#/" class="chip">Back</a><div><h1>${esc(event.title)}</h1><p>${longDay(show.date)}, ${clock(show.time)}. ${esc(event.venue)}</p></div></div>
      <div class="tip" hidden></div>
      <div class="hud"></div>
    </section>
    <aside></aside></main>`;
  const $ = (s) => app.querySelector(s);
  const tip = $('.tip');
  const hud = $('.hud');
  const panel = $('aside');
  const free = (s) => !taken.has(s.id);

  // ---- panel ------------------------------------------------------------
  const lines = () => picked.map((id) => {
    const s = byId.get(id);
    return `<li><div><b>${esc(seatName(s))}</b><span>${tiers.find((t) => t.id === s.tier).name}, ${rupees(event.prices[s.tier])}</span></div>
      ${step === 'pick' ? `<button type="button" class="link" data-view="${id}">View</button><button type="button" class="x" data-drop="${id}" aria-label="Remove ${esc(seatName(s))}">×</button>` : ''}</li>`;
  }).join('');
  const sums = () => {
    const subtotal = picked.reduce((n, id) => n + event.prices[byId.get(id).tier], 0);
    return { subtotal, fees: fee * picked.length, total: subtotal + fee * picked.length };
  };

  function drawPanel() {
    const { subtotal, fees, total } = sums();
    if (step === 'details') {
      panel.innerHTML = `<div class="scroll"><h2>Your details</h2>
        <p class="timer">Seats held for <b></b></p><ul class="picked">${lines()}</ul>
        <form id="pay"><label for="name">Name<input id="name" autocomplete="name" required minlength="2" maxlength="80"></label>
        <label for="email">Email<input id="email" type="email" autocomplete="email" required maxlength="160"></label>
        <p class="error" role="alert"></p></form></div>
        <div class="total"><dl><dt>Tickets</dt><dd>${rupees(subtotal)}</dd><dt>Booking fee</dt><dd>${rupees(fees)}</dd><dt>Total</dt><dd>${rupees(total)}</dd></dl>
        <button class="button" form="pay">Confirm booking</button><button type="button" class="link" data-act="change">Change seats</button>
        <p class="note">Demo checkout. No payment is taken.</p></div>`;
      drawTimer();
      panel.querySelector('#name').focus({ preventScroll: true });
      return;
    }
    const counts = Object.fromEntries(tiers.map((t) => [t.id, 0]));
    seats.forEach((s) => { if (free(s)) counts[s.tier]++; });
    const count = panel.querySelector('#count')?.value ?? '2';
    panel.innerHTML = `<div class="scroll"><h2>Choose seats</h2>
      <div class="tiers">${tiers.map((t) => `<button type="button" data-tier="${t.id}" aria-pressed="${tier === t.id}">
        <i style="background:${t.color}"></i><span>${t.name}<small>${counts[t.id].toLocaleString('en-IN')} left</small></span><b>${rupees(event.prices[t.id])}</b></button>`).join('')}</div>
      <div class="best"><label for="count">Seats together<select id="count">${Array.from({ length: maxSeats }, (_, i) => `<option${String(i + 1) === count ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label>
        <button type="button" class="button quiet" data-act="best">Best seats</button></div>
      ${picked.length ? `<ul class="picked">${lines()}</ul>` : `<p class="hint">${cinema ? 'Tap any red recliner to see its view. Dark ones are taken.' : 'Tap a section to fly in, then tap a seat to see its view. Grey ones are taken.'}</p>`}</div>
      <div class="total"><dl><dt>${picked.length === 1 ? '1 seat' : `${picked.length} seats`}${picked.length ? ', with fee' : ''}</dt><dd>${rupees(total)}</dd></dl>
      <button type="button" class="button" data-act="hold"${picked.length ? '' : ' disabled'}>Continue</button></div>`;
  }

  function drawTimer() {
    const el = panel.querySelector('.timer b');
    if (!el || !hold) return;
    const left = Math.max(0, Math.ceil((hold.until - Date.now()) / 1000));
    el.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (!left) {
      hold = null;
      step = 'pick';
      picked = [];
      venue?.setSelected(picked);
      clearInterval(ticking);
      drawPanel();
      toast('Your seat hold ran out. Choose your seats again.');
    }
  }

  function drawHud() {
    if (mode === 'seat') {
      const s = byId.get(place);
      const on = picked.includes(place);
      hud.innerHTML = `<div><b>${esc(seatName(s))}</b><span>Drag to look around</span></div>
        <button type="button" class="chip" data-act="out">Other seats</button>
        ${step === 'pick' ? `<button type="button" class="chip${on ? '' : ' hot'}" data-toggle="${s.id}">${on ? 'Remove seat' : `Add for ${rupees(event.prices[s.tier])}`}</button>` : ''}`;
    } else if (mode === 'section') {
      const n = seats.filter((s) => s.section === place && free(s)).length;
      hud.innerHTML = `<div><b>${place[0] === 'F' ? `Floor block ${place.slice(1)}` : place[0] === 'B' ? place : `Section ${place}`}</b><span>${n} seats free</span></div>
        <button type="button" class="chip" data-act="whole">Whole venue</button>`;
    } else hud.innerHTML = '<div><span>Drag to turn, scroll or pinch to zoom</span></div>';
  }

  // ---- actions ----------------------------------------------------------
  const setPicked = (ids) => { picked = ids; venue?.setSelected(ids); drawPanel(); drawHud(); };
  function toggle(id) {
    if (step !== 'pick') return false;
    if (picked.includes(id)) { setPicked(picked.filter((p) => p !== id)); return false; }
    if (taken.has(id)) { toast('That seat is taken.'); return false; }
    if (picked.length >= maxSeats) { toast(`You can book up to ${maxSeats} seats at once.`); return false; }
    setPicked([...picked, id]);
    return true;
  }
  const out = () => {
    if (!venue) return;
    if (cinema || mode !== 'seat') venue.overview();
    else venue.focusSection(byId.get(place).section);
  };
  function endHold() {
    clearInterval(ticking);
    if (hold) api.release(hold.holdId).catch(() => {});
    hold = null;
  }

  const actions = {
    out, whole: () => venue?.overview(),
    best() {
      const count = Number(panel.querySelector('#count').value);
      const order = tier ? [tier] : cinema ? ['prime', 'recliner', 'classic'] : ['floor', 'lower', 'box', 'upper'];
      let run = null;
      for (const t of order) if ((run = bestSeats({ seats, taken, tier: t, count, kind: event.kind }))) break;
      if (!run) return toast(`No ${count} seats together there. Try fewer seats or another area.`);
      setPicked(run.map((s) => s.id));
      if (cinema) { if (mode === 'seat') venue?.overview(); } else venue?.focusSection(run[0].section);
    },
    async hold(button) {
      button.disabled = true;
      try {
        const held = await api.hold(showId, picked);
        if (closed) { api.release(held.holdId).catch(() => {}); return; }
        hold = { ...held, until: Date.now() + held.expiresIn };
        step = 'details';
        clearInterval(ticking);
        ticking = setInterval(drawTimer, 500);
        drawPanel();
        drawHud();
      } catch (error) {
        toast(error.message);
        if (error.seats) {
          error.seats.forEach((id) => taken.add(id));
          setPicked(picked.filter((id) => !taken.has(id)));
          venue?.refresh();
        } else button.disabled = false;
      }
    },
    change() { endHold(); step = 'pick'; drawPanel(); drawHud(); },
  };

  const onClick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.tier) { tier = tier === d.tier ? null : d.tier; venue?.setTier(tier); drawPanel(); panel.querySelector(`[data-tier="${d.tier}"]`).focus(); }
    else if (d.view) venue ? venue.viewSeat(d.view) : toast('The 3D view needs WebGL, which this browser has turned off.');
    else if (d.drop) setPicked(picked.filter((id) => id !== d.drop));
    else if (d.toggle) toggle(d.toggle);
    else if (d.act) actions[d.act](b);
  };
  hud.addEventListener('click', onClick);
  panel.addEventListener('click', onClick);
  panel.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = panel.querySelector('.button');
    const error = panel.querySelector('.error');
    button.disabled = true;
    error.textContent = '';
    try {
      const done = await api.book({ holdId: hold?.holdId, name: panel.querySelector('#name').value, email: panel.querySelector('#email').value });
      hold = null;
      try { sessionStorage.setItem(`ticket-${done.ref}`, JSON.stringify(done)); } catch { /* private mode */ }
      location.hash = `#/ticket/${done.ref}`;
    } catch (err) {
      error.textContent = err.message;
      button.disabled = false;
    }
  });

  drawPanel();
  drawHud();

  // ---- 3D ---------------------------------------------------------------
  try {
    venue = new Venue($('canvas'), {
      kind: event.kind, seats, tiers, eventId: event.id, taken,
      onSection: (name) => venue.focusSection(name),
      onSeat: (s) => { if (toggle(s.id)) venue.viewSeat(s.id); },
      onHover(h) {
        tip.hidden = !h?.seat || !h.w;
        if (tip.hidden) return;
        const s = h.seat;
        const whole = mode === 'overview' && !cinema;
        const name = whole ? (s.section[0] === 'F' ? `Floor block ${s.section.slice(1)}` : s.section[0] === 'B' ? s.section : `Section ${s.section}`) : seatName(s);
        tip.innerHTML = `<b>${esc(name)}</b>${!whole && taken.has(s.id) ? 'Taken' : rupees(event.prices[s.tier])}`;
        tip.style.transform = `translate(${Math.min(h.x + 16, h.w - 170)}px, ${Math.max(h.y - 60, 8)}px)`;
      },
      onMode(m, detail) { mode = m; place = detail; drawHud(); },
    });
  } catch (error) {
    console.error(error);
    $('.stage').classList.add('flat');
    hud.innerHTML = '<div><b>3D is not available in this browser</b><span>Use Best seats to choose instead.</span></div>';
  }

  const live = api.live(showId);
  live.onmessage = (m) => {
    const change = JSON.parse(m.data);
    const mine = new Set(hold ? picked : []);
    const lost = [];
    for (const id of change.seats) {
      if (mine.has(id)) continue;
      if (change.taken) { taken.add(id); if (step === 'pick' && picked.includes(id)) lost.push(id); } else taken.delete(id);
    }
    // Our own hold can be announced before its reply arrives, so wait a moment before treating it as lost.
    if (lost.length) setTimeout(() => {
      if (hold || closed) { if (hold) lost.forEach((id) => taken.delete(id)); return; }
      const gone = lost.filter((id) => taken.has(id) && picked.includes(id));
      if (gone.length) { setPicked(picked.filter((id) => !gone.includes(id))); toast('Someone just took one of your seats.'); }
    }, 700);
    venue?.refresh();
    if (step === 'pick') drawPanel();
  };

  const leavePage = () => endHold();
  addEventListener('pagehide', leavePage);
  return () => {
    closed = true;
    removeEventListener('pagehide', leavePage);
    endHold();
    live.close();
    venue?.dispose();
  };
}
