const TRUCK_PHOTOS = {
  "Unit 04": "/img/truck-04.jpg",
  "Unit 11": "/img/truck-11.jpg",
  "Unit 18": "/img/truck-18.jpg",
  "Unit 22": "/img/truck-22.jpg",
  "Truck 04": "/img/truck-04.jpg",
  "Truck 11": "/img/truck-11.jpg",
  "Truck 18": "/img/truck-18.jpg",
  "Truck 22": "/img/truck-22.jpg",
};
const DRIVER_PHOTOS = {
  "Maria Santos": "/img/driver-maria.jpg",
  "Rico Delgado": "/img/driver-rico.jpg",
  "Rico Dela Cruz": "/img/driver-rico.jpg",
  "Jun Reyes": "/img/driver-jun.jpg",
  "Liza Navarro": "/img/driver-liza.jpg",
  "Liza Gomez": "/img/driver-liza.jpg",
};
const TRUCK_FALLBACKS = [
  "/img/truck-04.jpg",
  "/img/truck-11.jpg",
  "/img/truck-18.jpg",
  "/img/truck-22.jpg",
];
const DRIVER_FALLBACKS = [
  "/img/driver-maria.jpg",
  "/img/driver-rico.jpg",
  "/img/driver-jun.jpg",
  "/img/driver-liza.jpg",
];

function pickPhoto(named, fallbacks, key) {
  if (named[key]) return named[key];
  const id = String(key || "x");
  const unitMatch = id.match(/(?:unit|truck)\s*0*(\d+)/i);
  if (unitMatch) {
    const n = unitMatch[1].padStart(2, "0");
    const byUnit = named["Unit " + n] || named["Truck " + n];
    if (byUnit) return byUnit;
  }
  let n = 0;
  for (let i = 0; i < id.length; i++) n += id.charCodeAt(i);
  return fallbacks[n % fallbacks.length];
}

function truckPhoto(truck) {
  if (!truck) return TRUCK_FALLBACKS[0];
  return pickPhoto(TRUCK_PHOTOS, TRUCK_FALLBACKS, truck.name || truck.id);
}

function driverPhoto(driver) {
  const name = typeof driver === "string" ? driver : driver && driver.name;
  return pickPhoto(DRIVER_PHOTOS, DRIVER_FALLBACKS, name || "driver");
}
