const ApiResponse = require("../utils/apiResponse");

/**
 * Global Error Handler Middleware
 * Must be registered as the last middleware in Express
 */
const errorHandler = (err, req, res, next) => {
  console.error("[ERROR]", {
    message: err.message,
    stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
    path: req.path,
    method: req.method,
    timestamp: new Date().toISOString(),
  });

  // Prisma specific errors
  if (err.code) {
    switch (err.code) {
      case "P2002":
        // Unique constraint violation
        const field = err.meta?.target?.join(", ") || "field";
        return ApiResponse.error(
          res,
          409,
          `Conflict: ${field} already exists`,
          err.meta
        );

      case "P2014":
        return ApiResponse.error(res, 400, "Invalid relation data provided");

      case "P2003":
        return ApiResponse.error(
          res,
          400,
          "Referenced record does not exist",
          err.meta
        );

      case "P2025":
        return ApiResponse.notFound(res, "Record not found");

      default:
        return ApiResponse.error(res, 400, "Database error", {
          code: err.code,
          message: err.message,
        });
    }
  }

  // JWT errors
  if (err.name === "JsonWebTokenError") {
    return ApiResponse.unauthorized(res, "Invalid token");
  }

  if (err.name === "TokenExpiredError") {
    return ApiResponse.unauthorized(res, "Token expired");
  }

  // Validation errors
  if (err.name === "ValidationError") {
    return ApiResponse.validationError(res, err.errors);
  }

  // Default to 500
  return ApiResponse.error(
    res,
    err.statusCode || 500,
    err.message || "Internal server error",
    process.env.NODE_ENV === "development" ? err.stack : null
  );
};

/**
 * 404 Not Found handler
 */
const notFoundHandler = (req, res) => {
  return ApiResponse.notFound(
    res,
    `Route ${req.method} ${req.originalUrl} not found`
  );
};

module.exports = { errorHandler, notFoundHandler };