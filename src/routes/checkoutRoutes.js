const express = require("express");
const router = express.Router();

const {
  getSummary,
  getAvailableCoupons,
  createOrder,
  verifyPayment,
  getOrderStatus,
  razorpayWebhook,
} = require("../controllers/checkoutController");
const { authMiddleware } = require("../middlewares/authMiddleware");
const { userMiddleware } = require("../middlewares/userMiddleware");

router.get("/summary/:courseId", authMiddleware, userMiddleware, getSummary);
// Public: the course page lists the visible coupons to logged-out visitors too (nothing here is per-student)
router.get("/coupons/:courseId", getAvailableCoupons);
router.post("/create-order", authMiddleware, userMiddleware, createOrder);
router.post("/verify", authMiddleware, userMiddleware, verifyPayment);
router.get("/order-status/:razorpayOrderId", authMiddleware, userMiddleware, getOrderStatus);

// Called by Razorpay itself (signature-checked inside, no login)
router.post("/webhook", razorpayWebhook);

module.exports = router;
