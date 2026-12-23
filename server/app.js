import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EVENTS, findShow, showsFor } from './catalog.js';
import { BookingError, FEE_PER_SEAT, MAX_SEATS } from './store.js';

export function createApp(store) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/events', (req, res) => {
    res.json(EVENTS.map(({ times, ...event }) => ({ ...event, shows: showsFor({ ...event, times }) })));
  });

  app.get('/api/shows/:id', (req, res) => {
    const taken = store.takenSeats(req.params.id);
    const { event, show } = findShow(req.params.id);
    res.json({ event, show, taken, maxSeats: MAX_SEATS, fee: FEE_PER_SEAT });
  });

  // Live seat changes, so two people looking at one show see each other's holds.
  app.get('/api/shows/:id/live', (req, res) => {
    if (!findShow(req.params.id)) throw new BookingError(404, 'This show is no longer on sale.');
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    const send = (change) => res.write(`data: ${JSON.stringify(change)}\n\n`);
    const beat = setInterval(() => res.write(': ping\n\n'), 25000);
    store.changes.on(req.params.id, send);
    req.on('close', () => {
      clearInterval(beat);
      store.changes.off(req.params.id, send);
    });
  });

  app.post('/api/shows/:id/holds', (req, res) => res.status(201).json(store.hold(req.params.id, req.body?.seats)));
  app.delete('/api/holds/:id', (req, res) => {
    store.release(req.params.id);
    res.status(204).end();
  });
  app.post('/api/bookings', (req, res) => res.status(201).json(store.book(req.body ?? {})));
  // POST, so the email never lands in a URL or an access log.
  app.post('/api/bookings/find', (req, res) => res.json(store.find(req.body?.ref, req.body?.email)));
  app.post('/api/bookings/cancel', (req, res) => res.json(store.cancel(req.body?.ref, req.body?.email)));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  const dist = fileURLToPath(new URL('../dist', import.meta.url));
  if (existsSync(dist)) app.use(express.static(dist));

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof BookingError) return res.status(error.status).json({ error: error.message, ...error.extra });
    if (error.status && error.status < 500) return res.status(error.status).json({ error: 'Bad request' });
    console.error(error);
    res.status(500).json({ error: 'Something went wrong on our side. Try again.' });
  });
  return app;
}
