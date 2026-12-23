import QRCode from 'qrcode';
import { api } from '../api.js';
import { drawArt } from '../art.js';
import { clock, esc, longDay, rupees, seatName, toast } from '../util.js';
import { header } from './home.js';

export async function ticket(app, ref) {
  let b = null;
  try { b = JSON.parse(sessionStorage.getItem(`ticket-${ref}`)); } catch { /* unreadable */ }
  if (!b) { location.replace('#/bookings'); return; }
  const cancelled = b.status === 'cancelled';
  app.innerHTML = `${header}<main class="wrap done"><h1>${cancelled ? 'Booking cancelled' : 'You are booked in'}</h1>
    <article class="ticket${cancelled ? ' void' : ''}"><canvas class="art" width="900" height="380" aria-hidden="true"></canvas>
      <div class="body"><h2>${esc(b.title)}</h2><p>${longDay(b.date)}, ${clock(b.time)}<br>${esc(b.venue)}</p>
        <ul>${b.lines.map((s) => `<li><b>${esc(seatName(s))}</b> ${esc(s.tier)}</li>`).join('')}</ul></div>
      <div class="stub"><canvas class="qr" role="img" aria-label="QR code for booking ${esc(b.ref)}"></canvas><b>${esc(b.ref)}</b><span>${esc(b.name)}</span><span>${rupees(b.total)}</span></div>
    </article>
    <p class="meta">Keep the reference and your email (${esc(b.email)}) to open this ticket again. Payment was not taken: this is a demo.</p>
    <div class="times"><button type="button" class="button" id="print">Print ticket</button>
      ${cancelled ? '' : '<button type="button" class="button quiet" id="cancel">Cancel booking</button>'}<a class="button quiet" href="#/">See what is on</a></div></main>`;
  drawArt(app.querySelector('.art'), b.eventId, 8);
  QRCode.toCanvas(app.querySelector('.qr'), `SIGHTLINE:${b.ref}`, { width: 148, margin: 1, color: { dark: '#1f0b0f', light: '#fbf3e6' } });
  app.querySelector('#print').addEventListener('click', () => print());
  const cancel = app.querySelector('#cancel');
  cancel?.addEventListener('click', async () => {
    if (!cancel.dataset.sure) {
      cancel.dataset.sure = 1;
      cancel.textContent = 'Really cancel these seats?';
      return;
    }
    cancel.disabled = true;
    try {
      const next = await api.cancel(b.ref, b.email);
      sessionStorage.setItem(`ticket-${b.ref}`, JSON.stringify(next));
      ticket(app, ref);
    } catch (error) {
      toast(error.message);
      cancel.disabled = false;
    }
  });
}
