import '@fontsource-variable/big-shoulders';
import '@fontsource-variable/instrument-sans';
import './style.css';
import { home } from './pages/home.js';
import { bookings } from './pages/bookings.js';
import { ticket } from './pages/ticket.js';
import { toast } from './util.js';

const app = document.getElementById('app');
let leave = null;
let turn = 0;

async function route() {
  const mine = ++turn;
  leave?.();
  leave = null;
  const [, page, id] = location.hash.split('/');
  document.body.dataset.page = page || 'home';
  scrollTo(0, 0);
  try {
    let done;
    if (page === 'show' && id) {
      app.innerHTML = '<p class="loading">Opening the venue</p>';
      const { booking } = await import('./pages/booking.js');
      if (mine !== turn) return;
      done = await booking(app, decodeURIComponent(id), () => mine === turn);
    } else if (page === 'hall' && id) {
      app.innerHTML = '<p class="loading">Opening the hall</p>';
      const { hallPreview } = await import('./pages/hall.js');
      if (mine !== turn) return;
      done = hallPreview(app, decodeURIComponent(id));
    } else if (page === 'ground' && id === 'ekana') {
      app.innerHTML = '<p class="loading">Opening the stadium</p>';
      const { groundPreview } = await import('./pages/ground.js');
      if (mine !== turn) return;
      done = groundPreview(app);
    } else if (page === 'ticket' && id) done = await ticket(app, decodeURIComponent(id));
    else if (page === 'bookings') done = bookings(app);
    else done = await home(app, () => mine === turn);
    if (mine === turn) leave = done;
    else done?.();
  } catch (error) {
    if (mine !== turn) return;
    app.innerHTML = '<main class="message"><h1>That page did not open</h1><p></p><a class="button" href="#/">See what is on</a></main>';
    app.querySelector('p').textContent = error.message;
  }
}

addEventListener('hashchange', route);
addEventListener('unhandledrejection', (e) => { if (e.reason?.status !== undefined) toast(e.reason.message); });
route();
