let dashMap;
const dashMarkers = new Map();

async function loadDashboard(fit) {
  const data = await api("/api/dashboard");
  window.__dashTrucks = data.trucks;
  document.getElementById("kpi-online").textContent = data.counts.online;
  document.getElementById("kpi-moving").textContent = data.counts.moving;
  document.getElementById("kpi-idle").textContent = data.counts.idle;
  document.getElementById("kpi-offline").textContent = data.counts.offline;
  syncMarkers(dashMap, dashMarkers, data.trucks, { iconSize: "sm" });
  if (fit) fitTrucks(dashMap, data.trucks, { maxZoom: 12, padding: [40, 40] });
  const list = document.getElementById("dash-alerts");
  if (!data.alerts.length) {
    list.innerHTML = "<li>No alerts. Fleet is reporting.</li>";
  } else {
    list.innerHTML = data.alerts
      .map(function (a) {
        return (
          "<li><strong>" +
          escapeHtml(a.title) +
          "</strong><small>" +
          escapeHtml(a.detail) +
          " · " +
          timeAgo(a.at) +
          "</small></li>"
        );
      })
      .join("");
  }
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

initShell("dashboard").then(function (ok) {
  if (!ok) return;
  const banner = document.querySelector(".welcome-banner h2");
  if (banner) banner.textContent = greeting();
  dashMap = createMap("dash-map", { layers: true, zoom: true });
  loadDashboard(true);
  setTimeout(function () {
    dashMap.invalidateSize({ animate: false });
    loadDashboard(true);
  }, 250);
  setInterval(function () {
    loadDashboard(false);
    refreshHeaderCounts();
  }, 5000);
});
