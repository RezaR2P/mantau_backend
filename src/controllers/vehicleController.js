const locationModel = require('../models/locationModel');
const vehicleModel = require('../models/vehicleModel');
const publicId = require('../utils/publicId');
const { buildTrips, downsample } = require('../utils/tripBuilder');
const AppError = require('../utils/AppError');

const MAX_DAY_POINTS = 50000;
const MAX_ROUTE_POINTS = 300;

const toNumber = (value) => (value === null ? null : Number(value));

const readVehicleId = (value) => {
  const id = publicId.parse('vhc', value);
  if (id === null) throw new AppError(400, 'Format ID kendaraan tidak valid');
  return id;
};

const toVehicle = (row) => ({
  id: publicId.format('vhc', row.id),
  name: row.name,
  plate_number: row.plate_number,
  type: row.type,
  device_id: row.device_id === null ? null : publicId.format('dev', row.device_id),
  status: row.status,
  location: row.recorded_at === null ? null : {
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    address: null,
    heading: toNumber(row.heading),
    // Status diam berarti kecepatan terakhir sudah tidak berlaku
    speed_kmh: row.status === 'idle' && row.speed_kmh !== null ? 0 : toNumber(row.speed_kmh),
    updated_at: row.recorded_at.toISOString(),
  },
  stats: null,
});

exports.list = async (req, res) => {
  const { page, limit } = req.filters;
  const { rows, total } = await vehicleModel.findAll({ userId: req.user.id, ...req.filters });

  res.json({
    status: 'success',
    data: {
      vehicles: rows.map(toVehicle),
      pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
    },
  });
};

exports.detail = async (req, res) => {
  const row = await vehicleModel.findById(readVehicleId(req.params.id), req.user.id);
  if (!row) throw new AppError(404, 'Kendaraan tidak ditemukan');
  res.json({ status: 'success', data: toVehicle(row) });
};

exports.getLocation = async (req, res) => {
  const row = await locationModel.findLatestByVehicleId(readVehicleId(req.params.id), req.user.id);
  if (!row) throw new AppError(404, 'Lokasi belum tersedia');

  res.json({
    status: 'success',
    data: {
      vehicle_id: publicId.format('vhc', row.vehicle_id),
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      heading: toNumber(row.heading),
      speed_kmh: toNumber(row.speed_kmh),
      altitude_m: null,
      accuracy_m: null,
      battery_percent: null,
      signal_strength: null,
      updated_at: row.recorded_at.toISOString(),
    },
  });
};

const round = (value, digits = 1) => Number(value.toFixed(digits));

exports.trips = async (req, res) => {
  const vehicleId = readVehicleId(req.params.id);
  const vehicle = await vehicleModel.findById(vehicleId, req.user.id);
  if (!vehicle) throw new AppError(404, 'Kendaraan tidak ditemukan');

  const { date, from, to } = req.day;
  const rows = await locationModel.findByVehicleBetween(
    vehicleId, req.user.id, from, to, MAX_DAY_POINTS);

  const trips = buildTrips(rows.map((row) => ({
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    speedKmh: toNumber(row.speed_kmh),
    time: row.recorded_at.getTime(),
  })));

  const iso = (time) => new Date(time).toISOString();
  const place = (point) => ({ latitude: point.latitude, longitude: point.longitude, address: null });

  res.json({
    status: 'success',
    data: {
      vehicle_id: publicId.format('vhc', vehicleId),
      date,
      summary: {
        total_distance_km: round(trips.reduce((sum, t) => sum + t.distanceKm, 0)),
        total_duration_minutes: trips.reduce((sum, t) => sum + t.durationMinutes, 0),
        max_speed_kmh: round(Math.max(0, ...trips.map((t) => t.maxSpeedKmh))),
        total_trips: trips.length,
      },
      trips: trips.map((trip, i) => ({
        id: `trip_${String(i + 1).padStart(3, '0')}`,
        start_time: iso(trip.points[0].time),
        end_time: iso(trip.points.at(-1).time),
        start_location: place(trip.points[0]),
        end_location: place(trip.points.at(-1)),
        distance_km: round(trip.distanceKm),
        duration_minutes: trip.durationMinutes,
        max_speed_kmh: round(trip.maxSpeedKmh),
        avg_speed_kmh: round(trip.avgSpeedKmh),
        route_points: downsample(trip.points, MAX_ROUTE_POINTS).map((p) => ({
          latitude: p.latitude,
          longitude: p.longitude,
          speed_kmh: p.speedKmh,
          timestamp: iso(p.time),
        })),
        stops: [],
      })),
    },
  });
};

exports.create = async (req, res) => {
  const id = await vehicleModel.create({ userId: req.user.id, ...req.vehicle });
  if (id === null) throw new AppError(409, 'Plat nomor sudah terdaftar');
  res.status(201).json({
    status: 'success',
    data: toVehicle(await vehicleModel.findById(id, req.user.id)),
  });
};
