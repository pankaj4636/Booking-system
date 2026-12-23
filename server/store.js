import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { EventEmitter } from 'node:events';
import { getSeats, LAYOUTS } from '../shared/layouts.js';
import { findShow } from './catalog.js';

export const MAX_SEATS = 8;
export const FEE_PER_SEAT = 30;

export class BookingError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

// Stable 0..1 number for a string, for the sample "already sold" seats.
function hash01(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function createStore({ file = ':memory:', holdMs = 8 * 60000, occupancy = 0.35, now = Date.now } = {}) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS bookings (
      ref TEXT PRIMARY KEY, show_id TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL,
      amount INTEGER NOT NULL, details TEXT NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL
    );
    -- The primary key is what makes double booking impossible.
    CREATE TABLE IF NOT EXISTS seats (
      show_id TEXT NOT NULL, seat_id TEXT NOT NULL,
      hold_id TEXT, expires_at INTEGER,
      booking_ref TEXT REFERENCES bookings(ref),
      PRIMARY KEY (show_id, seat_id)
    );
    CREATE INDEX IF NOT EXISTS seats_hold ON seats(hold_id);
  `);

  const q = {
    expired: db.prepare('SELECT show_id, seat_id FROM seats WHERE booking_ref IS NULL AND expires_at <= ?'),
    dropExpired: db.prepare('DELETE FROM seats WHERE booking_ref IS NULL AND expires_at <= ?'),
    byShow: db.prepare('SELECT seat_id FROM seats WHERE show_id = ?'),
    insert: db.prepare('INSERT OR IGNORE INTO seats (show_id, seat_id, hold_id, expires_at) VALUES (?, ?, ?, ?)'),
    byHold: db.prepare('SELECT show_id, seat_id, expires_at FROM seats WHERE hold_id = ? AND booking_ref IS NULL'),
    dropHold: db.prepare('DELETE FROM seats WHERE hold_id = ? AND booking_ref IS NULL'),
    confirm: db.prepare('UPDATE seats SET booking_ref = ?, hold_id = NULL, expires_at = NULL WHERE hold_id = ?'),
    addBooking: db.prepare('INSERT INTO bookings VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    booking: db.prepare('SELECT * FROM bookings WHERE ref = ? AND email = ?'),
    cancel: db.prepare("UPDATE bookings SET status = 'cancelled' WHERE ref = ?"),
    bookedSeats: db.prepare('SELECT seat_id FROM seats WHERE booking_ref = ?'),
    dropBooked: db.prepare('DELETE FROM seats WHERE booking_ref = ?'),
  };

  const changes = new EventEmitter();
  changes.setMaxListeners(0);
  const announce = (showId, seats, taken) => {
    if (seats.length) changes.emit(showId, { seats, taken });
  };

  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function sweep() {
    const t = now();
    const gone = q.expired.all(t);
    if (!gone.length) return;
    q.dropExpired.run(t);
    for (const [showId, rows] of Object.entries(Object.groupBy(gone, (r) => r.show_id))) {
      announce(showId, rows.map((r) => r.seat_id), false);
    }
  }

  function requireShow(showId) {
    const found = findShow(showId, now());
    if (!found) throw new BookingError(404, 'This show is no longer on sale.');
    return found;
  }

  const sampleSold = (showId, seatId) => hash01(`${showId}/${seatId}`) < occupancy;

  function price(event, seatIds) {
    const wanted = new Set(seatIds);
    const seats = getSeats(event.kind).filter((s) => wanted.has(s.id));
    if (!seats.length || seats.length !== seatIds.length) {
      throw new BookingError(400, 'One of those seats does not exist.');
    }
    const lines = seats.map((s) => ({
      id: s.id, section: s.section, row: s.row, num: s.num,
      tier: LAYOUTS[event.kind].tiers.find((t) => t.id === s.tier).name,
      price: event.prices[s.tier],
    }));
    const subtotal = lines.reduce((sum, l) => sum + l.price, 0);
    const fee = FEE_PER_SEAT * lines.length;
    return { lines, subtotal, fee, total: subtotal + fee };
  }

  function takenSeats(showId) {
    sweep();
    const { event } = requireShow(showId);
    const taken = new Set(q.byShow.all(showId).map((r) => r.seat_id));
    for (const s of getSeats(event.kind)) if (sampleSold(showId, s.id)) taken.add(s.id);
    return [...taken];
  }

  function hold(showId, seatIds) {
    sweep();
    const { event } = requireShow(showId);
    if (!Array.isArray(seatIds) || !seatIds.length || seatIds.some((s) => typeof s !== 'string')) {
      throw new BookingError(400, 'Choose at least one seat.');
    }
    const ids = [...new Set(seatIds)];
    if (ids.length > MAX_SEATS) throw new BookingError(400, `You can book up to ${MAX_SEATS} seats at once.`);
    const quote = price(event, ids);
    const holdId = randomUUID();
    const expiresAt = now() + holdMs;
    transaction(() => {
      const lost = ids.filter((id) => sampleSold(showId, id)
        || q.insert.run(showId, id, holdId, expiresAt).changes === 0);
      if (lost.length) throw new BookingError(409, 'Someone just took one of those seats. Pick another.', { seats: lost });
    });
    announce(showId, ids, true);
    return { holdId, expiresAt, expiresIn: holdMs, ...quote };
  }

  function release(holdId) {
    const rows = q.byHold.all(String(holdId));
    q.dropHold.run(String(holdId));
    if (rows.length) announce(rows[0].show_id, rows.map((r) => r.seat_id), false);
  }

  function book({ holdId, name, email }) {
    sweep();
    const cleanName = String(name ?? '').trim();
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    if (cleanName.length < 2 || cleanName.length > 80) throw new BookingError(400, 'Enter your name.');
    if (cleanEmail.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new BookingError(400, 'Enter a valid email address.');
    }
    const rows = q.byHold.all(String(holdId ?? ''));
    if (!rows.length) throw new BookingError(410, 'Your seat hold ran out. Choose your seats again.');
    const showId = rows[0].show_id;
    const { event, show } = requireShow(showId);
    const quote = price(event, rows.map((r) => r.seat_id));
    // A real payment gateway would be verified here, before the booking is written.
    const ref = Array.from(randomBytes(8), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
    const details = {
      eventId: event.id, kind: event.kind, title: event.title, venue: event.venue,
      date: show.date, time: show.time, startsAt: show.startsAt, ...quote,
    };
    transaction(() => {
      q.addBooking.run(ref, showId, cleanName, cleanEmail, quote.total, JSON.stringify(details), 'confirmed', now());
      q.confirm.run(ref, holdId);
    });
    return find(ref, cleanEmail);
  }

  function find(ref, email) {
    const row = q.booking.get(String(ref).trim().toUpperCase(), String(email ?? '').trim().toLowerCase());
    if (!row) throw new BookingError(404, 'No booking matches that reference and email.');
    return { ref: row.ref, showId: row.show_id, name: row.name, email: row.email, status: row.status, ...JSON.parse(row.details) };
  }

  function cancel(ref, email) {
    const booking = find(ref, email);
    if (booking.status === 'cancelled') return booking;
    if (booking.startsAt <= now()) throw new BookingError(400, 'This show has already started.');
    const seats = q.bookedSeats.all(booking.ref).map((r) => r.seat_id);
    transaction(() => {
      q.cancel.run(booking.ref);
      q.dropBooked.run(booking.ref);
    });
    announce(booking.showId, seats, false);
    return find(ref, email);
  }

  return { takenSeats, hold, release, book, find, cancel, sweep, changes, close: () => db.close() };
}
