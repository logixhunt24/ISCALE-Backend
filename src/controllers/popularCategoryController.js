const mongoose = require("mongoose");
const PopularCategory = require("../models/popularCategory");
require("../models/course"); // registers the model that `courses` populates from

// Valid, de-duplicated ObjectIds in the order given
const cleanIds = (ids) => {
  if (!Array.isArray(ids)) return [];
  const seen = new Set();
  return ids.filter((id) => {
    const key = String(id);
    if (!mongoose.Types.ObjectId.isValid(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const TABS = { isAll: { $ne: true } }; // every query below is about tabs unless it says otherwise

const populated = (query) =>
  query.populate({ path: "courses", select: "m_course_title m_course_status" });

// ADMIN: tabs in order with their courses.
const getAll = async (req, res) => {
  try {
    const data = await populated(
      PopularCategory.find(TABS).sort({ order: 1, _id: 1 }),
    );

    res.json({ status: true, data });
  } catch (err) {
    res.status(500).json({ status: false, message: err.message });
  }
};

const create = async (req, res) => {
  try {
    const title = (req.body.title || "").trim();
    if (!title) {
      return res.status(400).json({ status: false, message: "Title is required" });
    }

    const last = await PopularCategory.findOne(TABS).sort({ order: -1 });
    const created = await PopularCategory.create({
      title,
      order: last ? last.order + 1 : 0,
      status: req.body.status !== undefined ? Number(req.body.status) : 1,
      courses: cleanIds(req.body.courses),
    });

    res.status(201).json({
      status: true,
      message: "Category created",
      data: await populated(PopularCategory.findById(created._id)),
    });
  } catch (err) {
    res.status(500).json({ status: false, message: err.message });
  }
};

// Partial update: title, status and/or courses (the full ordered list)
const update = async (req, res) => {
  try {
    const category = await PopularCategory.findOne({ _id: req.params.id, ...TABS });
    if (!category) {
      return res.status(404).json({ status: false, message: "Category not found" });
    }

    if (req.body.title !== undefined) {
      const title = String(req.body.title).trim();
      if (!title) {
        return res.status(400).json({ status: false, message: "Title is required" });
      }
      category.title = title;
    }
    if (req.body.status !== undefined) category.status = Number(req.body.status);
    if (req.body.courses !== undefined) category.courses = cleanIds(req.body.courses);

    await category.save();

    res.json({
      status: true,
      message: "Category updated",
      data: await populated(PopularCategory.findById(category._id)),
    });
  } catch (err) {
    res.status(500).json({ status: false, message: err.message });
  }
};

const remove = async (req, res) => {
  try {
    const deleted = await PopularCategory.findOneAndDelete({ _id: req.params.id, ...TABS });
    if (!deleted) {
      return res.status(404).json({ status: false, message: "Category not found" });
    }
    res.json({ status: true, message: "Category deleted" });
  } catch (err) {
    res.status(500).json({ status: false, message: err.message });
  }
};

// body: { ids: [categoryId, ...] } in the new display order
const reorder = async (req, res) => {
  try {
    const ids = cleanIds(req.body.ids);
    await PopularCategory.bulkWrite(
      ids.map((id, index) => ({
        updateOne: { filter: { _id: id }, update: { $set: { order: index } } },
      })),
    );
    res.json({ status: true, message: "Order saved" });
  } catch (err) {
    res.status(500).json({ status: false, message: err.message });
  }
};

// PUBLIC: active categories in order; courses are ids in display order.
// The website maps them onto the course list it already loads.
const publicGetAll = async (req, res) => {
  try {
    const categories = await PopularCategory.find({ status: 1, ...TABS })
      .sort({ order: 1, _id: 1 })
      .lean();
    res.json({
      status: true,
      data: categories.map((c) => ({
        _id: c._id,
        title: c.title,
        courses: (c.courses || []).map(String),
      })),
    });
  } catch (err) {
    res.status(500).json({ status: false, message: err.message });
  }
};

module.exports = { getAll, create, update, remove, reorder, publicGetAll };
