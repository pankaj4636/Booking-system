import { createApp } from './app.js';
import { createStore } from './store.js';

const store = createStore({
  file: process.env.DB_FILE ?? 'data/bookings.db',
  occupancy: Number(process.env.SAMPLE_OCCUPANCY ?? 0.35),
});
setInterval(store.sweep, 5000).unref();

const port = Number(process.env.PORT ?? 3000);
createApp(store).listen(port, (error) => {
  if (error) throw error;
  console.log(`Booking system running at http://localhost:${port}`);
});
