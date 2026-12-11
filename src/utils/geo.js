const EARTH_RADIUS_KM = 6371;
const toRadians = (degrees) => (degrees * Math.PI) / 180;

// Jarak dua titik dalam kilometer (rumus haversine)
exports.distanceKm = (a, b) => {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
};

// ---- Poligon ----
// Area geofence kecil (meter sampai puluhan km), jadi dihitung pada bidang datar
// lokal (ekuirektangular) di sekitar titik pusat. Cukup akurat dan sederhana.

const METERS_PER_DEGREE = 111320;

// Titik {latitude, longitude} -> {x, y} dalam meter, relatif terhadap titik acuan
const project = (point, origin) => ({
  x: (point.longitude - origin.longitude) * Math.cos(toRadians(origin.latitude)) * METERS_PER_DEGREE,
  y: (point.latitude - origin.latitude) * METERS_PER_DEGREE,
});

const mean = (points) => ({
  latitude: points.reduce((sum, p) => sum + p.latitude, 0) / points.length,
  longitude: points.reduce((sum, p) => sum + p.longitude, 0) / points.length,
});

const projectAll = (polygon) => {
  const origin = mean(polygon);
  return { origin, flat: polygon.map((p) => project(p, origin)) };
};

// Luas dengan tanda (rumus shoelace)
const signedArea = (flat) => {
  let sum = 0;
  for (let i = 0; i < flat.length; i += 1) {
    const a = flat[i];
    const b = flat[(i + 1) % flat.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
};

// Luas dalam meter persegi
exports.polygonAreaSqm = (polygon) => Math.abs(signedArea(projectAll(polygon).flat));

// Titik berat. Poligon tanpa luas jatuh ke rata-rata titik sudut.
exports.polygonCentroid = (polygon) => {
  const { origin, flat } = projectAll(polygon);
  const area = signedArea(flat);
  if (Math.abs(area) < 1e-9) return mean(polygon);

  let cx = 0;
  let cy = 0;
  for (let i = 0; i < flat.length; i += 1) {
    const a = flat[i];
    const b = flat[(i + 1) % flat.length];
    const cross = a.x * b.y - b.x * a.y;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  const factor = 1 / (6 * area);
  return {
    latitude: origin.latitude + (cy * factor) / METERS_PER_DEGREE,
    longitude: origin.longitude +
      (cx * factor) / (METERS_PER_DEGREE * Math.cos(toRadians(origin.latitude))),
  };
};

// Jarak terjauh (meter, dibulatkan ke atas) dari pusat ke sudut poligon
exports.boundingRadiusMeters = (polygon, center) =>
  Math.ceil(Math.max(...polygon.map((p) => exports.distanceKm(center, p) * 1000)));

// Ray casting. Titik tepat di tepi dianggap di dalam.
exports.pointInPolygon = (point, polygon) => {
  const { flat } = projectAll([...polygon, point]);
  const p = flat.at(-1);
  const ring = flat.slice(0, -1);

  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i];
    const b = ring[j];

    // Tepat di ruas a-b
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    const onSegment = Math.abs(cross) < 1e-6 &&
      p.x >= Math.min(a.x, b.x) - 1e-6 && p.x <= Math.max(a.x, b.x) + 1e-6 &&
      p.y >= Math.min(a.y, b.y) - 1e-6 && p.y <= Math.max(a.y, b.y) + 1e-6;
    if (onSegment) return true;

    if ((a.y > p.y) !== (b.y > p.y) &&
        p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
};

const orientation = (a, b, c) => {
  const value = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  if (Math.abs(value) < 1e-9) return 0;
  return value > 0 ? 1 : -1;
};

const onSegment = (a, b, c) =>
  c.x <= Math.max(a.x, b.x) + 1e-9 && c.x >= Math.min(a.x, b.x) - 1e-9 &&
  c.y <= Math.max(a.y, b.y) + 1e-9 && c.y >= Math.min(a.y, b.y) - 1e-9;

const segmentsIntersect = (p1, p2, p3, p4) => {
  const o1 = orientation(p1, p2, p3);
  const o2 = orientation(p1, p2, p4);
  const o3 = orientation(p3, p4, p1);
  const o4 = orientation(p3, p4, p2);

  if (o1 !== o2 && o3 !== o4) return true;
  // Titik sejajar yang bersentuhan atau tumpang tindih
  if (o1 === 0 && onSegment(p1, p2, p3)) return true;
  if (o2 === 0 && onSegment(p1, p2, p4)) return true;
  if (o3 === 0 && onSegment(p3, p4, p1)) return true;
  if (o4 === 0 && onSegment(p3, p4, p2)) return true;
  return false;
};

// Benar jika ada dua sisi yang tidak bersebelahan saling memotong
exports.hasSelfIntersection = (polygon) => {
  const { flat } = projectAll(polygon);
  const n = flat.length;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const adjacent = j === i + 1 || (i === 0 && j === n - 1);
      if (adjacent) continue;
      if (segmentsIntersect(flat[i], flat[(i + 1) % n], flat[j], flat[(j + 1) % n])) return true;
    }
  }
  return false;
};
