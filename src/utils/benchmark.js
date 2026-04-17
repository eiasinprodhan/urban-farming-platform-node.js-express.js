/**
 * Benchmark Utility
 * Tracks and reports API response timing
 */

const os = require("os");

class Benchmark {
  constructor() {
    this.results = [];
  }

  /**
   * Start timing a named benchmark
   * @param {string} label
   * @returns {function} stop function
   */
  start(label) {
    const startTime = process.hrtime.bigint();
    const startMemory = process.memoryUsage();

    return () => {
      const endTime = process.hrtime.bigint();
      const endMemory = process.memoryUsage();
      const durationMs = Number(endTime - startTime) / 1_000_000;

      const result = {
        label,
        durationMs: parseFloat(durationMs.toFixed(3)),
        memoryDeltaMB: parseFloat(
          (
            (endMemory.heapUsed - startMemory.heapUsed) /
            1024 /
            1024
          ).toFixed(3)
        ),
        timestamp: new Date().toISOString(),
      };

      this.results.push(result);
      return result;
    };
  }

  /**
   * Express middleware to time all requests
   * Safe header setting — checks headersSent before writing
   */
  middleware() {
    return (req, res, next) => {
      const startTime = process.hrtime.bigint();

      const onFinish = () => {
        // Remove listeners to prevent duplicate calls
        res.removeListener("finish", onFinish);
        res.removeListener("close", onFinish);

        const endTime = process.hrtime.bigint();
        const durationMs = Number(endTime - startTime) / 1_000_000;
        const durationFormatted = durationMs.toFixed(3);

        // Only set header if response hasn't been sent yet
        try {
          if (!res.headersSent) {
            res.setHeader("X-Response-Time", `${durationFormatted}ms`);
          }
        } catch (_) {
          // Silently ignore — headers already sent
        }

        if (process.env.NODE_ENV === "development") {
          console.log(
            `[BENCHMARK] ${req.method} ${req.originalUrl}` +
              ` - ${durationFormatted}ms - ${res.statusCode}`
          );
        }

        // Store in results array
        this.results.push({
          label: `${req.method} ${req.originalUrl}`,
          durationMs: parseFloat(durationFormatted),
          statusCode: res.statusCode,
          timestamp: new Date().toISOString(),
        });

        // Cap at 500 entries to prevent memory bloat
        if (this.results.length > 500) {
          this.results = this.results.slice(-500);
        }
      };

      res.on("finish", onFinish);
      res.on("close", onFinish);

      next();
    };
  }

  /**
   * Generate a benchmark summary report
   */
  generateReport() {
    if (this.results.length === 0) {
      return {
        summary: "No benchmark data available yet.",
        results: [],
      };
    }

    const durations = this.results.map((r) => r.durationMs);
    const avgDuration =
      durations.reduce((sum, d) => sum + d, 0) / durations.length;

    // Group by route
    const routeStats = this.results.reduce((acc, r) => {
      const key = r.label;
      if (!acc[key]) {
        acc[key] = { count: 0, totalMs: 0, minMs: Infinity, maxMs: -Infinity };
      }
      acc[key].count++;
      acc[key].totalMs += r.durationMs;
      acc[key].minMs = Math.min(acc[key].minMs, r.durationMs);
      acc[key].maxMs = Math.max(acc[key].maxMs, r.durationMs);
      return acc;
    }, {});

    const routeSummary = Object.entries(routeStats).map(([route, stats]) => ({
      route,
      requests: stats.count,
      avgMs: parseFloat((stats.totalMs / stats.count).toFixed(3)),
      minMs: stats.minMs,
      maxMs: stats.maxMs,
    }));

    return {
      summary: {
        totalRequests: this.results.length,
        averageDurationMs: parseFloat(avgDuration.toFixed(3)),
        maxDurationMs: Math.max(...durations),
        minDurationMs: Math.min(...durations),
        systemInfo: {
          platform: os.platform(),
          cpus: os.cpus().length,
          totalMemoryMB: parseFloat(
            (os.totalmem() / 1024 / 1024).toFixed(2)
          ),
          freeMemoryMB: parseFloat(
            (os.freemem() / 1024 / 1024).toFixed(2)
          ),
          nodeVersion: process.version,
          uptime: `${Math.floor(process.uptime())}s`,
        },
      },
      routeSummary,
      recentResults: this.results.slice(-20),
    };
  }
}

// Export singleton instance
module.exports = new Benchmark();