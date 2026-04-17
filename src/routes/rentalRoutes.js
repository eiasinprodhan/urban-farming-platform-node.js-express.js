const express = require("express");
const { body } = require("express-validator");
const router = express.Router();

const {
  createRentalSpace,
  getAllRentalSpaces,
  getRentalSpaceById,
  updateRentalSpace,
  bookRentalSpace,
  getMyBookings,
  updateBookingStatus,
  getMyRentalSpaces,
} = require("../controllers/rentalController");

const { authenticate, authorize } = require("../middleware/auth");
const { generalRateLimiter } = require("../middleware/rateLimiter");

const rentalSpaceValidation = [
  body("location").trim().notEmpty().withMessage("Location is required"),
  body("size")
    .notEmpty().withMessage("Size is required")
    .isFloat({ min: 1 }).withMessage("Size must be a positive number"),
  body("pricePerMonth")
    .notEmpty().withMessage("Price per month is required")
    .isFloat({ min: 0.01 }).withMessage("Price must be a positive number"),
  body("description").optional().trim().isLength({ max: 2000 }),
  body("amenities").optional().isArray(),
  body("latitude").optional().isFloat({ min: -90, max: 90 }),
  body("longitude").optional().isFloat({ min: -180, max: 180 }),
];

const bookingValidation = [
  body("startDate")
    .notEmpty().withMessage("Start date is required")
    .isISO8601().withMessage("Invalid start date format"),
  body("endDate")
    .notEmpty().withMessage("End date is required")
    .isISO8601().withMessage("Invalid end date format"),
  body("notes").optional().trim().isLength({ max: 500 }),
];

// Public routes
router.get("/", generalRateLimiter, getAllRentalSpaces);
router.get("/:id", generalRateLimiter, getRentalSpaceById);

// Customer routes
router.get(
  "/customer/my-bookings",
  authenticate,
  authorize("CUSTOMER"),
  getMyBookings
);
router.post(
  "/:id/book",
  authenticate,
  authorize("CUSTOMER"),
  bookingValidation,
  bookRentalSpace
);

// Vendor routes
router.get(
  "/vendor/my-spaces",
  authenticate,
  authorize("VENDOR"),
  getMyRentalSpaces
);
router.post(
  "/",
  authenticate,
  authorize("VENDOR"),
  rentalSpaceValidation,
  createRentalSpace
);
router.patch(
  "/:id",
  authenticate,
  authorize("VENDOR"),
  updateRentalSpace
);

// Vendor + Admin: manage bookings
router.patch(
  "/bookings/:bookingId/status",
  authenticate,
  authorize("VENDOR", "ADMIN"),
  updateBookingStatus
);

module.exports = router;