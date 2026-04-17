const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { validationResult } = require("express-validator");
const prisma = require("../config/database");
const ApiResponse = require("../utils/apiResponse");

/**
 * Generate JWT Token
 */
const generateToken = (user) => {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
};

/**
 * Register a new user
 */
const register = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { name, email, password, role } = req.body;

    // Prevent registering as ADMIN
    const allowedRoles = ["VENDOR", "CUSTOMER"];
    if (role && !allowedRoles.includes(role)) {
      return ApiResponse.validationError(res, [
        { msg: "Role must be either VENDOR or CUSTOMER" },
      ]);
    }

    // Check for existing user
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return ApiResponse.error(
        res,
        409,
        "An account with this email already exists"
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: role || "CUSTOMER",
        status: "ACTIVE",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });

    // If registering as vendor, create vendor profile stub
    if (user.role === "VENDOR") {
      await prisma.vendorProfile.create({
        data: {
          userId: user.id,
          farmName: `${name}'s Farm`,
          farmLocation: "Not specified",
          certificationStatus: "PENDING",
          isApproved: false,
        },
      });
    }

    const token = generateToken(user);

    return ApiResponse.created(res, "Registration successful", {
      user,
      token,
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Login with email and password
 */
const login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { email, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
      // Use select to avoid include+select conflict
      select: {
        id: true,
        name: true,
        email: true,
        password: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        vendorProfile: {
          select: {
            id: true,
            farmName: true,
            certificationStatus: true,
            isApproved: true,
            farmLocation: true,
          },
        },
      },
    });

    if (!user) {
      return ApiResponse.unauthorized(res, "Invalid email or password");
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return ApiResponse.unauthorized(res, "Invalid email or password");
    }

    if (user.status === "SUSPENDED") {
      return ApiResponse.forbidden(res, "Your account has been suspended");
    }

    if (user.status === "INACTIVE") {
      return ApiResponse.forbidden(res, "Your account is inactive");
    }

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;
    const token = generateToken(user);

    return ApiResponse.success(res, 200, "Login successful", {
      user: userWithoutPassword,
      token,
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get current authenticated user profile
 * FIX: Use select only — do NOT combine include + select
 */
const getProfile = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      // ✅ select only — no include
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        vendorProfile: {
          select: {
            id: true,
            farmName: true,
            farmDescription: true,
            farmLocation: true,
            farmSize: true,
            contactPhone: true,
            certificationStatus: true,
            isApproved: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!user) {
      return ApiResponse.notFound(res, "User not found");
    }

    return ApiResponse.success(res, 200, "Profile retrieved successfully", user);
  } catch (error) {
    next(error);
  }
};

/**
 * Change user password
 */
const changePassword = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { currentPassword, newPassword } = req.body;

    // Fetch with password field
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, password: true },
    });

    if (!user) {
      return ApiResponse.notFound(res, "User not found");
    }

    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) {
      return ApiResponse.error(res, 400, "Current password is incorrect");
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    await prisma.user.update({
      where: { id: req.user.id },
      data: { password: hashedPassword },
    });

    return ApiResponse.success(res, 200, "Password changed successfully");
  } catch (error) {
    next(error);
  }
};

module.exports = { register, login, getProfile, changePassword };