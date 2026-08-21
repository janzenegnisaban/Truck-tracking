const token = qs("t") || "";
let watchId = null;
let wakeLock = null;
let lastPost = 0;
let running = false;
let lastCoords = null;

const toggleBtn = document.getElementById("toggle-btn");
const errEl = document.getElementById("driver-error");
const runStatus = document.getElementById("run-status");
const lastSent = document.getElementById("last-sent");
const pausedEl = document.getElementById("paused");

function setError(msg) {
  errEl.textContent = msg || "";
}

async function loadSession() {
  if (!token) {
    document.getElementById("company-line").textContent = "Missing link";
    setError("This tracking link is missing. Ask the office for a new one.");
    toggleBtn.disabled = true;
    return;
  }
  try {
    const data = await fetch("/api/driver/session?t=" + encodeURIComponent(token)).then(function (r) {
      return r.json().then(function (body) {
        if (!r.ok) throw new Error(body.error || "Invalid link");
        return body;
      });
    });
    document.getElementById("company-line").textContent = data.company.name;
    document.getElementById("truck-line").textContent = data.truck
      ? data.truck.name + " · " + data.truck.plate
      : "No truck assigned";
    if (data.truck) {
      document.getElementById("truck-photo").src = truckPhoto(data.truck);
    }
    document.getElementById("driver-line").textContent = data.driver.name;
    if (!data.truck) {
      toggleBtn.disabled = true;
      setError("Ask the office to assign a truck to you.");
    }
  } catch (ex) {
    document.getElementById("company-line").textContent = "Cannot start";
    setError(ex.message);
    toggleBtn.disabled = true;
  }
}

async function requestWakeLock() {
  if (!document.getElementById("wake-lock").checked) return;
  if (!("wakeLock" in navigator)) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", function () {
      wakeLock = null;
    });
  } catch {
    wakeLock = null;
  }
}

async function releaseWakeLock() {
  try {
    if (wakeLock) await wakeLock.release();
  } catch {
    /* ignore */
  }
  wakeLock = null;
}

function kmhFromCoords(coords) {
  if (!coords) return 0;
  if (Number.isFinite(coords.speed) && coords.speed >= 0) {
    return coords.speed * 3.6;
  }
  return 0;
}

async function sendPoint(coords) {
  const now = Date.now();
  if (now - lastPost < 4000) return;
  lastPost = now;
  lastCoords = coords;
  const body = {
    token: token,
    lat: coords.latitude,
    lng: coords.longitude,
    speed: kmhFromCoords(coords),
    heading: Number.isFinite(coords.heading) ? coords.heading : 0,
  };
  try {
    await fetch("/api/location", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then(function (r) {
      return r.json().then(function (data) {
        if (!r.ok) throw new Error(data.error || "Could not send location");
        return data;
      });
    });
    lastSent.textContent =
      "Last sent " +
      new Date().toLocaleTimeString() +
      " · " +
      coords.latitude.toFixed(5) +
      ", " +
      coords.longitude.toFixed(5);
    setError("");
  } catch (ex) {
    setError(ex.message);
  }
}

function onGeoError(error) {
  if (error.code === 1) {
    setError("Location permission was blocked. Enable GPS for this site.");
    fetch("/api/driver/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: token, type: "gps_denied" }),
    }).catch(function () {});
    stopTracking(false);
    return;
  }
  setError(error.message || "Could not read GPS.");
}

function startTracking() {
  if (!navigator.geolocation) {
    setError("This browser has no GPS.");
    return;
  }
  running = true;
  runStatus.textContent = "Tracking";
  runStatus.style.color = "#3dbe7a";
  toggleBtn.textContent = "Stop tracking";
  toggleBtn.classList.remove("btn-blue");
  toggleBtn.classList.add("btn-danger");
  requestWakeLock();
  watchId = navigator.geolocation.watchPosition(
    function (pos) {
      sendPoint(pos.coords);
    },
    onGeoError,
    { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 }
  );
}

async function stopTracking(notifyServer) {
  running = false;
  if (watchId != null) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }
  await releaseWakeLock();
  runStatus.textContent = "Stopped";
  runStatus.style.color = "";
  toggleBtn.textContent = "Start tracking";
  toggleBtn.classList.add("btn-blue");
  toggleBtn.classList.remove("btn-danger");
  if (notifyServer) {
    fetch("/api/driver/stop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: token }),
    }).catch(function () {});
  }
}

toggleBtn.addEventListener("click", function () {
  if (running) stopTracking(true);
  else startTracking();
});

document.addEventListener("visibilitychange", function () {
  const hidden = document.visibilityState !== "visible";
  pausedEl.classList.toggle("hidden", !hidden);
  if (!hidden && running) requestWakeLock();
});

window.addEventListener("pagehide", function () {
  if (running) {
    fetch("/api/driver/stop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: token }),
      keepalive: true,
    }).catch(function () {});
  }
});

loadSession();
