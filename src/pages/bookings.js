import { api } from '../api.js';
import { header } from './home.js';

export function bookings(app) {
  app.innerHTML = `${header}<main class="wrap find"><h1>Find your booking</h1>
    <form><label for="ref">Booking reference<input id="ref" required maxlength="8" autocomplete="off" spellcheck="false"></label>
    <label for="mail">Email<input id="mail" type="email" required autocomplete="email"></label>
    <p class="error" role="alert"></p><button class="button">Open ticket</button></form></main>`;
  const form = app.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const error = form.querySelector('.error');
    error.textContent = '';
    try {
      const b = await api.find(form.querySelector('#ref').value, form.querySelector('#mail').value);
      sessionStorage.setItem(`ticket-${b.ref}`, JSON.stringify(b));
      location.hash = `#/ticket/${b.ref}`;
    } catch (err) {
      error.textContent = err.message;
    }
  });
}
