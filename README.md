# Sightline: 3D seat booking

Book concert and cinema seats in 3D, and see the view from your seat before you pay.

![Landing page](docs/home.jpg)

| Concert | Cinema |
| --- | --- |
| ![Stadium overview](docs/concert.jpg) | ![Screening room](docs/cinema.jpg) |
| ![View from a floor seat](docs/concert-seat-view.jpg) | ![View from a recliner](docs/cinema-seat-view.jpg) |

## Run it

Needs Node 22.13 or newer.

```bash
npm install
npm run build
npm start        # http://localhost:3000
```

For development with live reload, run `npm run dev` and open the address Vite prints. Run the tests with `npm test`.

## What it does

- **Landing page:** scroll to fly from above the stadium down into a seat, live in 3D. Browsers without WebGL, data saver and reduced motion get a still image.
- **Concerts:** a stadium with about 9,300 seats. Tap a section to fly in, then tap a seat to see the stage from it.
- **Movies:** a 96-seat screening room with leather recliners. Tap a seat to sit in it; the house lights go down and the film starts.
- **Ekana Cricket Stadium, Lucknow:** about 50,000 seats with the ground's published block names. Tap a stand, then a seat, to watch a floodlit match from it. Preview only.
- **Real halls:** seat-view previews of the INOX IMAX at Phoenix Palassio and a PVR LUXE hall at Lulu Mall, Lucknow. Seat totals are published figures; the row plans are estimates. Preview only, with no checkout.
- **Best seats:** picks the best free seats together. It also works without a mouse or WebGL.
- **Seat holds:** seats are held for 8 minutes at checkout. A seat cannot be sold twice: the database key on show and seat prevents it.
- **Live updates:** seats taken by someone else change colour straight away.
- **Tickets:** QR code, print, lookup by reference and email, and cancellation.

## How it is laid out

| Path | Contents |
| --- | --- |
| `shared/layouts.js` | Every seat's position and tier, used by the server and the browser |
| `server/catalog.js` | Events, show times and prices |
| `server/store.js` | Holds, bookings and cancellations (SQLite) |
| `server/app.js` | HTTP API and live stream |
| `src/scene/` | Three.js stadium, screening room and camera |
| `src/art.js` | Poster and screen art, drawn in code |
| `src/pages/` | Listing, booking, ticket and lookup pages |

## Correct the Ekana model

The field size, block names and total capacity are published; rows, seats per block, block order and heights are estimates. They all live in `EKANA` and `ekana()` in `shared/layouts.js`.

![Night match at Ekana](public/ekana.jpg)

## Add or correct a hall

Edit `HALLS` in `shared/layouts.js`: rows, seats per row, spacing, slope, and room and screen size, all in metres. A hall with a `name` appears on the home page. Move anything you have confirmed from `estimated` to `published`.

## API

| Method | Path | Body |
| --- | --- | --- |
| GET | `/api/events` | |
| GET | `/api/shows/:id` | |
| GET | `/api/shows/:id/live` | server-sent events |
| POST | `/api/shows/:id/holds` | `{ seats }` |
| DELETE | `/api/holds/:id` | |
| POST | `/api/bookings` | `{ holdId, name, email }` |
| POST | `/api/bookings/find` | `{ ref, email }` |
| POST | `/api/bookings/cancel` | `{ ref, email }` |

## Settings

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Server port |
| `DB_FILE` | `data/bookings.db` | Database file |
| `SAMPLE_OCCUPANCY` | `0.35` | Share of seats shown as already sold. Set to `0` for real use |

## Before real use

- **Payments are not connected.** Checkout confirms without charging. Verify the payment in `book()` in `server/store.js`, where the comment marks the place.
- Tickets are not emailed yet.
- Add rate limiting in front of the API.
- The artists, films and venues are fictional. Replace them in `server/catalog.js`.
