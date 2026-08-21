let trucks = [];

function trackingUrl(driver) {
  return window.location.origin + "/driver/track.html?t=" + encodeURIComponent(driver.trackToken);
}

function openDriverModal(driver) {
  document.getElementById("driver-error").textContent = "";
  document.getElementById("driver-id").value = driver ? driver.id : "";
  document.getElementById("driver-name").value = driver ? driver.name : "";
  document.getElementById("driver-phone").value = driver ? driver.phone : "";
  document.getElementById("driver-modal-title").textContent = driver ? "Edit driver" : "Add driver";
  const select = document.getElementById("driver-truck");
  select.innerHTML =
    '<option value="">No truck yet</option>' +
    trucks
      .map(function (t) {
        return (
          '<option value="' +
          t.id +
          '"' +
          (driver && driver.truckId === t.id ? " selected" : "") +
          ">" +
          escapeHtml(t.name) +
          " · " +
          escapeHtml(t.plate) +
          "</option>"
        );
      })
      .join("");
  document.getElementById("driver-modal").classList.add("open");
}

function closeDriverModal() {
  document.getElementById("driver-modal").classList.remove("open");
}

function openLinkModal(driver) {
  const url = trackingUrl(driver);
  document.getElementById("link-driver-name").textContent = driver.name + (driver.truckName ? " · " + driver.truckName : "");
  document.getElementById("link-url").value = url;
  document.getElementById("link-qr").src =
    "https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=" + encodeURIComponent(url);
  document.getElementById("link-modal").classList.add("open");
}

async function loadDrivers() {
  const [driverData, truckData] = await Promise.all([api("/api/drivers"), api("/api/trucks")]);
  trucks = truckData.trucks;
  const rows = document.getElementById("driver-rows");
  if (!driverData.drivers.length) {
    rows.innerHTML = '<p class="empty">No drivers yet.</p>';
    return;
  }
  rows.innerHTML = driverData.drivers
    .map(function (d) {
      return (
        '<article class="media-card"><div class="body"><div class="person"><img class="avatar" src="' +
        driverPhoto(d) +
        '" alt=""><div><h3>' +
        escapeHtml(d.name) +
        '</h3><p class="sub">' +
        escapeHtml(d.phone || "No phone") +
        "<br>" +
        escapeHtml(d.truckName || "No truck") +
        '</p></div></div><div class="media-actions"><button class="linkish" data-link="' +
        d.id +
        '" type="button">Copy / QR</button><button class="linkish" data-edit="' +
        d.id +
        '" type="button">Edit</button></div></div></article>'
      );
    })
    .join("");
  rows.querySelectorAll("[data-edit]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      openDriverModal(
        driverData.drivers.find(function (d) {
          return d.id === btn.getAttribute("data-edit");
        })
      );
    });
  });
  rows.querySelectorAll("[data-link]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      openLinkModal(
        driverData.drivers.find(function (d) {
          return d.id === btn.getAttribute("data-link");
        })
      );
    });
  });
}

initShell("drivers").then(function (ok) {
  if (!ok) return;
  loadDrivers();
  document.getElementById("add-driver").addEventListener("click", function () {
    openDriverModal(null);
  });
  document.getElementById("driver-cancel").addEventListener("click", closeDriverModal);
  document.getElementById("driver-modal").addEventListener("click", function (e) {
    if (e.target.id === "driver-modal") closeDriverModal();
  });
  document.getElementById("link-close").addEventListener("click", function () {
    document.getElementById("link-modal").classList.remove("open");
  });
  document.getElementById("link-modal").addEventListener("click", function (e) {
    if (e.target.id === "link-modal") document.getElementById("link-modal").classList.remove("open");
  });
  document.getElementById("link-copy").addEventListener("click", async function () {
    const url = document.getElementById("link-url").value;
    try {
      await navigator.clipboard.writeText(url);
      document.getElementById("link-copy").textContent = "Copied";
      setTimeout(function () {
        document.getElementById("link-copy").textContent = "Copy link";
      }, 1200);
    } catch {
      document.getElementById("link-url").select();
    }
  });
  document.getElementById("driver-save").addEventListener("click", async function () {
    const id = document.getElementById("driver-id").value;
    const body = {
      name: document.getElementById("driver-name").value,
      phone: document.getElementById("driver-phone").value,
      truckId: document.getElementById("driver-truck").value || null,
    };
    try {
      if (id) await api("/api/drivers/" + id, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/api/drivers", { method: "POST", body: JSON.stringify(body) });
      closeDriverModal();
      loadDrivers();
    } catch (ex) {
      document.getElementById("driver-error").textContent = ex.message;
    }
  });
});
