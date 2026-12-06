export function requestLogger(req, res, next) {
  const start = performance.now();
  res.on("finish", () => {
    const duration = (performance.now() - start).toFixed(1);
    console.log(
      `${req.method} ${req.originalUrl} ${res.statusCode} ${duration} ms`,
    );
  });
  next();
}
