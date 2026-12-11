const AppError = require('../utils/AppError');
const publicId = require('../utils/publicId');
const geo = require('../utils/geo');

const TYPES = ['enter', 'exit', 'both'];
const MIN_RADIUS = 50;
const MAX_RADIUS = 50000;
const MAX_VEHICLES = 100;
const SHAPES = ['circle', 'polygon'];
const MIN_POINTS = 3;
const MAX_POINTS = 50;
const MIN_AREA_SQM = 100;

const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;

const readCircle = ({ center, radius_meters }) => {
  if (!center || !inRange(center.latitude, -90, 90) || !inRange(center.longitude, -180, 180)) {
    throw new AppError(400, 'Titik pusat tidak valid');
  }
  if (!Number.isInteger(radius_meters) || !inRange(radius_meters, MIN_RADIUS, MAX_RADIUS)) {
    throw new AppError(400, `Radius harus bilangan bulat ${MIN_RADIUS}-${MAX_RADIUS} meter`);
  }
  return {
    latitude: center.latitude,
    longitude: center.longitude,
    radiusMeters: radius_meters,
    polygon: null,
  };
};

const samePoint = (a, b) => a.latitude === b.latitude && a.longitude === b.longitude;

// Pusat dan radius poligon dihitung server, bukan dari kiriman klien
const readPolygon = ({ polygon }) => {
  if (!Array.isArray(polygon)) throw new AppError(400, 'polygon wajib berupa daftar titik');

  const points = polygon.map((point) => (point && typeof point === 'object'
    ? { latitude: point.latitude, longitude: point.longitude }
    : null));
  if (points.some((p) => p === null || !inRange(p.latitude, -90, 90) || !inRange(p.longitude, -180, 180))) {
    throw new AppError(400, 'Titik poligon tidak valid');
  }

  // Titik penutup yang sama dengan titik awal boleh dikirim, tidak wajib
  if (points.length > 1 && samePoint(points[0], points.at(-1))) points.pop();

  if (points.length < MIN_POINTS || points.length > MAX_POINTS) {
    throw new AppError(400, `Poligon harus ${MIN_POINTS}-${MAX_POINTS} titik`);
  }
  if (points.some((p, i) => samePoint(p, points[(i + 1) % points.length]))) {
    throw new AppError(400, 'Titik poligon yang berurutan tidak boleh sama');
  }
  if (geo.hasSelfIntersection(points)) {
    throw new AppError(400, 'Sisi poligon tidak boleh saling berpotongan');
  }
  if (geo.polygonAreaSqm(points) < MIN_AREA_SQM) {
    throw new AppError(400, `Luas poligon minimal ${MIN_AREA_SQM} meter persegi`);
  }

  const center = geo.polygonCentroid(points);
  const radiusMeters = geo.boundingRadiusMeters(points, center);
  if (radiusMeters > MAX_RADIUS) {
    throw new AppError(400, `Poligon terlalu besar, jangkauan maksimal ${MAX_RADIUS} meter`);
  }

  return {
    latitude: center.latitude,
    longitude: center.longitude,
    radiusMeters,
    polygon: points,
  };
};

exports.validateGeofence = (req, res, next) => {
  const body = req.body || {};
  const { name, shape = 'circle', type, vehicle_ids = [], is_active = true } = body;

  if (typeof name !== 'string' || name.trim().length === 0 || name.trim().length > 100) {
    throw new AppError(400, 'Nama wajib diisi, maksimal 100 karakter');
  }
  if (!SHAPES.includes(shape)) throw new AppError(400, 'shape harus circle atau polygon');
  const area = shape === 'polygon' ? readPolygon(body) : readCircle(body);

  if (!TYPES.includes(type)) throw new AppError(400, 'Tipe harus enter, exit, atau both');
  if (typeof is_active !== 'boolean') throw new AppError(400, 'is_active harus true atau false');
  if (!Array.isArray(vehicle_ids) || vehicle_ids.length > MAX_VEHICLES) {
    throw new AppError(400, 'vehicle_ids tidak valid');
  }

  const vehicleIds = vehicle_ids.map((value) => publicId.parse('vhc', value));
  if (vehicleIds.includes(null)) throw new AppError(400, 'Format ID kendaraan tidak valid');

  req.geofence = {
    name: name.trim(),
    shape,
    ...area,
    type,
    isActive: is_active,
    vehicleIds: [...new Set(vehicleIds)],
  };
  next();
};
