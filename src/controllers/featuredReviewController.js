const mongoose = require("mongoose");
const FeaturedReview = require("../models/featured_review");
const Course = require("../models/course");

const YOUTUBE = /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)[\w-]{11}(?![\w-])/;

const pick = (b, req) => ({
  ...(req?.files?.m_ss_image?.[0]?.path ? { image: req.files.m_ss_image[0].path } : {}),
  name: String(b.name || "").trim(),
  designation: String(b.designation || "").trim(),
  youtube_url: String(b.youtube_url || "").trim(),
  text: String(b.text || "").trim(),
  rating: Math.min(5, Math.max(1, Number(b.rating) || 5)),
});

const validate = (d) =>
  !d.name || !d.text ? "Name and review text are required"
    : d.youtube_url && !YOUTUBE.test(d.youtube_url) ? "Enter a valid YouTube link, or leave it empty"
    : null;

const list = async (req, res) => {
  try {
    const data = await FeaturedReview.find().sort({ createdAt: -1 }).lean();
    res.json({ status: true, data });
  } catch (e) {
    res.status(500).json({ status: false, message: e.message });
  }
};

const create = async (req, res) => {
  try {
    const d = pick(req.body, req);
    const err = validate(d);
    if (err) return res.status(400).json({ status: false, message: err });
    const data = await FeaturedReview.create(d);
    res.status(201).json({ status: true, message: "Review added", data });
  } catch (e) {
    res.status(500).json({ status: false, message: e.message });
  }
};

const update = async (req, res) => {
  try {
    const d = pick(req.body, req);
    const err = validate(d);
    if (err) return res.status(400).json({ status: false, message: err });
    const data = await FeaturedReview.findByIdAndUpdate(req.params.id, d, { new: true });
    if (!data) return res.status(404).json({ status: false, message: "Review not found" });
    res.json({ status: true, message: "Review updated", data });
  } catch (e) {
    res.status(500).json({ status: false, message: e.message });
  }
};

const toggleStatus = async (req, res) => {
  try {
    const r = await FeaturedReview.findById(req.params.id);
    if (!r) return res.status(404).json({ status: false, message: "Review not found" });
    r.status = r.status === 1 ? 0 : 1;
    await r.save();
    res.json({ status: true, data: r.status });
  } catch (e) {
    res.status(500).json({ status: false, message: e.message });
  }
};

// Deleting a review also removes it from every course that picked it.
const remove = async (req, res) => {
  try {
    const r = await FeaturedReview.findByIdAndDelete(req.params.id);
    if (!r) return res.status(404).json({ status: false, message: "Review not found" });
    await Course.updateMany({ m_course_featured_reviews: r._id }, { $pull: { m_course_featured_reviews: r._id } });
    res.json({ status: true, message: "Review deleted" });
  } catch (e) {
    res.status(500).json({ status: false, message: e.message });
  }
};

// body: { review_ids: [id, ...] } in display order
const setCourseReviews = async (req, res) => {
  try {
    const ids = [...new Set((req.body.review_ids || []).map(String))].filter((id) => mongoose.Types.ObjectId.isValid(id));
    const course = await Course.findByIdAndUpdate(req.params.id, { m_course_featured_reviews: ids }, { new: true }).select("m_course_featured_reviews");
    if (!course) return res.status(404).json({ status: false, message: "Course not found" });
    res.json({ status: true, message: "Course reviews saved", data: course.m_course_featured_reviews.map(String) });
  } catch (e) {
    res.status(500).json({ status: false, message: e.message });
  }
};

// Active reviews a course picked, in the picked order (used by the public course page).
const forCourse = async (ids) => {
  if (!ids?.length) return [];
  const rows = await FeaturedReview.find({ _id: { $in: ids }, status: 1 }).lean();
  const byId = new Map(rows.map((r) => [String(r._id), r]));
  return ids
    .map((id) => byId.get(String(id)))
    .filter(Boolean)
    .map((r) => ({ id: String(r._id), name: r.name, designation: r.designation, rating: r.rating, text: r.text, image: r.image || null, video: r.youtube_url || "" }));
};

module.exports = { list, create, update, toggleStatus, remove, setCourseReviews, forCourse };
