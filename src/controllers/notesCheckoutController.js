const crypto = require("crypto");
const mongoose = require("mongoose");
const { resolveRazorpay, getRazorpay, onlinePaymentsEnabled, PAYMENTS_OFF_MESSAGE } = require("../utils/razorpayConfig");

const Notes = require("../models/notes");
const NotesEnrollment = require("../models/notes_enrollment");
const NotesOrder = require("../models/notes_order");

// What a student pays: the offer price when it is a real discount, else the list price.
const payableFor = (note) => {
  const price = Number(note.notes_price) || 0;
  const offer = Number(note.notes_offer_price) || 0;
  return offer > 0 && offer < price ? offer : price;
};

// POST /notes/checkout/order  { notes_id }
const createNotesOrder = async (req, res) => {
  try {
    const { notes_id } = req.body;
    if (!mongoose.Types.ObjectId.isValid(notes_id)) return res.status(400).json({ status: false, message: "Invalid notes id" });

    const note = await Notes.findOne({ _id: notes_id, notes_status: 1 });
    if (!note) return res.status(404).json({ status: false, message: "Study material not found" });
    if (Number(note.notes_type) !== 2) return res.status(400).json({ status: false, message: "This study material is free - no payment is needed" });

    if (await NotesEnrollment.exists({ user_id: req.user.id, notes_id, enrollment_status: 1 })) {
      return res.status(400).json({ status: false, message: "You already own this study material" });
    }

    const total = payableFor(note);
    if (!(total >= 1)) return res.status(400).json({ status: false, message: "This study material has no price set yet" });
    if (!(await onlinePaymentsEnabled())) return res.status(503).json({ status: false, message: PAYMENTS_OFF_MESSAGE });

    const razorpay = await getRazorpay();
    const order = await razorpay.client.orders.create({
      amount: Math.round(total * 100),
      currency: "INR",
      receipt: `nt_${String(note._id).slice(-8)}_${Date.now()}`.slice(0, 40),
      notes: { user_id: String(req.user.id), notes_id: String(note._id) },
    });

    await NotesOrder.create({
      user_id: req.user.id,
      notes_id: note._id,
      original_amount: Number(note.notes_price) || 0,
      payable_amount: total,
      razorpay_order_id: order.id,
    });

    return res.json({
      status: true,
      data: { orderId: order.id, amount: order.amount, currency: order.currency, keyId: razorpay.keyId, title: note.notes_name },
    });
  } catch (err) {
    console.error("notes create-order error:", err);
    return res.status(500).json({ status: false, message: err.message || "Failed to create payment order" });
  }
};

// POST /notes/checkout/verify  { razorpay_order_id, razorpay_payment_id, razorpay_signature }
const verifyNotesPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ status: false, message: "razorpay_order_id, razorpay_payment_id and razorpay_signature are required" });
    }

    let keySecret;
    try {
      ({ keySecret } = await resolveRazorpay());
    } catch {
      return res.status(500).json({ status: false, message: "Razorpay is not configured on the server" });
    }

    const order = await NotesOrder.findOne({ razorpay_order_id, user_id: req.user.id });
    if (!order) return res.status(404).json({ status: false, message: "Order not found" });

    const expected = crypto.createHmac("sha256", keySecret).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest("hex");
    if (expected !== razorpay_signature) {
      if (order.status === "created") await NotesOrder.updateOne({ _id: order._id }, { status: "failed" });
      return res.status(400).json({ status: false, message: "Payment verification failed" });
    }

    await NotesOrder.updateOne({ _id: order._id }, { status: "paid", razorpay_payment_id });
    // upsert keeps a double-submitted verify from creating two enrolments
    await NotesEnrollment.updateOne(
      { user_id: order.user_id, notes_id: order.notes_id },
      { $set: { enrollment_status: 1, access_type: "lifetime" }, $setOnInsert: { enrolled_at: new Date() } },
      { upsert: true },
    );

    return res.json({ status: true, message: "Payment verified - study material unlocked", data: { notesId: order.notes_id } });
  } catch (err) {
    console.error("notes verify error:", err);
    return res.status(500).json({ status: false, message: err.message });
  }
};

module.exports = { createNotesOrder, verifyNotesPayment };
