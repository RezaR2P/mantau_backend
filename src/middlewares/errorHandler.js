// Express 5 otomatis meneruskan error dari fungsi async ke sini
module.exports = (err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    status: 'error',
    message: status >= 500 ? 'Terjadi kesalahan server' : err.message,
  });
};
