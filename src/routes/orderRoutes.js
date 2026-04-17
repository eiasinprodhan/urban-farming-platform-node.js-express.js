const express = require("express");
const { body } = require("express-validator");
const router = express.Router();

const {
  createOrder,
  getAllOrders,
  getMyOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
} = require("../controllers/orderController");

const { authenticate, authorize } = require("../middleware/auth");
const { marketplaceRateLimiter } = require("../middleware/rateLimiter");

const orderValidation = [
  body("items")
    .isArray({ min: 1 })
    .withMessage("Order must contain at least one item"),
  body("items.*.produceId")
    .notEmpty()
    .withMessage("Produce ID is required for each item"),
  body("items.*.quantity")
    .isInt({ min: 1 })
    .withMessage("Quantity must be at least 1"),
  body("notes").optional().trim().isLength({ max: 500 }),
];

const statusValidation = [
  body("status")
    .notEmpty()
    .withMessage("Status is required")
    .isIn([
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
      "REFUNDED",
    ])
    .withMessage("Invalid order status"),
];

// Customer routes
router.post(
  "/",
  authenticate,
  authorize("CUSTOMER"),
  marketplaceRateLimiter,
  orderValidation,
  createOrder
);
router.get("/my-orders", authenticate, authorize("CUSTOMER"), getMyOrders);
router.patch(
  "/:id/cancel",
  authenticate,
  authorize("CUSTOMER"),
  cancelOrder
);

// Shared route (customers see own, admins see all)
router.get("/:id", authenticate, authorize("CUSTOMER", "ADMIN", "VENDOR"), getOrderById);

// Admin/Vendor routes
router.get("/", authenticate, authorize("ADMIN", "VENDOR"), getAllOrders);
router.patch(
  "/:id/status",
  authenticate,
  authorize("ADMIN", "VENDOR"),
  statusValidation,
  updateOrderStatus
);

module.exports = router;