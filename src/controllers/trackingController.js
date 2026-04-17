const { validationResult } = require("express-validator");
const prisma = require("../config/database");
const ApiResponse = require("../utils/apiResponse");
const Pagination = require("../utils/pagination");

/**
 * @swagger
 * tags:
 *   name: PlantTracking
 *   description: Real-time plant growth and health tracking
 */

/**
 * Create a new plant tracking entry
 */
const createTracking = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const {
      plantName,
      plantSpecies,
      plantingDate,
      expectedHarvest,
      healthStatus,
      growthStage,
      notes,
      imageUrl,
      produceId,
      bookingId,
    } = req.body;

    // Validate booking belongs to user if provided
    if (bookingId) {
      const booking = await prisma.rentalBooking.findUnique({
        where: { id: bookingId },
      });

      if (!booking) {
        return ApiResponse.notFound(res, "Rental booking not found");
      }

      if (booking.userId !== req.user.id) {
        return ApiResponse.forbidden(
          res,
          "You can only track plants in your own rental spaces"
        );
      }
    }

    // Validate produce exists if provided
    if (produceId) {
      const produce = await prisma.produce.findUnique({
        where: { id: produceId },
      });
      if (!produce) {
        return ApiResponse.notFound(res, "Produce not found");
      }
    }

    const tracking = await prisma.plantTracking.create({
      data: {
        userId: req.user.id,
        plantName,
        plantSpecies,
        plantingDate: new Date(plantingDate),
        expectedHarvest: expectedHarvest ? new Date(expectedHarvest) : null,
        healthStatus: healthStatus || "GOOD",
        growthStage,
        notes,
        imageUrl,
        produceId: produceId || null,
        bookingId: bookingId || null,
      },
      include: {
        produce: {
          select: { name: true, category: true },
        },
        booking: {
          select: {
            startDate: true,
            endDate: true,
            rentalSpace: {
              select: { location: true, size: true },
            },
          },
        },
      },
    });

    return ApiResponse.created(res, "Plant tracking created successfully", tracking);
  } catch (error) {
    next(error);
  }
};

/**
 * Get all user's plant trackings
 */
const getMyTrackings = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);
    const { healthStatus, growthStage, bookingId, search } = req.query;

    const where = { userId: req.user.id };

    if (healthStatus) {
      where.healthStatus = healthStatus.toUpperCase();
    }

    if (growthStage) {
      where.growthStage = { contains: growthStage, mode: "insensitive" };
    }

    if (bookingId) {
      where.bookingId = bookingId;
    }

    if (search) {
      where.OR = [
        { plantName: { contains: search, mode: "insensitive" } },
        { plantSpecies: { contains: search, mode: "insensitive" } },
      ];
    }

    const [trackings, total] = await Promise.all([
      prisma.plantTracking.findMany({
        where,
        skip,
        take: limit,
        include: {
          produce: {
            select: { name: true, category: true, vendor: { select: { farmName: true } } },
          },
          booking: {
            select: {
              startDate: true,
              endDate: true,
              rentalSpace: { select: { location: true } },
            },
          },
          healthLogs: {
            orderBy: { recordedAt: "desc" },
            take: 1,
          },
          _count: { select: { healthLogs: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.plantTracking.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Plant trackings retrieved successfully",
      trackings,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get single tracking by ID
 */
const getTrackingById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const tracking = await prisma.plantTracking.findUnique({
      where: { id },
      include: {
        produce: {
          select: {
            name: true,
            category: true,
            vendor: { select: { farmName: true, farmLocation: true } },
          },
        },
        booking: {
          select: {
            startDate: true,
            endDate: true,
            rentalSpace: { select: { location: true, size: true } },
          },
        },
        healthLogs: {
          orderBy: { recordedAt: "desc" },
        },
      },
    });

    if (!tracking) {
      return ApiResponse.notFound(res, "Plant tracking not found");
    }

    if (tracking.userId !== req.user.id && req.user.role !== "ADMIN") {
      return ApiResponse.forbidden(res, "Access denied");
    }

    return ApiResponse.success(
      res,
      200,
      "Plant tracking retrieved successfully",
      tracking
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Update plant tracking
 */
const updateTracking = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { id } = req.params;
    const {
      plantName,
      plantSpecies,
      expectedHarvest,
      actualHarvest,
      healthStatus,
      growthStage,
      notes,
      imageUrl,
    } = req.body;

    const tracking = await prisma.plantTracking.findUnique({ where: { id } });

    if (!tracking) {
      return ApiResponse.notFound(res, "Plant tracking not found");
    }

    if (tracking.userId !== req.user.id && req.user.role !== "ADMIN") {
      return ApiResponse.forbidden(res, "You can only update your own plant trackings");
    }

    const updatedTracking = await prisma.plantTracking.update({
      where: { id },
      data: {
        ...(plantName && { plantName }),
        ...(plantSpecies !== undefined && { plantSpecies }),
        ...(expectedHarvest !== undefined && {
          expectedHarvest: expectedHarvest ? new Date(expectedHarvest) : null,
        }),
        ...(actualHarvest !== undefined && {
          actualHarvest: actualHarvest ? new Date(actualHarvest) : null,
        }),
        ...(healthStatus && { healthStatus }),
        ...(growthStage !== undefined && { growthStage }),
        ...(notes !== undefined && { notes }),
        ...(imageUrl !== undefined && { imageUrl }),
      },
    });

    return ApiResponse.success(
      res,
      200,
      "Plant tracking updated successfully",
      updatedTracking
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Delete plant tracking
 */
const deleteTracking = async (req, res, next) => {
  try {
    const { id } = req.params;

    const tracking = await prisma.plantTracking.findUnique({ where: { id } });

    if (!tracking) {
      return ApiResponse.notFound(res, "Plant tracking not found");
    }

    if (tracking.userId !== req.user.id && req.user.role !== "ADMIN") {
      return ApiResponse.forbidden(res, "You can only delete your own plant trackings");
    }

    await prisma.plantTracking.delete({ where: { id } });

    return ApiResponse.success(res, 200, "Plant tracking deleted successfully");
  } catch (error) {
    next(error);
  }
};

/**
 * Add a health log to a tracking entry
 */
const addHealthLog = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { id } = req.params;
    const { healthStatus, description, imageUrl } = req.body;

    const tracking = await prisma.plantTracking.findUnique({ where: { id } });

    if (!tracking) {
      return ApiResponse.notFound(res, "Plant tracking not found");
    }

    if (tracking.userId !== req.user.id) {
      return ApiResponse.forbidden(res, "Access denied");
    }

    // Create health log and update tracking's current health status
    const [healthLog] = await prisma.$transaction([
      prisma.plantHealthLog.create({
        data: {
          trackingId: id,
          healthStatus,
          description,
          imageUrl,
          recordedAt: new Date(),
        },
      }),
      prisma.plantTracking.update({
        where: { id },
        data: { healthStatus },
      }),
    ]);

    return ApiResponse.created(res, "Health log added successfully", healthLog);
  } catch (error) {
    next(error);
  }
};

/**
 * Get all health logs for a tracking
 */
const getHealthLogs = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { page, limit, skip } = Pagination.parseParams(req.query);

    const tracking = await prisma.plantTracking.findUnique({ where: { id } });

    if (!tracking) {
      return ApiResponse.notFound(res, "Plant tracking not found");
    }

    if (tracking.userId !== req.user.id && req.user.role !== "ADMIN") {
      return ApiResponse.forbidden(res, "Access denied");
    }

    const [logs, total] = await Promise.all([
      prisma.plantHealthLog.findMany({
        where: { trackingId: id },
        skip,
        take: limit,
        orderBy: { recordedAt: "desc" },
      }),
      prisma.plantHealthLog.count({ where: { trackingId: id } }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Health logs retrieved successfully",
      logs,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get plants due for harvest (upcoming harvests)
 */
const getUpcomingHarvests = async (req, res, next) => {
  try {
    const { days = 30 } = req.query;
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + parseInt(days));

    const trackings = await prisma.plantTracking.findMany({
      where: {
        userId: req.user.id,
        actualHarvest: null,
        expectedHarvest: {
          gte: new Date(),
          lte: futureDate,
        },
      },
      include: {
        produce: { select: { name: true, category: true } },
        booking: {
          select: {
            rentalSpace: { select: { location: true } },
          },
        },
      },
      orderBy: { expectedHarvest: "asc" },
    });

    return ApiResponse.success(
      res,
      200,
      `Upcoming harvests in the next ${days} days`,
      trackings
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get admin overview of all plant trackings
 */
const getAllTrackingsAdmin = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);
    const { healthStatus, userId } = req.query;

    const where = {};
    if (healthStatus) where.healthStatus = healthStatus.toUpperCase();
    if (userId) where.userId = userId;

    const [trackings, total] = await Promise.all([
      prisma.plantTracking.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: { select: { name: true, email: true } },
          _count: { select: { healthLogs: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.plantTracking.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "All plant trackings retrieved",
      trackings,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createTracking,
  getMyTrackings,
  getTrackingById,
  updateTracking,
  deleteTracking,
  addHealthLog,
  getHealthLogs,
  getUpcomingHarvests,
  getAllTrackingsAdmin,
};