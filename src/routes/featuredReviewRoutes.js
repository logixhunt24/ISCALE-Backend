const express = require("express");
const router = express.Router();
const { authMiddleware } = require("../middlewares/authMiddleware");
const { adminMiddleware } = require("../middlewares/adminMiddleware");
const { successStoryUpload } = require("../middlewares/uploadMiddleware");
const c = require("../controllers/featuredReviewController");

router.use(authMiddleware, adminMiddleware);
router.get("/", c.list);
router.post("/", successStoryUpload, c.create);
router.put("/course/:id", c.setCourseReviews);
router.put("/:id", successStoryUpload, c.update);
router.patch("/status/:id", c.toggleStatus);
router.delete("/:id", c.remove);

module.exports = router;
