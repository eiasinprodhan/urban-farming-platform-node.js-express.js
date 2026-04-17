const express = require("express");
const { body } = require("express-validator");
const router = express.Router();

const {
  submitCertification,
  getAllCertifications,
  getMyCertifications,
  getCertificationById,
  reviewCertification,
  deleteCertification,
  getCertificationStats,
} = require("../controllers/certificationController");

const { authenticate, authorize } = require("../middleware/auth");
const { strictRateLimiter } = require("../middleware/rateLimiter");

const submitCertValidation = [
  body("certifyingAgency")
    .trim()
    .notEmpty()
    .withMessage("Certifying agency is required")
    .isLength({ min: 2, max: 200 })
    .withMessage("Agency name must be 2-200 characters"),
  body("certificationDate")
    .notEmpty()
    .withMessage("Certification date is required")
    .isISO8601()
    .withMessage("Invalid certification date format"),
  body("certificationNumber")
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage("Certification number too long"),
  body("expiryDate")
    .optional()
    .isISO8601()
    .withMessage("Invalid expiry date format"),
  body("documentUrl")
    .optional()
    .isURL()
    .withMessage("Document URL must be a valid URL"),
];

const reviewCertValidation = [
  body("status")
    .notEmpty()
    .withMessage("Status is required")
    .isIn(["APPROVED", "REJECTED", "EXPIRED"])
    .withMessage("Status must be APPROVED, REJECTED, or EXPIRED"),
  body("adminNotes")
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Admin notes too long"),
];

// Admin routes
router.get(
  "/",
  authenticate,
  authorize("ADMIN"),
  getAllCertifications
);
router.get(
  "/stats",
  authenticate,
  authorize("ADMIN"),
  getCertificationStats
);
router.patch(
  "/:id/review",
  authenticate,
  authorize("ADMIN"),
  reviewCertValidation,
  reviewCertification
);

// Vendor routes
router.get(
  "/my-certifications",
  authenticate,
  authorize("VENDOR"),
  getMyCertifications
);
router.post(
  "/",
  authenticate,
  authorize("VENDOR"),
  strictRateLimiter,
  submitCertValidation,
  submitCertification
);
router.delete(
  "/:id",
  authenticate,
  authorize("VENDOR", "ADMIN"),
  deleteCertification
);

// Shared: vendor sees own, admin sees all
router.get(
  "/:id",
  authenticate,
  authorize("VENDOR", "ADMIN"),
  getCertificationById
);

module.exports = router;