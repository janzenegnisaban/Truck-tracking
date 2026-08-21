let detailMap;
let detailMarker;
let trailLine;

async function loadTruck() {
  const id = qs("id");
  if (!id) return;
  const data = await api("/api/trucks/" + encodeURIComponent(id));
  const t = data.truck;
  document.body.dataset.title = t.name;
  document.getElementById("d-name").textContent = t.name;
  document.getElementById("d-plate").textContent = t.plate;
  document.getElementById("d-photo").src = truckPhoto(t);
  document.getElementById("d-driver").textContent = t.driverName || "Unassigned";
  document.getElementById("d-status").textContent = statusLabel(t.status);
  document.getElementById("d-speed").textContent = Math.round(t.speed || 0) + " km/h";
  document.getElementById("d-seen").textContent = timeAgo(t.lastSeen);
  const top = document.querySelector(".topbar h1");
  if (top) top.textContent = t.name;

  const pts = (data.positions || [])
    .filter(function (p) {
      return Number.isFinite(p.lat) && Number.isFinite(p.lng);
    })
    .map(function (p) {
      return [p.lat, p.lng];
    });
  if (hasPoint(t) && (pts.length === 0 || pts[pts.length - 1][0] !== t.lat)) {
    pts.push([t.lat, t.lng]);
  }
  if (trailLine) detailMap.removeLayer(trailLine);
  if (pts.length > 1) {
    trailLine = L.polyline(pts, { color: "#c9952a", weight: 4, opacity: 0.85 }).addTo(detailMap);
    detailMap.fitBounds(trailLine.getBounds(), { padding: [24, 24] });
  }
  if (hasPoint(t)) {
    if (detailMarker) {
      detailMarker.setLatLng([t.lat, t.lng]);
      detailMarker.setIcon(truckDivIcon(t));
    } else {
      detailMarker = L.marker([t.lat, t.lng], { icon: truckDivIcon(t) }).addTo(detailMap);
    }
    if (pts.length <= 1) detailMap.setView([t.lat, t.lng], 14);
  }
}

initShell("trucks").then(function (ok) {
  if (!ok) return;
  detailMap = createMap("truck-map", { layers: true, zoom: true });
  loadTruck();
  setTimeout(function () {
    detailMap.invalidateSize({ animate: false });
  }, 250);
  setInterval(loadTruck, 5000);
});
