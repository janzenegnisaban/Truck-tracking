let drivers = [];

function openTruckModal(truck) {
  document.getElementById("truck-error").textContent = "";
  document.getElementById("truck-id").value = truck ? truck.id : "";
  document.getElementById("truck-name").value = truck ? truck.name : "";
  document.getElementById("truck-plate").value = truck ? truck.plate : "";
  document.getElementById("truck-modal-title").textContent = truck ? "Edit truck" : "Add truck";
  const select = document.getElementById("truck-driver");
  select.innerHTML =
    '<option value="">Unassigned</option>' +
    drivers
      .map(function (d) {
        return (
          '<option value="' +
          d.id +
          '"' +
          (truck && truck.driverId === d.id ? " selected" : "") +
          ">" +
          escapeHtml(d.name) +
          "</option>"
        );
      })
      .join("");
  document.getElementById("truck-modal").classList.add("open");
}

function closeTruckModal() {
  document.getElementById("truck-modal").classList.remove("open");
}

async function loadTrucks() {
  const [truckData, driverData] = await Promise.all([api("/api/trucks"), api("/api/drivers")]);
  drivers = driverData.drivers;
  const rows = document.getElementById("truck-rows");
  if (!truckData.trucks.length) {
    rows.innerHTML = '<p class="empty">No trucks yet.</p>';
    return;
  }
  rows.innerHTML = truckData.trucks
    .map(function (t) {
      return (
        '<article class="media-card"><a href="/app/truck.html?id=' +
        encodeURIComponent(t.id) +
        '"><img class="cover" src="' +
        truckPhoto(t) +
        '" alt=""></a><div class="body"><div class="row" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3>' +
        escapeHtml(t.name) +
        '</h3><span class="badge ' +
        t.status +
        '">' +
        statusLabel(t.status) +
        "</span></div><p class=\"sub\">" +
        escapeHtml(t.plate) +
        " · " +
        escapeHtml(t.driverName || "Unassigned") +
        "<br>" +
        timeAgo(t.lastSeen) +
        '</p><div class="media-actions"><button class="linkish" data-edit="' +
        t.id +
        '" type="button">Edit</button></div></div></article>'
      );
    })
    .join("");
  rows.querySelectorAll("[data-edit]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const truck = truckData.trucks.find(function (t) {
        return t.id === btn.getAttribute("data-edit");
      });
      openTruckModal(truck);
    });
  });
}

initShell("trucks").then(function (ok) {
  if (!ok) return;
  loadTrucks();
  document.getElementById("add-truck").addEventListener("click", function () {
    openTruckModal(null);
  });
  document.getElementById("truck-cancel").addEventListener("click", closeTruckModal);
  document.getElementById("truck-modal").addEventListener("click", function (e) {
    if (e.target.id === "truck-modal") closeTruckModal();
  });
  document.getElementById("truck-save").addEventListener("click", async function () {
    const id = document.getElementById("truck-id").value;
    const body = {
      name: document.getElementById("truck-name").value,
      plate: document.getElementById("truck-plate").value,
      driverId: document.getElementById("truck-driver").value || null,
    };
    try {
      if (id) await api("/api/trucks/" + id, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/api/trucks", { method: "POST", body: JSON.stringify(body) });
      closeTruckModal();
      loadTrucks();
    } catch (ex) {
      document.getElementById("truck-error").textContent = ex.message;
    }
  });
});
