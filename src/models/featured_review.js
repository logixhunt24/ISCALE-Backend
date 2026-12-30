const mongoose = require("mongoose");

// Admin-written student reviews; each course picks which ones it shows.
const featuredReviewSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    designation: { type: String, default: "", trim: true }, // e.g. "Data Analyst at TCS"
    rating: { type: Number, min: 1, max: 5, default: 5 },
    image: { type: String, default: null }, // student photo
    text: { type: String, required: true, trim: true },
    youtube_url: { type: String, default: "", trim: true }, // optional success-story video
    status: { type: Number, enum: [0, 1], default: 1 }, // 1 = shown on the website
  },
  { timestamps: true, versionKey: false },
);

module.exports = mongoose.model("featured_review", featuredReviewSchema);
