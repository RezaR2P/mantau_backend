const notificationModel = require('../models/notificationModel');
const publicId = require('../utils/publicId');
const AppError = require('../utils/AppError');

const toNumber = (value, fallback, max) => {
  if (value === undefined) return fallback;
  const number = /^\d+$/.test(value) ? Number(value) : 0;
  if (number < 1 || number > max) throw new AppError(400, 'Parameter page atau limit tidak valid');
  return number;
};

// MariaDB mengembalikan kolom JSON sebagai teks, MySQL sebagai objek
const parseData = (value) => (typeof value === 'string' ? JSON.parse(value) : value);

const toNotification = (row) => ({
  id: publicId.format('notif', row.id),
  type: row.type,
  title: row.title,
  message: row.message,
  vehicle_id: row.vehicle_id === null ? null : publicId.format('vhc', row.vehicle_id),
  is_read: Boolean(row.is_read),
  data: parseData(row.data) ?? {},
  created_at: row.created_at.toISOString(),
});

exports.list = async (req, res) => {
  const { read } = req.query;
  if (read !== undefined && read !== 'true' && read !== 'false') {
    throw new AppError(400, 'Parameter read harus true atau false');
  }
  const page = toNumber(req.query.page, 1, 100000);
  const limit = toNumber(req.query.limit, 20, 100);

  const { rows, total } = await notificationModel.findAll({
    userId: req.user.id,
    read: read === undefined ? undefined : read === 'true',
    page,
    limit,
  });

  res.json({
    status: 'success',
    data: {
      notifications: rows.map(toNotification),
      pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
    },
  });
};

exports.markRead = async (req, res) => {
  const id = publicId.parse('notif', req.params.id);
  if (id === null) throw new AppError(400, 'Format ID notifikasi tidak valid');
  if (!(await notificationModel.markRead(id, req.user.id))) {
    throw new AppError(404, 'Notifikasi tidak ditemukan');
  }
  res.json({ status: 'success' });
};

exports.markAllRead = async (req, res) => {
  await notificationModel.markAllRead(req.user.id);
  res.json({ status: 'success' });
};
