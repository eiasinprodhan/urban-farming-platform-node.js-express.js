/**
 * Request logger middleware
 */
const requestLogger = (req, res, next) => {
  if (process.env.NODE_ENV !== "test") {
    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} - IP: ${req.ip}`
    );
  }
  next();
};

/**
 * Response timer — standalone version
 * Only use this if Benchmark.middleware() is NOT being used
 * Safely checks before setting header
 */
const responseTimer = (req, res, next) => {
  const startTime = process.hrtime.bigint();

  const onFinish = () => {
    res.removeListener("finish", onFinish);
    res.removeListener("close", onFinish);

    try {
      if (!res.headersSent) {
        const endTime = process.hrtime.bigint();
        const durationMs = (Number(endTime - startTime) / 1_000_000).toFixed(3);
        res.setHeader("X-Response-Time", `${durationMs}ms`);
      }
    } catch (_) {
      // Silently ignore header errors
    }
  };

  res.on("finish", onFinish);
  res.on("close", onFinish);

  next();
};

module.exports = { responseTimer, requestLogger };