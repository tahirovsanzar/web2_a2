module.exports = function logger(req, res, next) {
  const timestamp = new Date().toISOString();
  const started = Date.now();
  res.on('finish', () => {
    console.log(`[${timestamp}] ${req.id.slice(0, 8)} ${req.method} ${req.originalUrl} ${res.statusCode} - ${Date.now() - started}ms`);
  });
  next();
};
