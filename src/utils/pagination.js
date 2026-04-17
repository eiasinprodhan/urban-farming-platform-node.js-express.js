/**
 * Pagination Utility
 * Handles consistent pagination logic across all listing endpoints
 */

class Pagination {
  /**
   * Parse pagination parameters from query string
   * @param {object} query - Express request query object
   * @returns {object} - Parsed pagination params
   */
  static parseParams(query) {
    const page = Math.max(1, parseInt(query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 10));
    const skip = (page - 1) * limit;

    return { page, limit, skip };
  }

  /**
   * Build pagination metadata
   * @param {number} total - Total count of records
   * @param {number} page - Current page
   * @param {number} limit - Records per page
   * @returns {object} - Pagination metadata
   */
  static buildMeta(total, page, limit) {
    const totalPages = Math.ceil(total / limit);

    return {
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
        nextPage: page < totalPages ? page + 1 : null,
        previousPage: page > 1 ? page - 1 : null,
      },
    };
  }

  /**
   * Apply sorting from query parameters
   * @param {object} query - Express request query
   * @param {Array} allowedFields - Fields that can be sorted
   * @param {string} defaultField - Default sort field
   * @returns {object} - Prisma orderBy object
   */
  static parseSorting(query, allowedFields = [], defaultField = "createdAt") {
    const sortBy = allowedFields.includes(query.sortBy) ? query.sortBy : defaultField;
    const sortOrder = query.sortOrder === "asc" ? "asc" : "desc";

    return { [sortBy]: sortOrder };
  }
}

module.exports = Pagination;