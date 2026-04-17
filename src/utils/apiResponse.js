/**
 * Standardized API Response Utility
 * Ensures consistent JSON structure across all endpoints
 */

class ApiResponse {
  /**
   * Success Response
   * @param {object} res - Express response object
   * @param {number} statusCode - HTTP status code
   * @param {string} message - Success message
   * @param {any} data - Response data
   * @param {object} meta - Pagination or extra metadata
   */
  static success(res, statusCode = 200, message = "Success", data = null, meta = null) {
    const response = {
      success: true,
      statusCode,
      message,
      data,
      timestamp: new Date().toISOString(),
    };

    if (meta) {
      response.meta = meta;
    }

    return res.status(statusCode).json(response);
  }

  /**
   * Error Response
   * @param {object} res - Express response object
   * @param {number} statusCode - HTTP status code
   * @param {string} message - Error message
   * @param {any} errors - Detailed errors
   */
  static error(res, statusCode = 500, message = "Internal Server Error", errors = null) {
    const response = {
      success: false,
      statusCode,
      message,
      errors,
      timestamp: new Date().toISOString(),
    };

    return res.status(statusCode).json(response);
  }

  /**
   * Created Response (201)
   */
  static created(res, message = "Resource created successfully", data = null) {
    return this.success(res, 201, message, data);
  }

  /**
   * No Content Response (204)
   */
  static noContent(res) {
    return res.status(204).send();
  }

  /**
   * Unauthorized Response (401)
   */
  static unauthorized(res, message = "Unauthorized access") {
    return this.error(res, 401, message);
  }

  /**
   * Forbidden Response (403)
   */
  static forbidden(res, message = "Access forbidden") {
    return this.error(res, 403, message);
  }

  /**
   * Not Found Response (404)
   */
  static notFound(res, message = "Resource not found") {
    return this.error(res, 404, message);
  }

  /**
   * Validation Error Response (422)
   */
  static validationError(res, errors, message = "Validation failed") {
    return this.error(res, 422, message, errors);
  }

  /**
   * Too Many Requests (429)
   */
  static tooManyRequests(res, message = "Too many requests. Please try again later.") {
    return this.error(res, 429, message);
  }
}

module.exports = ApiResponse;