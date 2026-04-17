const express = require("express");
const { body } = require("express-validator");
const router = express.Router();

const {
  getAllVendors,
  getVendorById,
  getMyVendorProfile,
  updateVendorProfile,
  updateVendorApproval,
  getVendorDashboard,
  getPublicVendors,
} = require("../controllers/vendorController");

const { authenticate, authorize } = require("../middleware/auth");
const { generalRateLimiter } = require("../middleware/rateLimiter");

/**
 * @swagger
 * tags:
 *   name: Vendors
 *   description: Vendor management endpoints
 */

const updateProfileValidation = [
  body("farmName")
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Farm name must be 2-100 characters"),
  body("farmDescription")
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Description too long"),
  body("farmLocation")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Farm location cannot be empty"),
  body("farmSize")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Farm size must be a positive number"),
  body("contactPhone")
    .optional()
    .trim()
    .isMobilePhone()
    .withMessage("Invalid phone number"),
];

// Public routes
router.get("/", generalRateLimiter, getPublicVendors);
router.get("/:id", generalRateLimiter, getVendorById);

// Authenticated Vendor routes
router.get(
  "/me/profile",
  authenticate,
  authorize("VENDOR"),
  getMyVendorProfile
);
router.get(
  "/me/dashboard",
  authenticate,
  authorize("VENDOR"),
  getVendorDashboard
);
router.patch(
  "/me/profile",
  authenticate,
  authorize("VENDOR"),
  updateProfileValidation,
  updateVendorProfile
);

// Admin only routes
router.get(
  "/admin/all",
  authenticate,
  authorize("ADMIN"),
  getAllVendors
);
router.patch(
  "/admin/:id/approval",
  authenticate,
  authorize("ADMIN"),
  updateVendorApproval
);

module.exports = router;