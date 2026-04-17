const { validationResult } = require("express-validator");
const prisma = require("../config/database");
const ApiResponse = require("../utils/apiResponse");
const Pagination = require("../utils/pagination");

/**
 * Create a new order
 */
const createOrder = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { items, notes } = req.body;
    // items: [{ produceId, quantity }]

    if (!items || items.length === 0) {
      return ApiResponse.error(res, 400, "Order must contain at least one item");
    }

    // Validate all produce items exist and have sufficient quantity
    const produceIds = items.map((item) => item.produceId);
    const produceList = await prisma.produce.findMany({
      where: {
        id: { in: produceIds },
        isActive: true,
      },
    });

    if (produceList.length !== produceIds.length) {
      return ApiResponse.error(
        res,
        400,
        "One or more produce items are unavailable or do not exist"
      );
    }

    // Check quantities and calculate total
    const orderItems = [];
    let totalAmount = 0;

    for (const item of items) {
      const produce = produceList.find((p) => p.id === item.produceId);

      if (produce.availableQuantity < item.quantity) {
        return ApiResponse.error(
          res,
          400,
          `Insufficient quantity for "${produce.name}". Available: ${produce.availableQuantity}`
        );
      }

      const unitPrice = parseFloat(produce.price);
      const totalPrice = unitPrice * item.quantity;
      totalAmount += totalPrice;

      orderItems.push({
        produceId: item.produceId,
        quantity: item.quantity,
        unitPrice,
        totalPrice,
      });
    }

    // Create order with items in a transaction
    const order = await prisma.$transaction(async (tx) => {
      // Create order
      const newOrder = await tx.order.create({
        data: {
          userId: req.user.id,
          totalAmount,
          status: "PENDING",
          notes,
          orderItems: {
            create: orderItems,
          },
        },
        include: {
          orderItems: {
            include: {
              produce: {
                select: {
                  name: true,
                  unit: true,
                  vendor: {
                    select: { farmName: true },
                  },
                },
              },
            },
          },
        },
      });

      // Decrement available quantities
      for (const item of items) {
        await tx.produce.update({
          where: { id: item.produceId },
          data: {
            availableQuantity: { decrement: item.quantity },
          },
        });
      }

      return newOrder;
    });

    return ApiResponse.created(res, "Order placed successfully", order);
  } catch (error) {
    next(error);
  }
};

/**
 * Get all orders (Admin)
 */
const getAllOrders = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);
    const { status, userId, sortBy, sortOrder } = req.query;

    const where = {};
    if (status) where.status = status.toUpperCase();
    if (userId) where.userId = userId;

    const allowedSortFields = ["orderDate", "totalAmount", "status"];
    const orderBy = Pagination.parseSorting(
      { sortBy, sortOrder },
      allowedSortFields,
      "orderDate"
    );

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: { select: { name: true, email: true } },
          orderItems: {
            include: {
              produce: {
                select: {
                  name: true,
                  vendor: { select: { farmName: true } },
                },
              },
            },
          },
        },
        orderBy,
      }),
      prisma.order.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Orders retrieved successfully",
      orders,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get customer's own orders
 */
const getMyOrders = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);
    const { status } = req.query;

    const where = { userId: req.user.id };
    if (status) where.status = status.toUpperCase();

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip,
        take: limit,
        include: {
          orderItems: {
            include: {
              produce: {
                select: {
                  name: true,
                  unit: true,
                  imageUrl: true,
                  vendor: {
                    select: { farmName: true, farmLocation: true },
                  },
                },
              },
            },
          },
        },
        orderBy: { orderDate: "desc" },
      }),
      prisma.order.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Your orders retrieved successfully",
      orders,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get single order by ID
 */
const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        user: { select: { name: true, email: true } },
        orderItems: {
          include: {
            produce: {
              include: {
                vendor: {
                  select: {
                    farmName: true,
                    farmLocation: true,
                    contactPhone: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!order) {
      return ApiResponse.notFound(res, "Order not found");
    }

    // Customers can only see their own orders
    if (req.user.role === "CUSTOMER" && order.userId !== req.user.id) {
      return ApiResponse.forbidden(res, "Access denied");
    }

    return ApiResponse.success(res, 200, "Order retrieved successfully", order);
  } catch (error) {
    next(error);
  }
};

/**
 * Update order status (Admin/Vendor)
 */
const updateOrderStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { orderItems: true },
    });

    if (!order) {
      return ApiResponse.notFound(res, "Order not found");
    }

    const validTransitions = {
      PENDING: ["CONFIRMED", "CANCELLED"],
      CONFIRMED: ["PROCESSING", "CANCELLED"],
      PROCESSING: ["SHIPPED", "CANCELLED"],
      SHIPPED: ["DELIVERED"],
      DELIVERED: ["REFUNDED"],
      CANCELLED: [],
      REFUNDED: [],
    };

    if (!validTransitions[order.status]?.includes(status)) {
      return ApiResponse.error(
        res,
        400,
        `Cannot transition from ${order.status} to ${status}`
      );
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id },
        data: { status },
      });

      // Restore quantities if cancelled
      if (status === "CANCELLED") {
        for (const item of order.orderItems) {
          await tx.produce.update({
            where: { id: item.produceId },
            data: { availableQuantity: { increment: item.quantity } },
          });
        }
      }

      return updated;
    });

    return ApiResponse.success(
      res,
      200,
      "Order status updated successfully",
      updatedOrder
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Cancel an order (Customer - own orders, PENDING only)
 */
const cancelOrder = async (req, res, next) => {
  try {
    const { id } = req.params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { orderItems: true },
    });

    if (!order) {
      return ApiResponse.notFound(res, "Order not found");
    }

    if (order.userId !== req.user.id) {
      return ApiResponse.forbidden(res, "You can only cancel your own orders");
    }

    if (order.status !== "PENDING") {
      return ApiResponse.error(
        res,
        400,
        "Only pending orders can be cancelled"
      );
    }

    const cancelledOrder = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id },
        data: { status: "CANCELLED" },
      });

      for (const item of order.orderItems) {
        await tx.produce.update({
          where: { id: item.produceId },
          data: { availableQuantity: { increment: item.quantity } },
        });
      }

      return updated;
    });

    return ApiResponse.success(res, 200, "Order cancelled successfully", cancelledOrder);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createOrder,
  getAllOrders,
  getMyOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
};