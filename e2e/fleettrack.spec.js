const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const DEMO_EMAIL = "owner@pacifichaulage.com";
const DEMO_PASSWORD = "demo123";

async function login(page) {
  await page.goto("/login.html");
  await page.fill("#email", DEMO_EMAIL);
  await page.fill("#password", DEMO_PASSWORD);
  await Promise.all([
    page.waitForURL(/\/app\/dashboard\.html/),
    page.click('button[type="submit"]'),
  ]);
}

test.describe("FleetTrack end-to-end", () => {
  test("landing page renders hero and feature images at sane sizes", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Every truck/i })).toBeVisible();

    const images = page.locator("img");
    const count = await images.count();
    expect(count).toBeGreaterThanOrEqual(4);

    for (const img of await images.all()) {
      await expect(img).toBeVisible();
      const box = await img.boundingBox();
      expect(box).toBeTruthy();
      expect(box.width).toBeGreaterThan(80);
      expect(box.height).toBeGreaterThan(80);
      expect(box.height).toBeLessThan(480);
      const natural = await img.evaluate((el) => ({
        w: el.naturalWidth,
        h: el.naturalHeight,
        complete: el.complete,
      }));
      expect(natural.complete).toBe(true);
      expect(natural.w).toBeGreaterThan(0);
      expect(natural.h).toBeGreaterThan(0);
    }
  });

  test("image assets are web-sized (under 300KB)", async () => {
    const imgDir = path.join(__dirname, "..", "img");
    const files = fs.readdirSync(imgDir).filter((f) => /\.jpe?g$/i.test(f));
    expect(files.length).toBeGreaterThan(8);
    for (const file of files) {
      const size = fs.statSync(path.join(imgDir, file)).size;
      expect(size, `${file} should be under 300KB`).toBeLessThan(300 * 1024);
    }
  });

  test("login rejects bad credentials and accepts demo account", async ({ page }) => {
    await page.goto("/login.html");
    await page.fill("#email", DEMO_EMAIL);
    await page.fill("#password", "wrong-password");
    await page.click('button[type="submit"]');
    await expect(page.locator("#login-error")).toContainText(/invalid/i);

    await page.fill("#password", DEMO_PASSWORD);
    await Promise.all([
      page.waitForURL(/\/app\/dashboard\.html/),
      page.click('button[type="submit"]'),
    ]);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  });

  test("protected app pages redirect when logged out", async ({ page }) => {
    await page.goto("/app/trucks.html");
    await page.waitForURL(/\/login\.html/);
  });

  test("dashboard shows KPIs, banner image, and alerts", async ({ page }) => {
    await login(page);
    await expect(page.locator("#kpi-online")).not.toHaveText("—");
    await expect(page.locator("#kpi-offline")).not.toHaveText("—");

    const banner = page.locator(".welcome-banner img");
    await expect(banner).toBeVisible();
    const box = await banner.boundingBox();
    expect(box.height).toBeGreaterThan(100);
    expect(box.height).toBeLessThan(260);

    await expect(page.locator("#dash-alerts li").first()).toBeVisible();
    await expect(page.locator("#dash-map")).toBeVisible();
  });

  test("navigation reaches trucks, drivers, alerts, map, settings", async ({ page }) => {
    await login(page);
    const links = [
      { name: "Trucks", url: /trucks\.html/, heading: "Trucks" },
      { name: "Drivers", url: /drivers\.html/, heading: "Drivers" },
      { name: "Alerts", url: /alerts\.html/, heading: "Alerts" },
      { name: "Map", url: /map\.html/, heading: "Live Map" },
      { name: "Settings", url: /settings\.html/, heading: "Settings" },
    ];
    for (const link of links) {
      await page.getByRole("link", { name: link.name, exact: true }).click();
      await page.waitForURL(link.url);
      await expect(page.getByRole("heading", { name: link.heading })).toBeVisible();
    }
  });

  test("trucks page shows cover photos with correct aspect sizing", async ({ page }) => {
    await login(page);
    await page.goto("/app/trucks.html");
    await expect(page.getByRole("heading", { name: "Unit 04" })).toBeVisible();

    const covers = page.locator("img.cover");
    await expect(covers.first()).toBeVisible();
    const count = await covers.count();
    expect(count).toBeGreaterThanOrEqual(4);

    for (let i = 0; i < count; i++) {
      const img = covers.nth(i);
      const metrics = await img.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return {
          w: r.width,
          h: r.height,
          naturalW: el.naturalWidth,
          ratio: r.width / Math.max(r.height, 1),
        };
      });
      expect(metrics.naturalW).toBeGreaterThan(0);
      expect(metrics.h).toBeGreaterThan(100);
      expect(metrics.h).toBeLessThan(320);
      expect(metrics.ratio).toBeGreaterThan(1.2);
      expect(metrics.ratio).toBeLessThan(2.2);
    }
  });

  test("can add and edit a truck", async ({ page }) => {
    await login(page);
    await page.goto("/app/trucks.html");
    const stamp = Date.now().toString().slice(-6);
    const name = `Unit QA ${stamp}`;
    const plate = `QA-${stamp}`;

    await page.click("#add-truck");
    await page.fill("#truck-name", name);
    await page.fill("#truck-plate", plate);
    await page.click("#truck-save");
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();

    const card = page.locator("article.media-card").filter({ has: page.getByRole("heading", { name, exact: true }) });
    await card.getByRole("button", { name: "Edit" }).click();
    await page.fill("#truck-name", `${name} Updated`);
    await page.click("#truck-save");
    await expect(page.getByRole("heading", { name: `${name} Updated`, exact: true })).toBeVisible();
  });

  test("drivers page shows avatars and tracking link modal", async ({ page }) => {
    await login(page);
    await page.goto("/app/drivers.html");
    await expect(page.getByRole("heading", { name: "Maria Santos" })).toBeVisible();

    const avatar = page.locator("img.avatar").first();
    await expect(avatar).toBeVisible();
    const box = await avatar.boundingBox();
    expect(Math.round(box.width)).toBe(52);
    expect(Math.round(box.height)).toBe(52);

    await page.locator("article.media-card", { hasText: "Maria Santos" }).getByRole("button", { name: "Copy / QR" }).click();
    await expect(page.locator("#link-modal")).toHaveClass(/open/);
    const url = await page.locator("#link-url").inputValue();
    expect(url).toContain("/driver/track.html?t=");
    await expect(page.locator("#link-qr")).toBeVisible();
    await page.click("#link-close");
  });

  test("alerts list includes truck deep links", async ({ page }) => {
    await login(page);
    await page.goto("/app/alerts.html");
    const viewTruck = page.getByRole("link", { name: "View truck" }).first();
    await expect(viewTruck).toBeVisible();
    await viewTruck.click();
    await page.waitForURL(/\/app\/truck\.html\?id=/);
    await expect(page.locator("#d-photo")).toBeVisible();
    const hero = await page.locator(".detail-hero").boundingBox();
    expect(hero.height).toBeGreaterThan(140);
    expect(hero.height).toBeLessThan(320);
  });

  test("settings can update company name", async ({ page }) => {
    await login(page);
    await page.goto("/app/settings.html");
    const company = page.locator("#company-name");
    const original = await company.inputValue();
    const next = original.includes("E2E") ? "Pacific Haulage" : original + " E2E";
    await company.fill(next);
    await page.click("#save-settings");
    await expect(page.locator("#settings-msg")).toHaveText("Saved.");
    await expect(page.locator(".eyebrow")).toContainText(next.replace(/\s+E2E$/, "").length ? next : "Pacific");
    // restore
    await company.fill(original.startsWith("Pacific") ? "Pacific Haulage" : original.replace(/ E2E$/, ""));
    await page.click("#save-settings");
    await expect(page.locator("#settings-msg")).toHaveText("Saved.");
  });

  test("driver tracking page loads session from token", async ({ page, request }) => {
    await login(page);
    const token = await page.evaluate(async () => {
      const res = await fetch("/api/drivers", {
        headers: { Authorization: "Bearer " + localStorage.getItem("fleettrack_token") },
      });
      const data = await res.json();
      return data.drivers[0].trackToken;
    });

    await page.goto(`/driver/track.html?t=${encodeURIComponent(token)}`);
    await expect(page.locator("#company-line")).not.toHaveText("Loading…");
    await expect(page.locator("#driver-line")).not.toHaveText("—");
    await expect(page.locator("#truck-photo")).toBeVisible();

    const cover = await page.locator("#truck-photo").boundingBox();
    expect(cover.height).toBeGreaterThan(100);
    expect(cover.height).toBeLessThan(320);

    const bad = await request.get("/api/driver/session?t=not-a-real-token");
    expect(bad.status()).toBe(404);
  });

  test("API location post updates truck status", async ({ page, request }) => {
    await login(page);
    const driver = await page.evaluate(async () => {
      const res = await fetch("/api/drivers", {
        headers: { Authorization: "Bearer " + localStorage.getItem("fleettrack_token") },
      });
      const data = await res.json();
      // Prefer a truck that is already meant to be moving so offline demo data stays intact
      return (
        data.drivers.find((d) => d.name === "Maria Santos") ||
        data.drivers.find((d) => d.truckId) ||
        data.drivers[0]
      );
    });

    const post = await request.post("/api/location", {
      data: {
        token: driver.trackToken,
        lat: 14.6,
        lng: 121.0,
        speed: 12,
        heading: 90,
      },
    });
    expect(post.ok()).toBeTruthy();

    const trucks = await page.evaluate(async () => {
      const res = await fetch("/api/trucks", {
        headers: { Authorization: "Bearer " + localStorage.getItem("fleettrack_token") },
      });
      return res.json();
    });
    const updated = trucks.trucks.find((t) => t.id === driver.truckId);
    expect(updated.status).toBe("moving");
    expect(updated.lat).toBeCloseTo(14.6, 1);
  });

  test("map shows zoom controls and satellite basemap switch", async ({ page }) => {
    await login(page);
    await page.goto("/app/map.html");
    await expect(page.locator(".leaflet-control-zoom-in")).toBeVisible();
    await expect(page.locator(".leaflet-control-zoom-out")).toBeVisible();
    await expect(page.getByRole("button", { name: "Map", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Satellite", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Satellite", exact: true }).click();
    await expect(page.getByRole("button", { name: "Satellite", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await page.getByRole("button", { name: "Map", exact: true }).click();
    await expect(page.getByRole("button", { name: "Map", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  test("map shows distinct markers for moving idle and offline", async ({ page, request }) => {
    await login(page);
    const drivers = await page.evaluate(async () => {
      const res = await fetch("/api/drivers", {
        headers: { Authorization: "Bearer " + localStorage.getItem("fleettrack_token") },
      });
      return (await res.json()).drivers;
    });
    const byName = Object.fromEntries(drivers.map((d) => [d.name, d]));

    // Moving
    await request.post("/api/location", {
      data: {
        token: byName["Maria Santos"].trackToken,
        lat: 14.5995,
        lng: 120.9842,
        speed: 52,
        heading: 85,
      },
    });
    // Idle
    await request.post("/api/location", {
      data: {
        token: byName["Rico Delgado"].trackToken,
        lat: 14.65,
        lng: 121.04,
        speed: 0,
        heading: 0,
      },
    });
    // Offline
    await request.post("/api/driver/stop", { data: { token: byName["Jun Reyes"].trackToken } });

    await page.goto("/app/map.html");
    await expect(page.locator(".map-legend")).toBeVisible();
    await expect(page.locator(".map-pin-moving").first()).toBeVisible();
    await expect(page.locator(".map-pin-idle").first()).toBeVisible();
    await expect(page.locator(".map-pin-offline").first()).toBeVisible();
    await expect(page.locator(".map-pin-heading").first()).toBeVisible();
    await expect(page.locator(".truck-item-moving").first()).toBeVisible();
    await expect(page.locator(".truck-item-idle").first()).toBeVisible();
    await expect(page.locator(".truck-item-offline").first()).toBeVisible();
  });

  test("logout clears session", async ({ page }) => {
    await login(page);
    await page.click("#logout-btn");
    await page.waitForURL(/\/login\.html/);
    await page.goto("/app/dashboard.html");
    await page.waitForURL(/\/login\.html/);
  });
});
