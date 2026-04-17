const { validationResult } = require("express-validator");
const prisma = require("../config/database");
const ApiResponse = require("../utils/apiResponse");
const Pagination = require("../utils/pagination");

/**
 * @swagger
 * tags:
 *   name: Community
 *   description: Community forum for gardening tips and eco-friendly practices
 */

/**
 * Create a new community post
 */
const createPost = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { title, postContent, tags } = req.body;

    const post = await prisma.communityPost.create({
      data: {
        userId: req.user.id,
        title,
        postContent,
        tags: tags || [],
        isApproved: true,
        postDate: new Date(),
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
    });

    return ApiResponse.created(res, "Post created successfully", post);
  } catch (error) {
    next(error);
  }
};

/**
 * Get all community posts (public)
 */
const getAllPosts = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);
    const { search, tag, userId, sortBy, sortOrder } = req.query;

    const where = { isApproved: true };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { postContent: { contains: search, mode: "insensitive" } },
      ];
    }

    if (tag) {
      where.tags = { has: tag };
    }

    if (userId) {
      where.userId = userId;
    }

    const allowedSortFields = ["postDate", "likesCount", "title"];
    const orderBy = Pagination.parseSorting(
      { sortBy, sortOrder },
      allowedSortFields,
      "postDate"
    );

    const [posts, total] = await Promise.all([
      prisma.communityPost.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              role: true,
            },
          },
          _count: {
            select: { comments: true },
          },
        },
        orderBy,
      }),
      prisma.communityPost.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "Posts retrieved successfully",
      posts,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get single post by ID with comments
 */
const getPostById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const post = await prisma.communityPost.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        comments: {
          orderBy: { createdAt: "asc" },
          include: {
            // We store authorId in comments, fetch user separately
          },
        },
        _count: {
          select: { comments: true },
        },
      },
    });

    if (!post) {
      return ApiResponse.notFound(res, "Post not found");
    }

    if (!post.isApproved) {
      return ApiResponse.notFound(res, "Post not found");
    }

    return ApiResponse.success(res, 200, "Post retrieved successfully", post);
  } catch (error) {
    next(error);
  }
};

/**
 * Update a post (owner only)
 */
const updatePost = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { id } = req.params;
    const { title, postContent, tags } = req.body;

    const post = await prisma.communityPost.findUnique({ where: { id } });

    if (!post) {
      return ApiResponse.notFound(res, "Post not found");
    }

    // Only the author or admin can update
    if (post.userId !== req.user.id && req.user.role !== "ADMIN") {
      return ApiResponse.forbidden(res, "You can only edit your own posts");
    }

    const updatedPost = await prisma.communityPost.update({
      where: { id },
      data: {
        ...(title && { title }),
        ...(postContent && { postContent }),
        ...(tags !== undefined && { tags }),
      },
      include: {
        user: {
          select: { id: true, name: true, role: true },
        },
      },
    });

    return ApiResponse.success(res, 200, "Post updated successfully", updatedPost);
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a post (owner or admin)
 */
const deletePost = async (req, res, next) => {
  try {
    const { id } = req.params;

    const post = await prisma.communityPost.findUnique({ where: { id } });

    if (!post) {
      return ApiResponse.notFound(res, "Post not found");
    }

    if (post.userId !== req.user.id && req.user.role !== "ADMIN") {
      return ApiResponse.forbidden(res, "You can only delete your own posts");
    }

    await prisma.communityPost.delete({ where: { id } });

    return ApiResponse.success(res, 200, "Post deleted successfully");
  } catch (error) {
    next(error);
  }
};

/**
 * Like a post
 */
const likePost = async (req, res, next) => {
  try {
    const { id } = req.params;

    const post = await prisma.communityPost.findUnique({ where: { id } });

    if (!post) {
      return ApiResponse.notFound(res, "Post not found");
    }

    const updatedPost = await prisma.communityPost.update({
      where: { id },
      data: { likesCount: { increment: 1 } },
      select: { id: true, likesCount: true },
    });

    return ApiResponse.success(res, 200, "Post liked", updatedPost);
  } catch (error) {
    next(error);
  }
};

/**
 * Add a comment to a post
 */
const addComment = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { id } = req.params;
    const { content } = req.body;

    const post = await prisma.communityPost.findUnique({ where: { id } });

    if (!post || !post.isApproved) {
      return ApiResponse.notFound(res, "Post not found");
    }

    const comment = await prisma.comment.create({
      data: {
        postId: id,
        content,
        authorId: req.user.id,
      },
    });

    // Fetch author details separately for response
    const author = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, name: true, role: true },
    });

    return ApiResponse.created(res, "Comment added successfully", {
      ...comment,
      author,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get comments for a post
 */
const getPostComments = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { page, limit, skip } = Pagination.parseParams(req.query);

    const post = await prisma.communityPost.findUnique({ where: { id } });

    if (!post || !post.isApproved) {
      return ApiResponse.notFound(res, "Post not found");
    }

    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        where: { postId: id },
        skip,
        take: limit,
        orderBy: { createdAt: "asc" },
      }),
      prisma.comment.count({ where: { postId: id } }),
    ]);

    // Fetch author details for each comment
    const authorIds = [...new Set(comments.map((c) => c.authorId))];
    const authors = await prisma.user.findMany({
      where: { id: { in: authorIds } },
      select: { id: true, name: true, role: true },
    });

    const authorMap = authors.reduce((acc, a) => {
      acc[a.id] = a;
      return acc;
    }, {});

    const commentsWithAuthors = comments.map((comment) => ({
      ...comment,
      author: authorMap[comment.authorId] || null,
    }));

    return ApiResponse.success(
      res,
      200,
      "Comments retrieved successfully",
      commentsWithAuthors,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a comment (author or admin)
 */
const deleteComment = async (req, res, next) => {
  try {
    const { commentId } = req.params;

    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!comment) {
      return ApiResponse.notFound(res, "Comment not found");
    }

    if (comment.authorId !== req.user.id && req.user.role !== "ADMIN") {
      return ApiResponse.forbidden(
        res,
        "You can only delete your own comments"
      );
    }

    await prisma.comment.delete({ where: { id: commentId } });

    return ApiResponse.success(res, 200, "Comment deleted successfully");
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Approve or reject a post
 */
const moderatePost = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isApproved } = req.body;

    const post = await prisma.communityPost.findUnique({ where: { id } });

    if (!post) {
      return ApiResponse.notFound(res, "Post not found");
    }

    const updated = await prisma.communityPost.update({
      where: { id },
      data: { isApproved: Boolean(isApproved) },
    });

    return ApiResponse.success(
      res,
      200,
      `Post ${isApproved ? "approved" : "rejected"} successfully`,
      updated
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get all posts for admin (including unapproved)
 */
const getAllPostsAdmin = async (req, res, next) => {
  try {
    const { page, limit, skip } = Pagination.parseParams(req.query);
    const { isApproved, search } = req.query;

    const where = {};

    if (isApproved !== undefined) {
      where.isApproved = isApproved === "true";
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { postContent: { contains: search, mode: "insensitive" } },
      ];
    }

    const [posts, total] = await Promise.all([
      prisma.communityPost.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
          _count: { select: { comments: true } },
        },
        orderBy: { postDate: "desc" },
      }),
      prisma.communityPost.count({ where }),
    ]);

    return ApiResponse.success(
      res,
      200,
      "All posts retrieved",
      posts,
      Pagination.buildMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createPost,
  getAllPosts,
  getPostById,
  updatePost,
  deletePost,
  likePost,
  addComment,
  getPostComments,
  deleteComment,
  moderatePost,
  getAllPostsAdmin,
};