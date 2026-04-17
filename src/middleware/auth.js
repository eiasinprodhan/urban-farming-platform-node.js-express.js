const jwt = require("jsonwebtoken");
const prisma = require("../config/database");
const ApiResponse = require("../utils/apiResponse");

/**
 * Verify JWT token and attach user to request
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return ApiResponse.unauthorized(res, "No token provided. Please login.");
    }

    const token = authHeader.split(" ")[1];

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === "TokenExpiredError") {
        return ApiResponse.unauthorized(res, "Token expired. Please login again.");
      }
      return ApiResponse.unauthorized(res, "Invalid token.");
    }

    // Fetch user from DB to ensure they still exist and are active
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
      },
    });

    if (!user) {
      return ApiResponse.unauthorized(res, "User no longer exists.");
    }

    if (user.status === "SUSPENDED") {
      return ApiResponse.forbidden(res, "Your account has been suspended.");
    }

    if (user.status === "INACTIVE") {
      return ApiResponse.forbidden(res, "Your account is inactive.");
    }

    req.user = user;
    next();
  } catch (error) {
    return ApiResponse.error(res, 500, "Authentication error", error.message);
  }
};

/**
 * Role-based access control middleware factory
 * @param  {...string} roles - Allowed roles
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return ApiResponse.unauthorized(res, "Please authenticate first.");
    }

    if (!roles.includes(req.user.role)) {
      return ApiResponse.forbidden(
        res,
        `Access denied. Required roles: ${roles.join(", ")}`
      );
    }

    next();
  };
};

/**
 * Check if vendor profile is approved
 */
const requireApprovedVendor = async (req, res, next) => {
  try {
    const vendorProfile = await prisma.vendorProfile.findUnique({
      where: { userId: req.user.id },
    });

    if (!vendorProfile) {
      return ApiResponse.forbidden(res, "Vendor profile not found.");
    }

    if (!vendorProfile.isApproved) {
      return ApiResponse.forbidden(
        res,
        "Your vendor account is pending admin approval."
      );
    }

    req.vendorProfile = vendorProfile;
    next();
  } catch (error) {
    return ApiResponse.error(res, 500, "Vendor verification error", error.message);
  }
};

module.exports = { authenticate, authorize, requireApprovedVendor };