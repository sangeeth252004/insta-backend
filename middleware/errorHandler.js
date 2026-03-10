function errorHandler(err, req, res, next) {
  const message = err?.response?.data?.error?.message || err?.message || 'Internal server error';
  const status = err?.status || err?.response?.status || 500;

  console.error(`[ERROR] ${req.method} ${req.originalUrl} - ${message}`);

  if (res.headersSent) {
    return next(err);
  }

  res.status(status).json({ error: message });
}

module.exports = errorHandler;
