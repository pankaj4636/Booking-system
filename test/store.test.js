import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../server/store.js';
import { EVENTS, showsFor } from '../server/catalog.js';
import { getSeats, HALLS, hallSeats } from '../shared/layouts.js';

const START = Date.UTC(2027, 0, 5, 3, 0);
function setup() {
  const clock = { t: START };
  const store = createStore({ occupancy: 0, holdMs: 1000, now: () => clock.t });
  const movie = EVENTS.find((e) => e.kind === 'movie');
  return { store, clock, movie, show: showsFor(movie, START)[0].id };
}
const person = { name: 'Asha Rao', email: 'Asha@Example.com' };

test('seat ids are unique in every venue', () => {
  for (const kind of ['concert', 'movie', 'cricket']) {
    const ids = getSeats(kind).map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('a held seat cannot be held twice, and a failed hold keeps nothing', () => {
  const { store, show } = setup();
  store.hold(show, ['Prime-F-9', 'Prime-F-10']);
  assert.throws(() => store.hold(show, ['Prime-F-8', 'Prime-F-9']), { status: 409 });
  assert.deepEqual(store.takenSeats(show).sort(), ['Prime-F-10', 'Prime-F-9']);
});

test('holds expire and free the seats', () => {
  const { store, show, clock } = setup();
  const { holdId } = store.hold(show, ['Prime-F-9']);
  clock.t += 1001;
  assert.deepEqual(store.takenSeats(show), []);
  assert.throws(() => store.book({ holdId, ...person }), { status: 410 });
});

test('booking is priced by the server and survives hold expiry', () => {
  const { store, show, clock, movie } = setup();
  const { holdId } = store.hold(show, ['Prime-F-9', 'Classic-A-1']);
  const booking = store.book({ holdId, ...person });
  assert.equal(booking.total, movie.prices.prime + movie.prices.classic + 60);
  clock.t += 5000;
  assert.equal(store.takenSeats(show).length, 2);
  assert.throws(() => store.book({ holdId, ...person }), { status: 410 });
});

test('lookup needs the matching email; cancelling frees the seats', () => {
  const { store, show } = setup();
  const { ref } = store.book({ holdId: store.hold(show, ['Prime-F-9']).holdId, ...person });
  assert.throws(() => store.find(ref, 'someone@else.com'), { status: 404 });
  assert.equal(store.cancel(ref, 'asha@example.com').status, 'cancelled');
  assert.deepEqual(store.takenSeats(show), []);
});

test('bad input is refused', () => {
  const { store, show } = setup();
  assert.throws(() => store.hold(show, []), { status: 400 });
  assert.throws(() => store.hold(show, ['Prime-Z-99']), { status: 400 });
  assert.throws(() => store.hold('nope', ['Prime-F-9']), { status: 404 });
  assert.throws(() => store.hold(show, Array.from({ length: 9 }, (_, i) => `Prime-F-${i + 1}`)), { status: 400 });
});

test('concert shows fall on Saturdays', () => {
  for (const s of showsFor(EVENTS[0], START)) assert.equal(new Date(`${s.date}T00:00Z`).getUTCDay(), 6);
});

test('the Lucknow previews match the published seat counts', () => {
  assert.equal(hallSeats(HALLS['palassio-imax']).length, 323);
  assert.equal(hallSeats(HALLS['lulu-luxe']).length, 48);
});

test('Ekana has its published blocks and roughly 50,000 seats', () => {
  const seats = getSeats('cricket');
  assert.ok(Math.abs(seats.length - 50000) < 500, String(seats.length));
  const names = new Set(seats.map((s) => s.section));
  for (const n of [1, 2, 3, 4, 5, 7, 8, 9, 10, 11]) assert.ok(names.has(`Lower Block ${n}`) && names.has(`Upper Block ${n}`));
  assert.ok(names.has('North Box 10') && names.has('South Box 22') && names.has('North Gallery Centre'));
});
