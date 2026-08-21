# FleetTrack

Real-time fleet/truck tracking web app for small logistics companies.  
**Office owners** get a live map dashboard. **Drivers** open a phone-friendly link that streams GPS — no app install needed.

---

## Features

- Live map with truck markers, clustering, and status badges (Moving / Idle / Offline)
- Driver GPS tracking via the browser Geolocation API (no hardware required)
- QR-code sharing of driver tracking links
- Truck and driver management (add / edit / assign)
- Alert feed (GPS denied, driver stopped, truck offline)
- Company settings (name, owner name)
- Auto-marks trucks offline after 5 minutes of silence

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Node.js + Express |
| Database | SQLite via `better-sqlite3` |
| Frontend | Vanilla HTML / CSS / JavaScript |
| Maps | Leaflet.js 1.9.4 |

---

## Quick Start

### Requirements

- Node.js ≥ 18

### 1 — Install

```bash
npm install
```

### 2 — Seed demo data

```bash
npm run seed
```

This creates `data/fleettrack.db` with a demo company, 4 trucks, 4 drivers, and sample positions.

### 3 — Run

```bash
npm start
```

Open **http://localhost:3000**

**Demo credentials**
- Email: `owner@pacifichaulage.com`
- Password: `demo123`

### Development (auto-restart on file change)

```bash
npm run dev
```

---

## Testing

```bash
npm test
```

Runs the SQLite name sync, then Playwright end-to-end suites against a local server (login, dashboard, trucks, drivers, alerts, settings, driver GPS page, and image size checks).

```bash
npm run optimize:images
```

Re-encodes `/img` JPEGs for the web (smaller file sizes, capped widths).

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Port to listen on |

---

## API Reference

All protected endpoints require `Authorization: Bearer <token>`.

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/login` | — | Login → `{ token, user, company }` |
| `POST` | `/api/logout` | ✓ | Invalidate session |
| `GET` | `/api/me` | ✓ | Current user, company, online count |
| `GET` | `/api/dashboard` | ✓ | KPIs, trucks, recent alerts |
| `GET` | `/api/trucks` | ✓ | All trucks |
| `POST` | `/api/trucks` | ✓ | Create truck |
| `GET` | `/api/trucks/:id` | ✓ | Truck detail + position trail |
| `PATCH` | `/api/trucks/:id` | ✓ | Update truck |
| `GET` | `/api/drivers` | ✓ | All drivers |
| `POST` | `/api/drivers` | ✓ | Create driver |
| `PATCH` | `/api/drivers/:id` | ✓ | Update driver |
| `GET` | `/api/alerts` | ✓ | Alert feed |
| `PATCH` | `/api/settings` | ✓ | Update company/owner name |
| `GET` | `/api/driver/session?t=TOKEN` | — | Validate driver token |
| `POST` | `/api/location` | — | Driver posts GPS point |
| `POST` | `/api/driver/event` | — | Driver reports event (gps_denied) |
| `POST` | `/api/driver/stop` | — | Driver stops tracking |

---

## Project Structure

```
├── server/
│   ├── index.js      # Express app + all API routes
│   ├── db.js         # SQLite schema + connection
│   ├── auth.js       # Bearer-token middleware
│   └── seed.js       # Demo data seeder
├── data/
│   └── fleettrack.db # SQLite database (auto-created)
├── app/              # Protected office dashboard pages
├── driver/           # Driver phone tracking page
├── js/               # Frontend JavaScript
├── css/              # Styles
├── img/              # Photos
├── index.html        # Landing page
└── login.html        # Owner login
```

---

## Production Notes

- Run behind a reverse proxy (Nginx/Caddy) with HTTPS — GPS and WakeLock APIs require a secure origin.
- Set `NODE_ENV=production` for Express to disable stack traces in errors.
- The SQLite database is single-file; back up `data/fleettrack.db` regularly.
