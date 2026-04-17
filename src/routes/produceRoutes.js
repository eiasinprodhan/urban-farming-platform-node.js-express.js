const express = require("express");
const { body } = require("express-validator");
const router = express.Router();

const {
  createProduce,
  getAllProduce,
  getProduceById,
  updateProduce,
  deleteProduce,
  getMyProduce,
  updateCertificationStatus,
} = require("../controllers/produceController");

const { authenticate, authorize } = require("../middleware/auth");
const {
  generalRateLimiter,
  marketplaceRateLimiter,
} = require("../middleware/rateLimiter");

/**
 * @swagger
 * tags:
 *   name: Produce
 *   description: Marketplace for organic produce management
 */

const produceValidation = [
  body("name")
    .trim()
    .notEmpty().withMessage("Produce name is required")
    .isLength({ min: 2, max: 150 }).withMessage("Name must be 2-150 characters"),
  body("price")
    .notEmpty().withMessage("Price is required")
    .isFloat({ min: 0.01 }).withMessage("Price must be a positive number"),
  body("availableQuantity")
    .notEmpty().withMessage("Available quantity is required")
    .isInt({ min: 0 }).withMessage("Quantity must be a non-negative integer"),
  body("category")
    .optional()
    .isIn(["VEGETABLES", "FRUITS", "HERBS", "SEEDS", "TOOLS", "FERTILIZERS", "OTHER"])
    .withMessage("Invalid category"),
  body("description").optional().trim().isLength({ max: 2000 }),
  body("unit").optional().trim().isLength({ max: 20 }),
  body("harvestDate").optional().isISO8601().withMessage("Invalid harvest date"),
  body("expiryDate").optional().isISO8601().withMessage("Invalid expiry date"),
];

const updateProduceValidation = [
  body("name").optional().trim().isLength({ min: 2, max: 150 }),
  body("price").optional().isFloat({ min: 0.01 }),
  body("availableQuantity").optional().isInt({ min: 0 }),
  body("category")
    .optional()
    .isIn(["VEGETABLES", "FRUITS", "HERBS", "SEEDS", "TOOLS", "FERTILIZERS", "OTHER"]),
  body("description").optional().trim().isLength({ max: 2000 }),
  body("isActive").optional().isBoolean(),
];

// Public routes
router.get("/", generalRateLimiter, getAllProduce);
router.get("/:id", generalRateLimiter, getProduceById);

// Vendor routes
router.get(
  "/vendor/my-listings",
  authenticate,
  authorize("VENDOR"),
  getMyProduce
);
router.post(
  "/",
  authenticate,
  authorize("VENDOR"),
  marketplaceRateLimiter,
  produceValidation,
  createProduce
);
router.patch(
  "/:id",
  authenticate,
  authorize("VENDOR"),
  updateProduceValidation,
  updateProduce
);
router.delete(
  "/:id",
  authenticate,
  authorize("VENDOR", "ADMIN"),
  deleteProduce
);

// Admin routes
router.patch(
  "/:id/certification",
  authenticate,
  authorize("ADMIN"),
  updateCertificationStatus
);

module.exports = router;