const mongoose = require("mongoose");

// One row per checkout attempt for a paid study material. The amount is what the SERVER
// computed from the note's price; access is granted only after the Razorpay signature checks out.
const notesOrderSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: "candidates", required: true },
    notes_id: { type: mongoose.Schema.Types.ObjectId, ref: "notes", required: true },
    original_amount: { type: Number, required: true },
    payable_amount: { type: Number, required: true },
    currency: { type: String, default: "INR" },
    razorpay_order_id: { type: String, required: true, unique: true },
    razorpay_payment_id: { type: String, default: null },
    status: { type: String, enum: ["created", "paid", "failed"], default: "created" },
  },
  { timestamps: true },
);

module.exports = mongoose.model("notes_order", notesOrderSchema);
