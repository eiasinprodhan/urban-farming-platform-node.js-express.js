const express = require("express");
const { body } = require("express-validator");
const router = express.Router();

const {
  createTracking,
  getMyTrackings,
  getTrackingById,
  updateTracking,
  deleteTracking,
  addHealthLog,
  getHealthLogs,
  getUpcomingHarvests,
  getAllTrackingsAdmin,
} = require("../controllers/trackingController");

const { authenticate, authorize } = require("../middleware/auth");
const { generalRateLimiter } = require("../middleware/rateLimiter");

const trackingValidation = [
  body("plantName")
    .trim()
    .notEmpty()
    .withMessage("Plant name is required")
    .isLength({ min: 2, max: 100 })
    .withMessage("Plant name must be 2-100 characters"),
  body("plantingDate")
    .notEmpty()
    .withMessage("Planting date is required")
    .isISO8601()
    .withMessage("Invalid planting date format"),
  body("healthStatus")
    .optional()
    .isIn(["EXCELLENT", "GOOD", "FAIR", "POOR", "CRITICAL"])
    .withMessage("Invalid health status"),
  body("expectedHarvest")
    .optional()
    .isISO8601()
    .withMessage("Invalid expected harvest date"),
  body("plantSpecies").optional().trim().isLength({ max: 100 }),
  body("growthStage").optional().trim().isLength({ max: 50 }),
  body("notes").optional().trim().isLength({ max: 2000 }),
  body("imageUrl").optional().isURL().withMessage("Invalid image URL"),
  body("produceId").optional().isUUID().withMessage("Invalid produce ID"),
  body("bookingId").optional().isUUID().withMessage("Invalid booking ID"),
];

const updateTrackingValidation = [
  body("plantName").optional().trim().isLength({ min: 2, max: 100 }),
  body("healthStatus")
    .optional()
    .isIn(["EXCELLENT", "GOOD", "FAIR", "POOR", "CRITICAL"]),
  body("expectedHarvest").optional().isISO8601(),
  body("actualHarvest").optional().isISO8601(),
  body("growthStage").optional().trim().isLength({ max: 50 }),
  body("notes").optional().trim().isLength({ max: 2000 }),
  body("imageUrl").optional().isURL(),
];

const healthLogValidation = [
  body("healthStatus")
    .notEmpty()
    .withMessage("Health status is required")
    .isIn(["EXCELLENT", "GOOD", "FAIR", "POOR", "CRITICAL"])
    .withMessage("Invalid health status"),
  body("description").optional().trim().isLength({ max: 1000 }),
  body("imageUrl").optional().isURL().withMessage("Invalid image URL"),
];

// Customer routes
router.get(
  "/",
  authenticate,
  authorize("CUSTOMER", "VENDOR"),
  generalRateLimiter,
  getMyTrackings
);
router.get(
  "/upcoming-harvests",
  authenticate,
  authorize("CUSTOMER", "VENDOR"),
  getUpcomingHarvests
);
router.get(
  "/:id",
  authenticate,
  authorize("CUSTOMER", "VENDOR", "ADMIN"),
  getTrackingById
);
router.post(
  "/",
  authenticate,
  authorize("CUSTOMER", "VENDOR"),
  trackingValidation,
  createTracking
);
router.patch(
  "/:id",
  authenticate,
  authorize("CUSTOMER", "VENDOR"),
  updateTrackingValidation,
  updateTracking
);
router.delete(
  "/:id",
  authenticate,
  authorize("CUSTOMER", "VENDOR", "ADMIN"),
  deleteTracking
);

// Health logs
router.post(
  "/:id/health-logs",
  authenticate,
  authorize("CUSTOMER", "VENDOR"),
  healthLogValidation,
  addHealthLog
);
router.get(
  "/:id/health-logs",
  authenticate,
  authorize("CUSTOMER", "VENDOR", "ADMIN"),
  getHealthLogs
);

// Admin routes
router.get(
  "/admin/all",
  authenticate,
  authorize("ADMIN"),
  getAllTrackingsAdmin
);

module.exports = router;