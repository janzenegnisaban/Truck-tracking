const path = require("path");
const express = require("express");
const bcrypt = require("bcryptjs");
const { nanoid } = require("nanoid");

const db = require("./db");
const { requireAuth } = require("./auth");

const app = express();
app.use(express.json());

// ─── Serve static frontend ───────────────────────────────────────────────────
const ROOT = path.join(__dirname, "..");
app.use(express.static(ROOT, { index: "index.html" }));

// ─── Helpers ─────────────────────────────────────────────────────────────────
function truckRow(t) {
  return {
    id:         t.id,
    name:       t.name,
    plate:      t.plate,
    driverId:   t.driver_id   || null,
    driverName: t.driver_name || null,
    lat:        t.lat,
    lng:        t.lng,
    speed:      t.speed  || 0,
    heading:    t.heading || 0,
    status:     t.status,
    lastSeen:   t.last_seen,
  };
}

function driverRow(d) {
  return {
    id:         d.id,
    name:       d.name,
    phone:      d.phone      || "",
    truckId:    d.truck_id   || null,
    truckName:  d.truck_name || null,
    trackToken: d.track_token,
  };
}

function computeCounts(trucks) {
  const counts = { online: 0, moving: 0, idle: 0, offline: 0 };
  for (const t of trucks) {
    if (t.status === "moving") { counts.online++; counts.moving++; }
    else if (t.status === "idle") { counts.online++; counts.idle++; }
    else counts.offline++;
  }
  return counts;
}

// Determine truck status from last GPS point time + speed
function deriveStatus(speed, lastSeen) {
  if (!lastSeen || Date.now() - lastSeen > 5 * 60_000) return "offline";
  return (speed || 0) > 2 ? "moving" : "idle";
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

app.post("/api/login", (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: "Email and password required." });

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase().trim());
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const token = nanoid(40);
  db.prepare("INSERT INTO sessions (token, user_id) VALUES (?, ?)").run(token, user.id);

  const company = db.prepare("SELECT * FROM companies WHERE id = ?").get(user.company_id);
  return res.json({
    token,
    user:    { id: user.id, name: user.name, email: user.email },
    company: { id: company.id, name: company.name },
  });
});

app.post("/api/logout", requireAuth, (req, res) => {
  db.prepare("DELETE FROM sessions WHERE token = ?").run(req.session.token);
  res.json({ ok: true });
});

// ─── Me ──────────────────────────────────────────────────────────────────────

app.get("/api/me", requireAuth, (req, res) => {
  const user    = db.prepare("SELECT id, name, email FROM users WHERE id = ?").get(req.session.userId);
  const company = db.prepare("SELECT id, name FROM companies WHERE id = ?").get(req.session.companyId);
  const trucks  = db.prepare("SELECT status FROM trucks WHERE company_id = ?").all(req.session.companyId);
  const onlineCount = trucks.filter(t => t.status !== "offline").length;
  res.json({ user, company, onlineCount, truckCount: trucks.length });
});

// ─── Dashboard ───────────────────────────────────────────────────────────────

app.get("/api/dashboard", requireAuth, (req, res) => {
  const trucks = db.prepare(`
    SELECT t.*, d.name AS driver_name
    FROM trucks t LEFT JOIN drivers d ON d.id = t.driver_id
    WHERE t.company_id = ?
  `).all(req.session.companyId).map(truckRow);

  const alerts = db.prepare(`
    SELECT * FROM alerts WHERE company_id = ? ORDER BY at DESC LIMIT 20
  `).all(req.session.companyId).map((a) => ({
    id: a.id,
    title: a.title,
    detail: a.detail,
    at: a.at,
    truckId: a.truck_id || null,
  }));

  res.json({ trucks, counts: computeCounts(trucks), alerts });
});

// ─── Trucks ───────────────────────────────────────────────────────────────────

app.get("/api/trucks", requireAuth, (req, res) => {
  const trucks = db.prepare(`
    SELECT t.*, d.name AS driver_name
    FROM trucks t LEFT JOIN drivers d ON d.id = t.driver_id
    WHERE t.company_id = ?
    ORDER BY t.name
  `).all(req.session.companyId).map(truckRow);
  res.json({ trucks });
});

app.post("/api/trucks", requireAuth, (req, res) => {
  const { name, plate, driverId } = req.body || {};
  if (!name || !plate) return res.status(400).json({ error: "Name and plate are required." });

  const id = nanoid();
  db.prepare(`
    INSERT INTO trucks (id, company_id, name, plate, driver_id, status)
    VALUES (?, ?, ?, ?, ?, 'offline')
  `).run(id, req.session.companyId, name.trim(), plate.trim().toUpperCase(), driverId || null);

  if (driverId) {
    db.prepare("UPDATE drivers SET truck_id = ? WHERE id = ? AND company_id = ?")
      .run(id, driverId, req.session.companyId);
  }

  const truck = db.prepare(`
    SELECT t.*, d.name AS driver_name FROM trucks t LEFT JOIN drivers d ON d.id = t.driver_id WHERE t.id = ?
  `).get(id);
  res.status(201).json({ truck: truckRow(truck) });
});

app.get("/api/trucks/:id", requireAuth, (req, res) => {
  const truck = db.prepare(`
    SELECT t.*, d.name AS driver_name FROM trucks t LEFT JOIN drivers d ON d.id = t.driver_id
    WHERE t.id = ? AND t.company_id = ?
  `).get(req.params.id, req.session.companyId);
  if (!truck) return res.status(404).json({ error: "Truck not found." });

  const positions = db.prepare(`
    SELECT lat, lng, speed, heading, at FROM positions WHERE truck_id = ? ORDER BY at DESC LIMIT 120
  `).all(req.params.id).reverse();

  res.json({ truck: truckRow(truck), positions });
});

app.patch("/api/trucks/:id", requireAuth, (req, res) => {
  const existing = db.prepare("SELECT * FROM trucks WHERE id = ? AND company_id = ?")
    .get(req.params.id, req.session.companyId);
  if (!existing) return res.status(404).json({ error: "Truck not found." });

  const name     = (req.body.name     || existing.name).trim();
  const plate    = (req.body.plate    || existing.plate).trim().toUpperCase();
  const driverId = "driverId" in req.body ? (req.body.driverId || null) : existing.driver_id;

  // Unlink old driver if changing assignment
  if (existing.driver_id && existing.driver_id !== driverId) {
    db.prepare("UPDATE drivers SET truck_id = NULL WHERE id = ? AND company_id = ?")
      .run(existing.driver_id, req.session.companyId);
  }

  db.prepare("UPDATE trucks SET name = ?, plate = ?, driver_id = ? WHERE id = ?")
    .run(name, plate, driverId, req.params.id);

  if (driverId) {
    db.prepare("UPDATE drivers SET truck_id = ? WHERE id = ? AND company_id = ?")
      .run(req.params.id, driverId, req.session.companyId);
  }

  const truck = db.prepare(`
    SELECT t.*, d.name AS driver_name FROM trucks t LEFT JOIN drivers d ON d.id = t.driver_id WHERE t.id = ?
  `).get(req.params.id);
  res.json({ truck: truckRow(truck) });
});

// ─── Drivers ─────────────────────────────────────────────────────────────────

app.get("/api/drivers", requireAuth, (req, res) => {
  const drivers = db.prepare(`
    SELECT d.*, t.name AS truck_name
    FROM drivers d LEFT JOIN trucks t ON t.id = d.truck_id
    WHERE d.company_id = ?
    ORDER BY d.name
  `).all(req.session.companyId).map(driverRow);
  res.json({ drivers });
});

app.post("/api/drivers", requireAuth, (req, res) => {
  const { name, phone, truckId } = req.body || {};
  if (!name) return res.status(400).json({ error: "Name is required." });

  const id = nanoid();
  const trackToken = nanoid(20);
  db.prepare(`
    INSERT INTO drivers (id, company_id, name, phone, truck_id, track_token)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, req.session.companyId, name.trim(), phone ? phone.trim() : null, truckId || null, trackToken);

  if (truckId) {
    db.prepare("UPDATE trucks SET driver_id = ? WHERE id = ? AND company_id = ?")
      .run(id, truckId, req.session.companyId);
  }

  const driver = db.prepare(`
    SELECT d.*, t.name AS truck_name FROM drivers d LEFT JOIN trucks t ON t.id = d.truck_id WHERE d.id = ?
  `).get(id);
  res.status(201).json({ driver: driverRow(driver) });
});

app.patch("/api/drivers/:id", requireAuth, (req, res) => {
  const existing = db.prepare("SELECT * FROM drivers WHERE id = ? AND company_id = ?")
    .get(req.params.id, req.session.companyId);
  if (!existing) return res.status(404).json({ error: "Driver not found." });

  const name    = (req.body.name || existing.name).trim();
  const phone   = "phone" in req.body ? (req.body.phone ? req.body.phone.trim() : null) : existing.phone;
  const truckId = "truckId" in req.body ? (req.body.truckId || null) : existing.truck_id;

  if (existing.truck_id && existing.truck_id !== truckId) {
    db.prepare("UPDATE trucks SET driver_id = NULL WHERE id = ? AND company_id = ?")
      .run(existing.truck_id, req.session.companyId);
  }

  db.prepare("UPDATE drivers SET name = ?, phone = ?, truck_id = ? WHERE id = ?")
    .run(name, phone, truckId, req.params.id);

  if (truckId) {
    db.prepare("UPDATE trucks SET driver_id = ? WHERE id = ? AND company_id = ?")
      .run(req.params.id, truckId, req.session.companyId);
  }

  const driver = db.prepare(`
    SELECT d.*, t.name AS truck_name FROM drivers d LEFT JOIN trucks t ON t.id = d.truck_id WHERE d.id = ?
  `).get(req.params.id);
  res.json({ driver: driverRow(driver) });
});

// ─── Alerts ──────────────────────────────────────────────────────────────────

app.get("/api/alerts", requireAuth, (req, res) => {
  const alerts = db.prepare(`
    SELECT a.*, t.name AS truck_name
    FROM alerts a LEFT JOIN trucks t ON t.id = a.truck_id
    WHERE a.company_id = ?
    ORDER BY a.at DESC
    LIMIT 50
  `).all(req.session.companyId).map((a) => ({
    id: a.id,
    title: a.title,
    detail: a.detail,
    at: a.at,
    truckId: a.truck_id || null,
    truckName: a.truck_name || null,
  }));
  res.json({ alerts });
});

// ─── Settings ────────────────────────────────────────────────────────────────

app.patch("/api/settings", requireAuth, (req, res) => {
  const { name, ownerName } = req.body || {};
  if (name) {
    db.prepare("UPDATE companies SET name = ? WHERE id = ?")
      .run(name.trim(), req.session.companyId);
  }
  if (ownerName) {
    db.prepare("UPDATE users SET name = ? WHERE id = ?")
      .run(ownerName.trim(), req.session.userId);
  }
  const user    = db.prepare("SELECT id, name, email FROM users WHERE id = ?").get(req.session.userId);
  const company = db.prepare("SELECT id, name FROM companies WHERE id = ?").get(req.session.companyId);
  res.json({ user, company });
});

// ─── Driver GPS endpoints (no auth — uses track token) ────────────────────────

app.get("/api/driver/session", (req, res) => {
  const { t } = req.query;
  if (!t) return res.status(400).json({ error: "Missing token." });

  const driver = db.prepare("SELECT * FROM drivers WHERE track_token = ?").get(t);
  if (!driver) return res.status(404).json({ error: "Invalid or expired link." });

  const company = db.prepare("SELECT id, name FROM companies WHERE id = ?").get(driver.company_id);
  const truck   = driver.truck_id
    ? db.prepare("SELECT id, name, plate FROM trucks WHERE id = ?").get(driver.truck_id)
    : null;

  res.json({
    company,
    driver: { id: driver.id, name: driver.name },
    truck,
  });
});

app.post("/api/location", (req, res) => {
  const { token, lat, lng, speed, heading } = req.body || {};
  if (!token || lat == null || lng == null) {
    return res.status(400).json({ error: "token, lat, and lng are required." });
  }

  const driver = db.prepare("SELECT * FROM drivers WHERE track_token = ?").get(token);
  if (!driver || !driver.truck_id) return res.status(404).json({ error: "Invalid token or no truck assigned." });

  const now    = Date.now();
  const spd    = Number(speed)   || 0;
  const hdg    = Number(heading) || 0;
  const status = deriveStatus(spd, now);

  db.prepare(`
    UPDATE trucks SET lat = ?, lng = ?, speed = ?, heading = ?, status = ?, last_seen = ?
    WHERE id = ?
  `).run(lat, lng, spd, hdg, status, now, driver.truck_id);

  db.prepare(`
    INSERT INTO positions (truck_id, lat, lng, speed, heading, at) VALUES (?, ?, ?, ?, ?, ?)
  `).run(driver.truck_id, lat, lng, spd, hdg, now);

  // Keep only the last 500 positions per truck
  db.prepare(`
    DELETE FROM positions WHERE truck_id = ? AND id NOT IN (
      SELECT id FROM positions WHERE truck_id = ? ORDER BY at DESC LIMIT 500
    )
  `).run(driver.truck_id, driver.truck_id);

  res.json({ ok: true });
});

app.post("/api/driver/event", (req, res) => {
  const { token, type } = req.body || {};
  if (!token) return res.status(400).json({ error: "Missing token." });

  const driver = db.prepare("SELECT * FROM drivers WHERE track_token = ?").get(token);
  if (!driver) return res.status(404).json({ error: "Invalid token." });

  if (type === "gps_denied") {
    const truck = driver.truck_id
      ? db.prepare("SELECT name FROM trucks WHERE id = ?").get(driver.truck_id)
      : null;
    db.prepare(`
      INSERT INTO alerts (company_id, truck_id, title, detail, at) VALUES (?, ?, ?, ?, ?)
    `).run(
      driver.company_id,
      driver.truck_id || null,
      "GPS denied",
      `${driver.name}${truck ? " (" + truck.name + ")" : ""} denied location permission.`,
      Date.now()
    );
  }
  res.json({ ok: true });
});

app.post("/api/driver/stop", (req, res) => {
  const { token } = req.body || {};
  if (!token) return res.status(400).json({ error: "Missing token." });

  const driver = db.prepare("SELECT * FROM drivers WHERE track_token = ?").get(token);
  if (driver && driver.truck_id) {
    db.prepare("UPDATE trucks SET status = 'offline' WHERE id = ?").run(driver.truck_id);
    db.prepare(`
      INSERT INTO alerts (company_id, truck_id, title, detail, at) VALUES (?, ?, ?, ?, ?)
    `).run(
      driver.company_id,
      driver.truck_id,
      "Driver stopped tracking",
      `${driver.name} stopped sharing location.`,
      Date.now()
    );
  }
  res.json({ ok: true });
});

// ─── Mark trucks offline if no GPS in 5 min (runs every 60s) ─────────────────
setInterval(() => {
  const cutoff = Date.now() - 5 * 60_000;
  db.prepare(`
    UPDATE trucks SET status = 'offline'
    WHERE status != 'offline' AND (last_seen IS NULL OR last_seen < ?)
  `).run(cutoff);
}, 60_000);

// ─── SPA fallback for app/* and driver/* ─────────────────────────────────────
app.get("/app/*", (req, res) => {
  res.sendFile(path.join(ROOT, req.path));
});
app.get("/driver/*", (req, res) => {
  res.sendFile(path.join(ROOT, req.path));
});

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`FleetTrack running → http://localhost:${PORT}`);
});
