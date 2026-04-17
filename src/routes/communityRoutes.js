const express = require("express");
const { body } = require("express-validator");
const router = express.Router();

const {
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
} = require("../controllers/communityController");

const { authenticate, authorize } = require("../middleware/auth");
const { generalRateLimiter, strictRateLimiter } = require("../middleware/rateLimiter");

const postValidation = [
  body("title")
    .trim()
    .notEmpty()
    .withMessage("Title is required")
    .isLength({ min: 5, max: 200 })
    .withMessage("Title must be 5-200 characters"),
  body("postContent")
    .trim()
    .notEmpty()
    .withMessage("Post content is required")
    .isLength({ min: 20, max: 10000 })
    .withMessage("Content must be 20-10000 characters"),
  body("tags")
    .optional()
    .isArray()
    .withMessage("Tags must be an array"),
  body("tags.*")
    .optional()
    .isString()
    .trim()
    .isLength({ max: 30 })
    .withMessage("Each tag must be max 30 characters"),
];

const updatePostValidation = [
  body("title")
    .optional()
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage("Title must be 5-200 characters"),
  body("postContent")
    .optional()
    .trim()
    .isLength({ min: 20, max: 10000 })
    .withMessage("Content must be 20-10000 characters"),
  body("tags").optional().isArray(),
];

const commentValidation = [
  body("content")
    .trim()
    .notEmpty()
    .withMessage("Comment content is required")
    .isLength({ min: 1, max: 2000 })
    .withMessage("Comment must be 1-2000 characters"),
];

// Public routes
router.get("/", generalRateLimiter, getAllPosts);
router.get("/:id", generalRateLimiter, getPostById);
router.get("/:id/comments", generalRateLimiter, getPostComments);

// Authenticated routes (all roles)
router.post(
  "/",
  authenticate,
  authorize("ADMIN", "VENDOR", "CUSTOMER"),
  strictRateLimiter,
  postValidation,
  createPost
);
router.patch(
  "/:id",
  authenticate,
  authorize("ADMIN", "VENDOR", "CUSTOMER"),
  updatePostValidation,
  updatePost
);
router.delete(
  "/:id",
  authenticate,
  authorize("ADMIN", "VENDOR", "CUSTOMER"),
  deletePost
);
router.post(
  "/:id/like",
  authenticate,
  authorize("ADMIN", "VENDOR", "CUSTOMER"),
  likePost
);
router.post(
  "/:id/comments",
  authenticate,
  authorize("ADMIN", "VENDOR", "CUSTOMER"),
  commentValidation,
  addComment
);
router.delete(
  "/comments/:commentId",
  authenticate,
  authorize("ADMIN", "VENDOR", "CUSTOMER"),
  deleteComment
);

// Admin routes
router.get(
  "/admin/all",
  authenticate,
  authorize("ADMIN"),
  getAllPostsAdmin
);
router.patch(
  "/admin/:id/moderate",
  authenticate,
  authorize("ADMIN"),
  moderatePost
);

module.exports = router;