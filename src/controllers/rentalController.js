const { validationResult } = require("express-validator");
const prisma = require("../config/database");
const ApiResponse = require("../utils/apiResponse");
const Pagination = require("../utils/pagination");

/**
 * Create a rental space listing (Vendor)
 */
const createRentalSpace = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const vendorProfile = await prisma.vendorProfile.findUnique({
      where: { userId: req.user.id },
    });

    if (!vendorProfile || !vendorProfile.isApproved) {
      return ApiResponse.forbidden(
        res,
        "Approved vendor account required to list rental spaces"
      );
    }

    const {
      location,
      description,
      size,
      sizeUnit,
      pricePerMonth,
      amenities,
      imageUrl,
      latitude,
      longitude,
    } = req.body;

    const rentalSpace = await prisma.rentalSpace.create({
      data: {
        vendorId: vendorProfile.id,
        location,
        description,
        size: parseFloat(size),
        sizeUnit: sizeUnit || "sqm",
        pricePerMonth: parseFloat(pricePerMonth),
        amenities: amenities || [],
        imageUrl,
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
        availability: "AVAILABLE",
      },
      include: {
        vendor: {
          select: { farmName: true, farmLocation: true },
        },
      },
    });

    return ApiResponse.created(res, "Rental space created successfully", rentalSpace);
  } catch (error) {
    next(error);
  }
};

/**
 * Get all rental spaces with location-based search
 */
const getAllRentalSpaces = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);
    const {
      location,
      minSize,
      maxSize,
      minPrice,
      maxPrice,
      availability,
      sortBy,
      sortOrder,
    } = req.query;

    const where = {};

    if (location) {
      where.location = { contains: location, mode: "insensitive" };
    }

    if (minSize || maxSize) {
      where.size = {};
      if (minSize) where.size.gte = parseFloat(minSize);
      if (maxSize) where.size.lte = parseFloat(maxSize);
    }

    if (minPrice || maxPrice) {
      where.pricePerMonth = {};
      if (minPrice) where.pricePerMonth.gte = parseFloat(minPrice);
      if (maxPrice) where.pricePerMonth.lte = parseFloat(maxPrice);
    }

    if (availability) {
      where.availability = availability.toUpperCase();
    } else {
      where.availability = "AVAILABLE";
    }

    const allowedSortFields = ["pricePerMonth", "size", "createdAt"];
    const orderBy = Pagination.parseSorting(
      { sortBy, sortOrder },
      allowedSortFields,
      "createdAt"
    );

    const [spaces, total] = await Promise.all([
      prisma.rentalSpace.findMany({
        where,
        skip,
        take: limit,
        include: {
          vendor: {
            select: {
              id: true,
              farmName: true,
              farmLocation: true,
              certificationStatus: true,
              isApproved: true,
              user: { select: { name: true } },
            },
          },
          _count: { select: { bookings: true } },
        },
        orderBy,
      }),
      prisma.rentalSpace.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Rental spaces retrieved successfully",
      spaces,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get single rental space
 */
const getRentalSpaceById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const space = await prisma.rentalSpace.findUnique({
      where: { id },
      include: {
        vendor: {
          select: {
            id: true,
            farmName: true,
            farmLocation: true,
            farmDescription: true,
            certificationStatus: true,
            contactPhone: true,
            user: { select: { name: true, email: true } },
          },
        },
        bookings: {
          where: {
            status: { in: ["CONFIRMED", "PROCESSING"] },
          },
          select: {
            startDate: true,
            endDate: true,
            status: true,
          },
        },
      },
    });

    if (!space) {
      return ApiResponse.notFound(res, "Rental space not found");
    }

    return ApiResponse.success(res, 200, "Rental space retrieved successfully", space);
  } catch (error) {
    next(error);
  }
};

/**
 * Update rental space (Vendor - own spaces only)
 */
const updateRentalSpace = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { id } = req.params;

    const vendorProfile = await prisma.vendorProfile.findUnique({
      where: { userId: req.user.id },
    });

    if (!vendorProfile) {
      return ApiResponse.notFound(res, "Vendor profile not found");
    }

    const space = await prisma.rentalSpace.findUnique({ where: { id } });

    if (!space) {
      return ApiResponse.notFound(res, "Rental space not found");
    }

    if (space.vendorId !== vendorProfile.id) {
      return ApiResponse.forbidden(
        res,
        "You can only update your own rental spaces"
      );
    }

    const {
      location,
      description,
      size,
      sizeUnit,
      pricePerMonth,
      availability,
      amenities,
      imageUrl,
      latitude,
      longitude,
    } = req.body;

    const updated = await prisma.rentalSpace.update({
      where: { id },
      data: {
        ...(location && { location }),
        ...(description !== undefined && { description }),
        ...(size !== undefined && { size: parseFloat(size) }),
        ...(sizeUnit && { sizeUnit }),
        ...(pricePerMonth !== undefined && {
          pricePerMonth: parseFloat(pricePerMonth),
        }),
        ...(availability && { availability }),
        ...(amenities !== undefined && { amenities }),
        ...(imageUrl !== undefined && { imageUrl }),
        ...(latitude !== undefined && {
          latitude: latitude ? parseFloat(latitude) : null,
        }),
        ...(longitude !== undefined && {
          longitude: longitude ? parseFloat(longitude) : null,
        }),
      },
    });

    return ApiResponse.success(res, 200, "Rental space updated successfully", updated);
  } catch (error) {
    next(error);
  }
};

/**
 * Book a rental space (Customer)
 */
const bookRentalSpace = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { id } = req.params;
    const { startDate, endDate, notes } = req.body;

    const space = await prisma.rentalSpace.findUnique({ where: { id } });

    if (!space) {
      return ApiResponse.notFound(res, "Rental space not found");
    }

    if (space.availability !== "AVAILABLE") {
      return ApiResponse.error(res, 400, "Rental space is not available for booking");
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (start >= end) {
      return ApiResponse.error(res, 400, "End date must be after start date");
    }

    if (start < new Date()) {
      return ApiResponse.error(res, 400, "Start date cannot be in the past");
    }

    // Check for conflicting bookings
    const conflictingBooking = await prisma.rentalBooking.findFirst({
      where: {
        spaceId: id,
        status: { in: ["CONFIRMED", "PROCESSING"] },
        OR: [
          { startDate: { lte: end }, endDate: { gte: start } },
        ],
      },
    });

    if (conflictingBooking) {
      return ApiResponse.error(
        res,
        409,
        "Rental space is already booked for the selected dates"
      );
    }

    // Calculate total price
    const months =
      (end.getFullYear() - start.getFullYear()) * 12 +
      (end.getMonth() - start.getMonth()) +
      (end.getDate() >= start.getDate() ? 0 : -1) +
      1;

    const totalPrice = parseFloat(space.pricePerMonth) * Math.max(1, months);

    const booking = await prisma.rentalBooking.create({
      data: {
        userId: req.user.id,
        spaceId: id,
        startDate: start,
        endDate: end,
        totalPrice,
        status: "PENDING",
        notes,
      },
      include: {
        rentalSpace: {
          select: {
            location: true,
            size: true,
            sizeUnit: true,
            pricePerMonth: true,
          },
        },
      },
    });

    return ApiResponse.created(res, "Rental space booked successfully", booking);
  } catch (error) {
    next(error);
  }
};

/**
 * Get user's bookings (Customer)
 */
const getMyBookings = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);
    const { status } = req.query;

    const where = { userId: req.user.id };
    if (status) where.status = status.toUpperCase();

    const [bookings, total] = await Promise.all([
      prisma.rentalBooking.findMany({
        where,
        skip,
        take: limit,
        include: {
          rentalSpace: {
            select: {
              location: true,
              size: true,
              sizeUnit: true,
              pricePerMonth: true,
              vendor: {
                select: { farmName: true, contactPhone: true },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.rentalBooking.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Bookings retrieved successfully",
      bookings,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Update booking status (Vendor/Admin)
 */
const updateBookingStatus = async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    const { status } = req.body;

    const booking = await prisma.rentalBooking.findUnique({
      where: { id: bookingId },
      include: { rentalSpace: true },
    });

    if (!booking) {
      return ApiResponse.notFound(res, "Booking not found");
    }

    // Vendors can only update their own space bookings
    if (req.user.role === "VENDOR") {
      const vendorProfile = await prisma.vendorProfile.findUnique({
        where: { userId: req.user.id },
      });
      if (booking.rentalSpace.vendorId !== vendorProfile?.id) {
        return ApiResponse.forbidden(res, "Access denied");
      }
    }

    const updatedBooking = await prisma.rentalBooking.update({
      where: { id: bookingId },
      data: { status },
    });

    // Update rental space availability if confirmed or cancelled
    if (status === "CONFIRMED") {
      await prisma.rentalSpace.update({
        where: { id: booking.spaceId },
        data: { availability: "RENTED" },
      });
    } else if (["CANCELLED", "DELIVERED"].includes(status)) {
      await prisma.rentalSpace.update({
        where: { id: booking.spaceId },
        data: { availability: "AVAILABLE" },
      });
    }

    return ApiResponse.success(
      res,
      200,
      "Booking status updated successfully",
      updatedBooking
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get vendor's rental spaces
 */
const getMyRentalSpaces = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);

    const vendorProfile = await prisma.vendorProfile.findUnique({
      where: { userId: req.user.id },
    });

    if (!vendorProfile) {
      return ApiResponse.notFound(res, "Vendor profile not found");
    }

    const [spaces, total] = await Promise.all([
      prisma.rentalSpace.findMany({
        where: { vendorId: vendorProfile.id },
        skip,
        take: limit,
        include: {
          _count: { select: { bookings: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.rentalSpace.count({ where: { vendorId: vendorProfile.id } }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Your rental spaces retrieved",
      spaces,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createRentalSpace,
  getAllRentalSpaces,
  getRentalSpaceById,
  updateRentalSpace,
  bookRentalSpace,
  getMyBookings,
  updateBookingStatus,
  getMyRentalSpaces,
};