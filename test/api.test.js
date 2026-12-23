import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';
import { createStore } from '../server/store.js';

test('live stream tells other viewers about holds and releases', async (t) => {
  const store = createStore({ occupancy: 0 });
  const server = createApp(store).listen(0);
  await new Promise((r) => server.once('listening', r));
  t.after(() => { server.closeAllConnections(); server.close(); store.close(); });
  const base = `http://localhost:${server.address().port}/api`;
  const send = (path, body, method = 'POST') => fetch(base + path, {
    method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
  });

  const events = await (await fetch(`${base}/events`)).json();
  const show = events.find((e) => e.kind === 'concert').shows.at(-1).id;
  const stream = (await fetch(`${base}/shows/${show}/live`)).body.pipeThrough(new TextDecoderStream()).getReader();
  const next = async () => JSON.parse((await stream.read()).value.replace('data: ', ''));

  const held = await (await send(`/shows/${show}/holds`, { seats: ['101-A-1'] })).json();
  assert.deepEqual(await next(), { seats: ['101-A-1'], taken: true });
  assert.equal((await send(`/shows/${show}/holds`, { seats: ['101-A-1'] })).status, 409);
  assert.equal((await send(`/holds/${held.holdId}`, null, 'DELETE')).status, 204);
  assert.deepEqual(await next(), { seats: ['101-A-1'], taken: false });

  assert.equal((await send('/bookings', { holdId: held.holdId, name: 'Asha', email: 'a@b.co' })).status, 410);
  assert.equal((await fetch(`${base}/shows/unknown`)).status, 404);
});
