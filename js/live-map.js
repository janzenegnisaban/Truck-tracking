let liveMap;
const liveMarkers = new Map();
let allTrucks = [];
let filterStatus = "all";
let searchText = "";
let selectedId = null;
let fittedOnce = false;

function visibleTrucks() {
  const q = searchText.trim().toLowerCase();
  return allTrucks.filter(function (t) {
    if (filterStatus !== "all" && t.status !== filterStatus) return false;
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      (t.plate || "").toLowerCase().includes(q) ||
      (t.driverName || "").toLowerCase().includes(q)
    );
  });
}

function renderList() {
  const list = document.getElementById("truck-list");
  const rows = visibleTrucks();
  if (!rows.length) {
    list.innerHTML = '<p class="empty">No trucks match.</p>';
    return;
  }
  list.innerHTML = rows
    .map(function (t) {
      const speedHint =
        t.status === "moving"
          ? Math.round(t.speed || 0) + " km/h"
          : t.status === "idle"
            ? "Idle"
            : "Offline";
      return (
        '<button class="truck-item truck-item-' +
        t.status +
        (t.id === selectedId ? " on" : "") +
        '" data-id="' +
        t.id +
        '" type="button"><img class="thumb" src="' +
        truckPhoto(t) +
        '" alt=""><div><div class="name">' +
        escapeHtml(t.name) +
        '</div><div class="meta">' +
        escapeHtml(t.plate) +
        " · " +
        escapeHtml(t.driverName || "Unassigned") +
        " · " +
        escapeHtml(speedHint) +
        " · " +
        timeAgo(t.lastSeen) +
        '</div></div><span class="badge ' +
        t.status +
        '">' +
        statusLabel(t.status) +
        "</span></button>"
      );
    })
    .join("");
}

function focusTruck(id) {
  selectedId = id;
  renderList();
  const truck = allTrucks.find(function (t) {
    return t.id === id;
  });
  if (truck && hasPoint(truck)) {
    liveMap.setView([truck.lat, truck.lng], Math.max(liveMap.getZoom(), 14), {
      animate: true,
    });
    const marker = liveMarkers.get(id);
    if (marker) marker.openPopup();
  }
}

async function refreshMap() {
  const data = await api("/api/trucks");
  allTrucks = data.trucks;
  const shown = visibleTrucks();
  syncMarkers(liveMap, liveMarkers, shown, {
    onSelect: focusTruck,
  });
  renderList();
  if (!fittedOnce) {
    fitTrucks(liveMap, shown, { maxZoom: 12, padding: [40, 40] });
    fittedOnce = true;
  }
}

function syncLiveMarkers() {
  syncMarkers(liveMap, liveMarkers, visibleTrucks(), {
    onSelect: focusTruck,
  });
}

initShell("map").then(function (ok) {
  if (!ok) return;
  liveMap = createMap("live-map");
  setTimeout(function () {
    liveMap.invalidateSize({ animate: false });
  }, 250);
  refreshMap();
  setInterval(function () {
    refreshMap();
    refreshHeaderCounts();
  }, 5000);

  document.getElementById("truck-search").addEventListener("input", function (e) {
    searchText = e.target.value;
    renderList();
    syncLiveMarkers();
  });
  document.getElementById("status-filters").addEventListener("click", function (e) {
    const btn = e.target.closest("[data-status]");
    if (!btn) return;
    filterStatus = btn.getAttribute("data-status");
    document.querySelectorAll("#status-filters .chip").forEach(function (c) {
      c.classList.toggle("on", c === btn);
    });
    renderList();
    syncLiveMarkers();
  });
  document.getElementById("truck-list").addEventListener("click", function (e) {
    const btn = e.target.closest("[data-id]");
    if (btn) focusTruck(btn.getAttribute("data-id"));
  });
});
