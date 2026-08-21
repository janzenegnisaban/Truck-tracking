/**
 * Seeds the database with a demo company, owner account, 4 trucks, and 4 drivers.
 * Run: node server/seed.js
 * Safe to run multiple times — skips insert if demo company already exists,
 * but always syncs demo names to match /js/photos.js.
 */
const db = require("./db");
const bcrypt = require("bcryptjs");
const { nanoid } = require("nanoid");

const companyId = "demo";

const truckSeeds = [
  { id: "truck-01", name: "Unit 04", plate: "PH-1234", lat: 14.5995, lng: 120.9842, speed: 52, heading: 85,  status: "moving"  },
  { id: "truck-02", name: "Unit 11", plate: "PH-5678", lat: 14.6500, lng: 121.0400, speed: 0,  heading: 0,   status: "idle"    },
  { id: "truck-03", name: "Unit 18", plate: "PH-9012", lat: 14.5400, lng: 120.9800, speed: 0,  heading: 0,   status: "offline" },
  { id: "truck-04", name: "Unit 22", plate: "PH-3456", lat: 14.6200, lng: 121.0800, speed: 38, heading: 210, status: "moving"  },
];

const driverSeeds = [
  { id: "driver-01", name: "Maria Santos", phone: "+63 912 111 2222", truckId: "truck-01" },
  { id: "driver-02", name: "Rico Delgado", phone: "+63 917 333 4444", truckId: "truck-02" },
  { id: "driver-03", name: "Jun Reyes",     phone: "+63 920 555 6666", truckId: "truck-03" },
  { id: "driver-04", name: "Liza Navarro",  phone: "+63 915 777 8888", truckId: "truck-04" },
];

function syncDemoNames() {
  const now = Date.now();
  const sync = db.transaction(() => {
    for (const t of truckSeeds) {
      db.prepare(`
        UPDATE trucks
        SET name = ?, status = ?, speed = ?, heading = ?, lat = ?, lng = ?, last_seen = ?
        WHERE id = ?
      `).run(
        t.name,
        t.status,
        t.speed,
        t.heading || 0,
        t.lat,
        t.lng,
        t.status === "offline" ? now - 900_000 : now,
        t.id
      );
    }
    for (const d of driverSeeds) {
      db.prepare("UPDATE drivers SET name = ? WHERE id = ?").run(d.name, d.id);
    }
    db.prepare(`
      UPDATE alerts SET detail = 'Unit 18 has not reported in 15 minutes.'
      WHERE company_id = ? AND title = 'Truck offline' AND detail LIKE '%18%'
    `).run(companyId);
    // Drop leftover QA trucks from automated tests
    const qaIds = db
      .prepare("SELECT id FROM trucks WHERE name LIKE 'Unit QA%' OR plate LIKE 'QA-%' OR plate = 'E2E-999'")
      .all()
      .map((r) => r.id);
    for (const id of qaIds) {
      db.prepare("DELETE FROM positions WHERE truck_id = ?").run(id);
      db.prepare("DELETE FROM alerts WHERE truck_id = ?").run(id);
      db.prepare("UPDATE drivers SET truck_id = NULL WHERE truck_id = ?").run(id);
      db.prepare("DELETE FROM trucks WHERE id = ?").run(id);
    }
  });
  sync();
}

const existing = db.prepare("SELECT id FROM companies WHERE id = ?").get(companyId);
if (existing) {
  syncDemoNames();
  console.log("Demo data already present — names synced for photos.");
  process.exit(0);
}

const ownerId = nanoid();
const passwordHash = bcrypt.hashSync("demo123", 10);

const insertCompany = db.prepare("INSERT INTO companies (id, name) VALUES (?, ?)");
const insertUser    = db.prepare("INSERT INTO users (id, company_id, name, email, password) VALUES (?, ?, ?, ?, ?)");
const insertTruck   = db.prepare(`
  INSERT INTO trucks (id, company_id, name, plate, driver_id, lat, lng, speed, status, last_seen)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertDriver  = db.prepare("INSERT INTO drivers (id, company_id, name, phone, truck_id, track_token) VALUES (?, ?, ?, ?, ?, ?)");
const insertPos     = db.prepare("INSERT INTO positions (truck_id, lat, lng, speed, heading, at) VALUES (?, ?, ?, ?, 0, ?)");
const insertAlert   = db.prepare("INSERT INTO alerts (company_id, truck_id, title, detail, at) VALUES (?, ?, ?, ?, ?)");

const seed = db.transaction(() => {
  insertCompany.run(companyId, "Pacific Haulage");
  insertUser.run(ownerId, companyId, "Fleet Owner", "owner@pacifichaulage.com", passwordHash);

  const now = Date.now();

  for (const t of truckSeeds) {
    insertTruck.run(
      t.id,
      companyId,
      t.name,
      t.plate,
      null,
      t.lat,
      t.lng,
      t.speed,
      t.status,
      t.status === "offline" ? now - 900_000 : now
    );
    db.prepare("UPDATE trucks SET heading = ? WHERE id = ?").run(t.heading || 0, t.id);
    for (let i = 10; i >= 0; i--) {
      insertPos.run(t.id, t.lat - i * 0.0018, t.lng - i * 0.0012, t.speed, now - i * 30_000);
    }
  }

  for (const d of driverSeeds) {
    insertDriver.run(d.id, companyId, d.name, d.phone, d.truckId, nanoid(16));
    db.prepare("UPDATE trucks SET driver_id = ? WHERE id = ?").run(d.id, d.truckId);
  }

  insertAlert.run(companyId, "truck-03", "Truck offline", "Unit 18 has not reported in 15 minutes.", now - 300_000);
  insertAlert.run(companyId, null,       "GPS denied",    "Driver Jun Reyes denied GPS permission.", now - 120_000);
});

seed();
console.log("✓ Demo data seeded. Login: owner@pacifichaulage.com / demo123");
