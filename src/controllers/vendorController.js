const { validationResult } = require("express-validator");
const prisma = require("../config/database");
const ApiResponse = require("../utils/apiResponse");
const Pagination = require("../utils/pagination");

/**
 * @swagger
 * tags:
 *   name: Vendors
 *   description: Vendor profile management and admin approval
 */

/**
 * Get all vendors (Admin only)
 */
const getAllVendors = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);
    const { status, isApproved, search } = req.query;

    const where = {};

    if (isApproved !== undefined) {
      where.isApproved = isApproved === "true";
    }

    if (status) {
      where.certificationStatus = status;
    }

    if (search) {
      where.OR = [
        { farmName: { contains: search, mode: "insensitive" } },
        { farmLocation: { contains: search, mode: "insensitive" } },
      ];
    }

    const [vendors, total] = await Promise.all([
      prisma.vendorProfile.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              status: true,
              createdAt: true,
            },
          },
          _count: {
            select: {
              produce: true,
              rentalSpaces: true,
              certifications: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.vendorProfile.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Vendors retrieved successfully",
      vendors,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get single vendor by ID
 */
const getVendorById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const vendor = await prisma.vendorProfile.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            status: true,
            createdAt: true,
          },
        },
        certifications: {
          where: { status: "APPROVED" },
          orderBy: { certificationDate: "desc" },
        },
        _count: {
          select: {
            produce: true,
            rentalSpaces: true,
          },
        },
      },
    });

    if (!vendor) {
      return ApiResponse.notFound(res, "Vendor not found");
    }

    return ApiResponse.success(res, 200, "Vendor retrieved successfully", vendor);
  } catch (error) {
    next(error);
  }
};

/**
 * Get own vendor profile
 */
const getMyVendorProfile = async (req, res, next) => {
  try {
    const vendor = await prisma.vendorProfile.findUnique({
      where: { userId: req.user.id },
      include: {
        certifications: {
          orderBy: { createdAt: "desc" },
        },
        _count: {
          select: {
            produce: true,
            rentalSpaces: true,
          },
        },
      },
    });

    if (!vendor) {
      return ApiResponse.notFound(res, "Vendor profile not found");
    }

    return ApiResponse.success(res, 200, "Vendor profile retrieved", vendor);
  } catch (error) {
    next(error);
  }
};

/**
 * Update vendor profile
 */
const updateVendorProfile = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { farmName, farmDescription, farmLocation, farmSize, contactPhone } = req.body;

    const existingProfile = await prisma.vendorProfile.findUnique({
      where: { userId: req.user.id },
    });

    if (!existingProfile) {
      return ApiResponse.notFound(res, "Vendor profile not found");
    }

    const updatedVendor = await prisma.vendorProfile.update({
      where: { userId: req.user.id },
      data: {
        ...(farmName && { farmName }),
        ...(farmDescription !== undefined && { farmDescription }),
        ...(farmLocation && { farmLocation }),
        ...(farmSize !== undefined && { farmSize: parseFloat(farmSize) }),
        ...(contactPhone !== undefined && { contactPhone }),
      },
    });

    return ApiResponse.success(res, 200, "Vendor profile updated successfully", updatedVendor);
  } catch (error) {
    next(error);
  }
};

/**
 * Approve or reject a vendor (Admin only)
 */
const updateVendorApproval = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isApproved, reason } = req.body;

    const vendor = await prisma.vendorProfile.findUnique({
      where: { id },
      include: { user: { select: { name: true, email: true } } },
    });

    if (!vendor) {
      return ApiResponse.notFound(res, "Vendor not found");
    }

    const updatedVendor = await prisma.vendorProfile.update({
      where: { id },
      data: {
        isApproved: Boolean(isApproved),
        certificationStatus: isApproved ? "APPROVED" : "REJECTED",
      },
    });

    return ApiResponse.success(
      res,
      200,
      `Vendor ${isApproved ? "approved" : "rejected"} successfully`,
      {
        vendor: updatedVendor,
        reason: reason || null,
      }
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get vendor dashboard stats
 */
const getVendorDashboard = async (req, res, next) => {
  try {
    const vendorProfile = await prisma.vendorProfile.findUnique({
      where: { userId: req.user.id },
    });

    if (!vendorProfile) {
      return ApiResponse.notFound(res, "Vendor profile not found");
    }

    const [
      totalProduce,
      activeProduce,
      totalRentalSpaces,
      availableSpaces,
      totalOrders,
      pendingOrders,
      certifications,
    ] = await Promise.all([
      prisma.produce.count({ where: { vendorId: vendorProfile.id } }),
      prisma.produce.count({
        where: { vendorId: vendorProfile.id, isActive: true },
      }),
      prisma.rentalSpace.count({ where: { vendorId: vendorProfile.id } }),
      prisma.rentalSpace.count({
        where: { vendorId: vendorProfile.id, availability: "AVAILABLE" },
      }),
      prisma.orderItem.count({
        where: { produce: { vendorId: vendorProfile.id } },
      }),
      prisma.order.count({
        where: {
          status: "PENDING",
          orderItems: { some: { produce: { vendorId: vendorProfile.id } } },
        },
      }),
      prisma.sustainabilityCert.findMany({
        where: { vendorId: vendorProfile.id },
        orderBy: { createdAt: "desc" },
        take: 3,
      }),
    ]);

    // Calculate revenue
    const revenueData = await prisma.orderItem.aggregate({
      where: {
        produce: { vendorId: vendorProfile.id },
        order: { status: "DELIVERED" },
      },
      _sum: { totalPrice: true },
    });

    return ApiResponse.success(res, 200, "Dashboard data retrieved", {
      vendorProfile,
      stats: {
        totalProduce,
        activeProduce,
        totalRentalSpaces,
        availableSpaces,
        totalOrders,
        pendingOrders,
        totalRevenue: revenueData._sum.totalPrice || 0,
      },
      recentCertifications: certifications,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all vendors publicly (approved only)
 */
const getPublicVendors = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);
    const { search, location } = req.query;

    const where = { isApproved: true };

    if (search) {
      where.OR = [
        { farmName: { contains: search, mode: "insensitive" } },
        { farmDescription: { contains: search, mode: "insensitive" } },
      ];
    }

    if (location) {
      where.farmLocation = { contains: location, mode: "insensitive" };
    }

    const [vendors, total] = await Promise.all([
      prisma.vendorProfile.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          farmName: true,
          farmDescription: true,
          farmLocation: true,
          farmSize: true,
          certificationStatus: true,
          user: {
            select: { name: true },
          },
          _count: {
            select: { produce: true, rentalSpaces: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.vendorProfile.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Vendors retrieved successfully",
      vendors,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllVendors,
  getVendorById,
  getMyVendorProfile,
  updateVendorProfile,
  updateVendorApproval,
  getVendorDashboard,
  getPublicVendors,
};