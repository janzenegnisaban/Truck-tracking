function statusColor(status) {
  if (status === "moving") return "#34c759";
  if (status === "idle") return "#ff9f0a";
  return "#8e8e93";
}

function statusGlyph(status) {
  if (status === "moving") {
    return '<span class="map-pin-glyph map-pin-glyph-moving" aria-hidden="true"></span>';
  }
  if (status === "idle") {
    return '<span class="map-pin-glyph map-pin-glyph-idle" aria-hidden="true"></span>';
  }
  return '<span class="map-pin-glyph map-pin-glyph-offline" aria-hidden="true"></span>';
}

function truckDivIcon(truck, size) {
  const color = statusColor(truck.status);
  const photo = truckPhoto(truck);
  const px = size === "sm" ? 34 : 48;
  const label = escapeHtml(String(truck.name || "").replace(/^Unit\s+/i, "U"));
  const heading = Number.isFinite(truck.heading) ? truck.heading : 0;
  const isMoving = truck.status === "moving";
  const wrapClass =
    "map-pin-wrap map-pin-wrap-" +
    (size === "sm" ? "sm" : "md") +
    " map-pin-status-" +
    (truck.status || "offline");
  return L.divIcon({
    className: "truck-pin",
    html:
      '<div class="' +
      wrapClass +
      '">' +
      (isMoving
        ? '<span class="map-pin-heading" style="--heading:' + heading + 'deg" aria-hidden="true"></span>'
        : "") +
      '<div class="map-pin map-pin-' +
      (truck.status || "offline") +
      '" style="--pin:' +
      color +
      '">' +
      '<img src="' +
      photo +
      '" alt="">' +
      statusGlyph(truck.status) +
      "</div>" +
      '<span class="map-pin-label map-pin-label-' +
      (truck.status || "offline") +
      '">' +
      label +
      (isMoving && truck.speed
        ? " · " + Math.round(truck.speed) + " km/h"
        : "") +
      "</span></div>",
    iconSize: [Math.max(px + 12, 72), px + 28],
    iconAnchor: [Math.max(px + 12, 72) / 2, px / 2 + 4],
    popupAnchor: [0, -(px / 2 + 8)],
  });
}

function createMap(elementId, options) {
  const opts = options || {};
  const map = L.map(elementId, {
    zoomControl: false,
    attributionControl: true,
    fadeAnimation: false,
    zoomAnimation: true,
    markerZoomAnimation: true,
  });

  const streets = L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    {
      maxZoom: 20,
      subdomains: "abcd",
      attribution: "&copy; OpenStreetMap &copy; CARTO",
    }
  );
  const satellite = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
      maxZoom: 19,
      attribution: "Tiles &copy; Esri",
    }
  );

  streets.addTo(map);
  map._fleetLayers = { streets: streets, satellite: satellite, active: "streets" };

  if (opts.zoom !== false) {
    L.control
      .zoom({
        position: opts.zoomPosition || "topright",
        zoomInTitle: "Zoom in",
        zoomOutTitle: "Zoom out",
        zoomInText: "+",
        zoomOutText: "−",
      })
      .addTo(map);
  }

  if (opts.layers !== false) {
    const BasemapControl = L.Control.extend({
      options: { position: opts.layersPosition || "topright" },
      onAdd: function (mapInstance) {
        const wrap = L.DomUtil.create("div", "leaflet-bar map-basemap-control");
        wrap.setAttribute("role", "group");
        wrap.setAttribute("aria-label", "Map style");

        const mapBtn = L.DomUtil.create("button", "map-basemap-btn on", wrap);
        mapBtn.type = "button";
        mapBtn.textContent = "Map";
        mapBtn.title = "Street map";
        mapBtn.setAttribute("aria-pressed", "true");

        const satBtn = L.DomUtil.create("button", "map-basemap-btn", wrap);
        satBtn.type = "button";
        satBtn.textContent = "Satellite";
        satBtn.title = "Satellite imagery";
        satBtn.setAttribute("aria-pressed", "false");

        function setActive(mode) {
          const layers = mapInstance._fleetLayers;
          if (!layers || layers.active === mode) return;
          if (mode === "satellite") {
            mapInstance.removeLayer(layers.streets);
            mapInstance.addLayer(layers.satellite);
          } else {
            mapInstance.removeLayer(layers.satellite);
            mapInstance.addLayer(layers.streets);
          }
          layers.active = mode;
          mapBtn.classList.toggle("on", mode === "streets");
          satBtn.classList.toggle("on", mode === "satellite");
          mapBtn.setAttribute("aria-pressed", mode === "streets" ? "true" : "false");
          satBtn.setAttribute("aria-pressed", mode === "satellite" ? "true" : "false");
        }

        L.DomEvent.disableClickPropagation(wrap);
        L.DomEvent.on(mapBtn, "click", function (e) {
          L.DomEvent.stop(e);
          setActive("streets");
        });
        L.DomEvent.on(satBtn, "click", function (e) {
          L.DomEvent.stop(e);
          setActive("satellite");
        });

        return wrap;
      },
    });
    new BasemapControl().addTo(map);
  }

  map.setView(opts.center || [14.58, 121.05], opts.zoomLevel || 11);

  function refreshSize() {
    map.invalidateSize({ animate: false });
  }
  window.addEventListener("resize", refreshSize);
  window.addEventListener("orientationchange", function () {
    setTimeout(refreshSize, 280);
  });
  setTimeout(refreshSize, 120);
  setTimeout(refreshSize, 400);
  return map;
}

function popupHtml(truck) {
  const statusText = statusLabel(truck.status);
  const speedLine =
    truck.status === "moving"
      ? Math.round(truck.speed || 0) + " km/h · heading " + Math.round(truck.heading || 0) + "°"
      : truck.status === "idle"
        ? "Parked / stopped · " + timeAgo(truck.lastSeen)
        : "Last seen " + timeAgo(truck.lastSeen);
  return (
    '<div class="popup-truck popup-truck-' +
    (truck.status || "offline") +
    '">' +
    '<img class="popup-photo" src="' +
    truckPhoto(truck) +
    '" alt="">' +
    "<h3>" +
    escapeHtml(truck.name) +
    "</h3><p>" +
    escapeHtml(truck.plate) +
    " · " +
    escapeHtml(truck.driverName || "Unassigned") +
    "</p>" +
    '<span class="badge ' +
    truck.status +
    '">' +
    statusText +
    "</span>" +
    '<p class="popup-meta">' +
    escapeHtml(speedLine) +
    "</p>" +
    '<a class="popup-link" href="/app/truck.html?id=' +
    encodeURIComponent(truck.id) +
    '">Open detail</a></div>'
  );
}

function hasPoint(truck) {
  return Number.isFinite(truck.lat) && Number.isFinite(truck.lng);
}

function fitTrucks(map, trucks, fitOpts) {
  const opts = fitOpts || {};
  const pts = trucks.filter(hasPoint).map((t) => [t.lat, t.lng]);
  if (pts.length === 0) {
    map.setView([14.58, 121.05], 11);
    return;
  }
  if (pts.length === 1) {
    map.setView(pts[0], 13);
    return;
  }
  map.fitBounds(pts, {
    padding: opts.padding || [48, 48],
    maxZoom: opts.maxZoom || 12,
  });
}

function truckSignature(truck, iconSize) {
  return [
    iconSize || "md",
    truck.status || "",
    Math.round(truck.speed || 0),
    Math.round(truck.heading || 0),
    truck.name || "",
    truck.plate || "",
    truck.driverName || "",
    truckPhoto(truck),
    truck.lastSeen || 0,
  ].join("|");
}

/**
 * Keep markers on true GPS coordinates.
 * Only nudge by a tiny fixed geographic offset when two trucks share
 * nearly the same point — stable across zoom (no pixel spiderfy).
 */
function stableLatLng(truck, trucks) {
  const sameSpot = trucks.filter(function (other) {
    if (!hasPoint(other)) return false;
    return (
      Math.abs(other.lat - truck.lat) < 0.00008 &&
      Math.abs(other.lng - truck.lng) < 0.00008
    );
  });
  if (sameSpot.length < 2) return [truck.lat, truck.lng];

  sameSpot.sort(function (a, b) {
    return String(a.id).localeCompare(String(b.id));
  });
  const index = sameSpot.findIndex(function (t) {
    return t.id === truck.id;
  });
  const angle = (Math.PI * 2 * index) / sameSpot.length - Math.PI / 2;
  // ~12–18 meters — constant in lat/lng space so zoom does not reflow markers
  const meters = 0.00012;
  return [
    truck.lat + Math.cos(angle) * meters,
    truck.lng + Math.sin(angle) * meters,
  ];
}

function syncMarkers(map, markerMap, trucks, opts) {
  const options = opts || {};
  const ids = new Set();
  const withPoints = trucks.filter(hasPoint);

  withPoints.forEach(function (truck) {
    ids.add(truck.id);
    const latlng = stableLatLng(truck, withPoints);
    const signature = truckSignature(truck, options.iconSize);
    const zIndex = truck.status === "moving" ? 400 : truck.status === "idle" ? 250 : 0;

    if (markerMap.has(truck.id)) {
      const marker = markerMap.get(truck.id);
      const prev = marker.getLatLng();
      if (
        Math.abs(prev.lat - latlng[0]) > 1e-8 ||
        Math.abs(prev.lng - latlng[1]) > 1e-8
      ) {
        marker.setLatLng(latlng);
      }
      if (marker.options.fleetSig !== signature) {
        marker.setIcon(truckDivIcon(truck, options.iconSize));
        marker.setPopupContent(popupHtml(truck));
        marker.options.fleetSig = signature;
      }
      marker.setZIndexOffset(zIndex);
    } else {
      const marker = L.marker(latlng, {
        icon: truckDivIcon(truck, options.iconSize),
        riseOnHover: true,
        zIndexOffset: zIndex,
        fleetSig: signature,
      }).addTo(map);
      marker.bindPopup(popupHtml(truck), {
        className: "glass-popup",
        autoPanPadding: [48, 48],
      });
      marker.on("click", function () {
        if (options.onSelect) options.onSelect(truck.id);
      });
      markerMap.set(truck.id, marker);
    }
  });

  Array.from(markerMap.keys()).forEach(function (id) {
    if (!ids.has(id)) {
      map.removeLayer(markerMap.get(id));
      markerMap.delete(id);
    }
  });
}
