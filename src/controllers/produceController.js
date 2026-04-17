const { validationResult } = require("express-validator");
const prisma = require("../config/database");
const ApiResponse = require("../utils/apiResponse");
const Pagination = require("../utils/pagination");

/**
 * @swagger
 * tags:
 *   name: Produce
 *   description: Marketplace for organic produce, seeds, and tools
 */

/**
 * Create new produce listing
 */
const createProduce = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const vendorProfile = await prisma.vendorProfile.findUnique({
      where: { userId: req.user.id },
    });

    if (!vendorProfile) {
      return ApiResponse.notFound(res, "Vendor profile not found");
    }

    if (!vendorProfile.isApproved) {
      return ApiResponse.forbidden(
        res,
        "Your vendor account must be approved before listing produce"
      );
    }

    const {
      name,
      description,
      price,
      category,
      availableQuantity,
      unit,
      imageUrl,
      harvestDate,
      expiryDate,
    } = req.body;

    const produce = await prisma.produce.create({
      data: {
        vendorId: vendorProfile.id,
        name,
        description,
        price: parseFloat(price),
        category: category || "OTHER",
        availableQuantity: parseInt(availableQuantity),
        unit: unit || "kg",
        imageUrl,
        certificationStatus: vendorProfile.certificationStatus,
        harvestDate: harvestDate ? new Date(harvestDate) : null,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
      },
      include: {
        vendor: {
          select: {
            farmName: true,
            farmLocation: true,
            certificationStatus: true,
          },
        },
      },
    });

    return ApiResponse.created(res, "Produce listed successfully", produce);
  } catch (error) {
    next(error);
  }
};

/**
 * Get all produce (public marketplace)
 */
const getAllProduce = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);
    const {
      category,
      minPrice,
      maxPrice,
      search,
      certificationStatus,
      vendorId,
      sortBy,
      sortOrder,
    } = req.query;

    const where = { isActive: true, availableQuantity: { gt: 0 } };

    if (category) {
      where.category = category.toUpperCase();
    }

    if (minPrice || maxPrice) {
      where.price = {};
      if (minPrice) where.price.gte = parseFloat(minPrice);
      if (maxPrice) where.price.lte = parseFloat(maxPrice);
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    if (certificationStatus) {
      where.certificationStatus = certificationStatus.toUpperCase();
    }

    if (vendorId) {
      where.vendorId = vendorId;
    }

    const allowedSortFields = ["price", "createdAt", "name", "availableQuantity"];
    const orderBy = Pagination.parseSorting(
      { sortBy, sortOrder },
      allowedSortFields,
      "createdAt"
    );

    const [produce, total] = await Promise.all([
      prisma.produce.findMany({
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
            },
          },
        },
        orderBy,
      }),
      prisma.produce.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Produce retrieved successfully",
      produce,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get single produce by ID
 */
const getProduceById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const produce = await prisma.produce.findUnique({
      where: { id },
      include: {
        vendor: {
          select: {
            id: true,
            farmName: true,
            farmLocation: true,
            farmDescription: true,
            certificationStatus: true,
            isApproved: true,
            user: { select: { name: true } },
          },
        },
      },
    });

    if (!produce) {
      return ApiResponse.notFound(res, "Produce not found");
    }

    return ApiResponse.success(res, 200, "Produce retrieved successfully", produce);
  } catch (error) {
    next(error);
  }
};

/**
 * Update produce (Vendor only - own produce)
 */
const updateProduce = async (req, res, next) => {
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

    const existingProduce = await prisma.produce.findUnique({ where: { id } });

    if (!existingProduce) {
      return ApiResponse.notFound(res, "Produce not found");
    }

    // Ensure vendor owns this produce
    if (existingProduce.vendorId !== vendorProfile.id) {
      return ApiResponse.forbidden(
        res,
        "You can only update your own produce listings"
      );
    }

    const {
      name,
      description,
      price,
      category,
      availableQuantity,
      unit,
      imageUrl,
      isActive,
      harvestDate,
      expiryDate,
    } = req.body;

    const updatedProduce = await prisma.produce.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(price !== undefined && { price: parseFloat(price) }),
        ...(category && { category }),
        ...(availableQuantity !== undefined && {
          availableQuantity: parseInt(availableQuantity),
        }),
        ...(unit && { unit }),
        ...(imageUrl !== undefined && { imageUrl }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
        ...(harvestDate !== undefined && {
          harvestDate: harvestDate ? new Date(harvestDate) : null,
        }),
        ...(expiryDate !== undefined && {
          expiryDate: expiryDate ? new Date(expiryDate) : null,
        }),
      },
    });

    return ApiResponse.success(res, 200, "Produce updated successfully", updatedProduce);
  } catch (error) {
    next(error);
  }
};

/**
 * Delete produce (Vendor only)
 */
const deleteProduce = async (req, res, next) => {
  try {
    const { id } = req.params;

    const vendorProfile = await prisma.vendorProfile.findUnique({
      where: { userId: req.user.id },
    });

    if (!vendorProfile) {
      return ApiResponse.notFound(res, "Vendor profile not found");
    }

    const produce = await prisma.produce.findUnique({ where: { id } });

    if (!produce) {
      return ApiResponse.notFound(res, "Produce not found");
    }

    if (produce.vendorId !== vendorProfile.id && req.user.role !== "ADMIN") {
      return ApiResponse.forbidden(
        res,
        "You can only delete your own produce listings"
      );
    }

    // Soft delete - deactivate instead of hard delete
    await prisma.produce.update({
      where: { id },
      data: { isActive: false, availableQuantity: 0 },
    });

    return ApiResponse.success(res, 200, "Produce removed from marketplace");
  } catch (error) {
    next(error);
  }
};

/**
 * Get vendor's own produce listings
 */
const getMyProduce = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);
    const { isActive, category } = req.query;

    const vendorProfile = await prisma.vendorProfile.findUnique({
      where: { userId: req.user.id },
    });

    if (!vendorProfile) {
      return ApiResponse.notFound(res, "Vendor profile not found");
    }

    const where = { vendorId: vendorProfile.id };

    if (isActive !== undefined) {
      where.isActive = isActive === "true";
    }

    if (category) {
      where.category = category.toUpperCase();
    }

    const [produce, total] = await Promise.all([
      prisma.produce.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.produce.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Your produce listings retrieved",
      produce,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Update produce certification status
 */
const updateCertificationStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { certificationStatus, adminNotes } = req.body;

    const produce = await prisma.produce.findUnique({ where: { id } });

    if (!produce) {
      return ApiResponse.notFound(res, "Produce not found");
    }

    const updated = await prisma.produce.update({
      where: { id },
      data: { certificationStatus },
    });

    return ApiResponse.success(
      res,
      200,
      "Certification status updated",
      { produce: updated, adminNotes }
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createProduce,
  getAllProduce,
  getProduceById,
  updateProduce,
  deleteProduce,
  getMyProduce,
  updateCertificationStatus,
};