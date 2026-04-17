const { validationResult } = require("express-validator");
const prisma = require("../config/database");
const ApiResponse = require("../utils/apiResponse");
const Pagination = require("../utils/pagination");

/**
 * @swagger
 * tags:
 *   name: Certifications
 *   description: Sustainability and organic certification management
 */

/**
 * Submit a new certification (Vendor)
 */
const submitCertification = async (req, res, next) => {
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

    const {
      certifyingAgency,
      certificationNumber,
      certificationDate,
      expiryDate,
      documentUrl,
    } = req.body;

    // Check for existing pending certification
    const existingPending = await prisma.sustainabilityCert.findFirst({
      where: {
        vendorId: vendorProfile.id,
        status: "PENDING",
      },
    });

    if (existingPending) {
      return ApiResponse.error(
        res,
        409,
        "You already have a certification pending review. Please wait for admin approval."
      );
    }

    const certification = await prisma.sustainabilityCert.create({
      data: {
        vendorId: vendorProfile.id,
        certifyingAgency,
        certificationNumber,
        certificationDate: new Date(certificationDate),
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        documentUrl,
        status: "PENDING",
      },
    });

    return ApiResponse.created(
      res,
      "Certification submitted successfully. Pending admin review.",
      certification
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get all certifications (Admin)
 */
const getAllCertifications = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);
    const { status, vendorId, search } = req.query;

    const where = {};

    if (status) {
      where.status = status.toUpperCase();
    }

    if (vendorId) {
      where.vendorId = vendorId;
    }

    if (search) {
      where.OR = [
        { certifyingAgency: { contains: search, mode: "insensitive" } },
        { certificationNumber: { contains: search, mode: "insensitive" } },
      ];
    }

    const [certifications, total] = await Promise.all([
      prisma.sustainabilityCert.findMany({
        where,
        skip,
        take: limit,
        include: {
          vendor: {
            select: {
              id: true,
              farmName: true,
              farmLocation: true,
              isApproved: true,
              user: {
                select: { name: true, email: true },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.sustainabilityCert.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Certifications retrieved successfully",
      certifications,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get vendor's own certifications
 */
const getMyCertifications = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);

    const vendorProfile = await prisma.vendorProfile.findUnique({
      where: { userId: req.user.id },
    });

    if (!vendorProfile) {
      return ApiResponse.notFound(res, "Vendor profile not found");
    }

    const where = { vendorId: vendorProfile.id };

    const [certifications, total] = await Promise.all([
      prisma.sustainabilityCert.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.sustainabilityCert.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Your certifications retrieved",
      certifications,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get single certification by ID
 */
const getCertificationById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const certification = await prisma.sustainabilityCert.findUnique({
      where: { id },
      include: {
        vendor: {
          select: {
            id: true,
            farmName: true,
            farmLocation: true,
            user: { select: { name: true, email: true } },
          },
        },
      },
    });

    if (!certification) {
      return ApiResponse.notFound(res, "Certification not found");
    }

    // Vendors can only view their own certifications
    if (req.user.role === "VENDOR") {
      const vendorProfile = await prisma.vendorProfile.findUnique({
        where: { userId: req.user.id },
      });
      if (certification.vendorId !== vendorProfile?.id) {
        return ApiResponse.forbidden(res, "Access denied");
      }
    }

    return ApiResponse.success(
      res,
      200,
      "Certification retrieved successfully",
      certification
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Review a certification (Admin only)
 */
const reviewCertification = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { id } = req.params;
    const { status, adminNotes } = req.body;

    const certification = await prisma.sustainabilityCert.findUnique({
      where: { id },
      include: { vendor: true },
    });

    if (!certification) {
      return ApiResponse.notFound(res, "Certification not found");
    }

    if (certification.status !== "PENDING") {
      return ApiResponse.error(
        res,
        400,
        `Certification has already been ${certification.status.toLowerCase()}`
      );
    }

    const updatedCertification = await prisma.$transaction(async (tx) => {
      const updated = await tx.sustainabilityCert.update({
        where: { id },
        data: {
          status,
          adminNotes,
        },
      });

      // Update vendor profile certification status
      if (status === "APPROVED") {
        await tx.vendorProfile.update({
          where: { id: certification.vendorId },
          data: {
            certificationStatus: "APPROVED",
            isApproved: true,
          },
        });

        // Update all of vendor's produce to APPROVED certification status
        await tx.produce.updateMany({
          where: { vendorId: certification.vendorId },
          data: { certificationStatus: "APPROVED" },
        });
      } else if (status === "REJECTED") {
        await tx.vendorProfile.update({
          where: { id: certification.vendorId },
          data: { certificationStatus: "REJECTED" },
        });
      }

      return updated;
    });

    return ApiResponse.success(
      res,
      200,
      `Certification ${status.toLowerCase()} successfully`,
      updatedCertification
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a certification (Vendor - PENDING only, Admin - any)
 */
const deleteCertification = async (req, res, next) => {
  try {
    const { id } = req.params;

    const certification = await prisma.sustainabilityCert.findUnique({
      where: { id },
    });

    if (!certification) {
      return ApiResponse.notFound(res, "Certification not found");
    }

    if (req.user.role === "VENDOR") {
      const vendorProfile = await prisma.vendorProfile.findUnique({
        where: { userId: req.user.id },
      });

      if (certification.vendorId !== vendorProfile?.id) {
        return ApiResponse.forbidden(res, "Access denied");
      }

      if (certification.status !== "PENDING") {
        return ApiResponse.error(
          res,
          400,
          "Only pending certifications can be deleted"
        );
      }
    }

    await prisma.sustainabilityCert.delete({ where: { id } });

    return ApiResponse.success(res, 200, "Certification deleted successfully");
  } catch (error) {
    next(error);
  }
};

/**
 * Get certification statistics (Admin)
 */
const getCertificationStats = async (req, res, next) => {
  try {
    const [total, pending, approved, rejected, expired] = await Promise.all([
      prisma.sustainabilityCert.count(),
      prisma.sustainabilityCert.count({ where: { status: "PENDING" } }),
      prisma.sustainabilityCert.count({ where: { status: "APPROVED" } }),
      prisma.sustainabilityCert.count({ where: { status: "REJECTED" } }),
      prisma.sustainabilityCert.count({ where: { status: "EXPIRED" } }),
    ]);

    // Find certifications expiring within 30 days
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

    const expiringSoon = await prisma.sustainabilityCert.count({
      where: {
        status: "APPROVED",
        expiryDate: {
          gte: new Date(),
          lte: thirtyDaysFromNow,
        },
      },
    });

    return ApiResponse.success(res, 200, "Certification statistics retrieved", {
      total,
      pending,
      approved,
      rejected,
      expired,
      expiringSoon,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  submitCertification,
  getAllCertifications,
  getMyCertifications,
  getCertificationById,
  reviewCertification,
  deleteCertification,
  getCertificationStats,
};