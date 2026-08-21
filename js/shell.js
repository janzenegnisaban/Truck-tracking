function icon(name) {
  const icons = {
    dashboard:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/></svg>',
    map:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 4l-5 2v14l5-2 6 2 5-2V4l-5 2-6-2z"/><circle cx="12" cy="11" r="2"/></svg>',
    trucks:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="8" width="13" height="8" rx="2"/><path d="M15 10h4l3 4v2h-7"/><circle cx="6.5" cy="18" r="1.7"/><circle cx="17.5" cy="18" r="1.7"/></svg>',
    drivers:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="3.2"/><path d="M5 19c1.2-3.2 3.6-5 7-5s5.8 1.8 7 5"/></svg>',
    alerts:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 4a7 7 0 0 1 7 7c0 4 1 5.5 1 5.5H4S5 15 5 11a7 7 0 0 1 7-7z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>',
    settings:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="1.7" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="10" cy="17" r="1.7" fill="currentColor" stroke="none"/></svg>',
    menu:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  };
  return icons[name] || "";
}

function initials(name) {
  return String(name || "O")
    .split(" ")
    .filter(Boolean)
    .map(function (part) {
      return part[0];
    })
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function isCompactNav() {
  return window.matchMedia("(max-width: 1100px)").matches;
}

function setNavOpen(open) {
  document.body.classList.toggle("nav-open", open);
  const btn = document.getElementById("menu-btn");
  if (btn) {
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
}

let navGlobalBound = false;

function bindNavToggle() {
  if (!document.getElementById("nav-scrim")) {
    const scrim = document.createElement("button");
    scrim.id = "nav-scrim";
    scrim.className = "nav-scrim";
    scrim.type = "button";
    scrim.setAttribute("aria-label", "Close menu");
    document.body.appendChild(scrim);
  }

  const menuBtn = document.getElementById("menu-btn");
  const closeBtn = document.getElementById("menu-close");
  const scrim = document.getElementById("nav-scrim");

  function toggle() {
    setNavOpen(!document.body.classList.contains("nav-open"));
  }
  function close() {
    setNavOpen(false);
  }

  if (menuBtn) menuBtn.onclick = toggle;
  if (closeBtn) closeBtn.onclick = close;
  if (scrim) scrim.onclick = close;
  document.querySelectorAll(".nav-links a").forEach(function (a) {
    a.addEventListener("click", close);
  });
  if (!navGlobalBound) {
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") close();
    });
    window.addEventListener("resize", function () {
      if (!isCompactNav()) close();
    });
    navGlobalBound = true;
  }
}

async function initShell(active) {
  if (!requireOwnerPage()) return false;
  const sidebar = document.getElementById("sidebar");
  const topbar = document.getElementById("topbar");
  sidebar.innerHTML =
    '<div class="sidebar-head">' +
    '<a class="logo" href="/app/dashboard.html"><span class="logo-mark"></span>FleetTrack</a>' +
    '<button class="icon-btn menu-close" id="menu-close" type="button" aria-label="Close menu">' +
    icon("close") +
    "</button></div>" +
    '<nav class="nav-links">' +
    link("/app/dashboard.html", "Dashboard", "dashboard", active === "dashboard") +
    link("/app/map.html", "Map", "map", active === "map") +
    link("/app/trucks.html", "Trucks", "trucks", active === "trucks") +
    link("/app/drivers.html", "Drivers", "drivers", active === "drivers") +
    link("/app/alerts.html", "Alerts", "alerts", active === "alerts") +
    link("/app/settings.html", "Settings", "settings", active === "settings") +
    "</nav>" +
    '<div class="sidebar-foot">Your company only</div>';

  const user = getUser() || {};
  const company = getCompany() || {};
  topbar.innerHTML =
    '<div class="topbar-left">' +
    '<button class="icon-btn menu-btn" id="menu-btn" type="button" aria-label="Open menu" aria-controls="sidebar" aria-expanded="false">' +
    icon("menu") +
    "</button>" +
    '<div class="title-block"><p class="eyebrow">' +
    escapeHtml(company.name || "Company") +
    "</p><h1>" +
    escapeHtml(document.body.dataset.title || "FleetTrack") +
    "</h1></div></div>" +
    '<div class="top-meta">' +
    '<span class="glass-pill" id="online-pill">—</span>' +
    '<span class="user-chip"><span class="user-initials">' +
    initials(user.name) +
    '</span><span class="user-name">' +
    escapeHtml(user.name || "") +
    "</span></span>" +
    '<button class="btn btn-line" type="button" id="logout-btn">Log out</button>' +
    "</div>";
  document.getElementById("logout-btn").addEventListener("click", logout);
  bindNavToggle();
  await refreshHeaderCounts();
  return true;
}

function link(href, label, name, on) {
  return (
    '<a href="' +
    href +
    '"' +
    (on ? ' class="active"' : "") +
    ">" +
    icon(name) +
    "<span>" +
    label +
    "</span></a>"
  );
}

async function refreshHeaderCounts() {
  try {
    const me = await api("/api/me");
    localStorage.setItem("fleettrack_user", JSON.stringify(me.user));
    localStorage.setItem("fleettrack_company", JSON.stringify(me.company));
    const pill = document.getElementById("online-pill");
    if (pill) {
      pill.textContent = me.onlineCount + " of " + me.truckCount + " online";
    }
  } catch (err) {
    if (err.status === 401) {
      clearSession();
      window.location.href = "/login.html";
    }
  }
}
