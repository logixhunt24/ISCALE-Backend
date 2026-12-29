const ApplicationSetting = require("../models/application_settings");
const { invalidate, get: getSetting } = require("../services/appSettings");
const sendEmail = require("../utils/sendEmail");
const Enrollment = require("../models/course_enrollment");
const Candidate = require("../models/candidates");
const Course = require("../models/course");
const fs = require("fs");
const mongoose = require("mongoose");
const { deleteFromCloudinary } = require("../utils/cloudinaryHelper");

const deleteFile = async (req) => {
  try {
    if (req.files?.setting_file?.length > 0) {
      const filePath = req.files.setting_file[0].path;
      await deleteFromCloudinary(filePath);
    }
  } catch (error) {
    console.log("File delete error:", error.message);
  }
};

// Add Setting
const addSetting = async (req, res) => {
  try {
    const { m_app_key, m_app_value } = req.body;

    if (!m_app_key) {
      deleteFile(req);

      return res.status(400).json({
        status: false,
        message: "Setting key is required",
      });
    }

    const exists = await ApplicationSetting.findOne({ m_app_key });

    if (exists) {
      deleteFile(req);

      return res.status(400).json({
        status: false,
        message: "Key already exists",
      });
    }

    let settingFile = "";

    if (req.files?.setting_file?.length > 0) {
      settingFile = req.files.setting_file[0].path;
    }

    const setting = await ApplicationSetting.create({
      m_app_key,
      m_app_value: m_app_value || "",
      setting_file: settingFile,
    });

    invalidate();
    return res.status(201).json({
      status: true,
      message: "Setting added successfully",
      data: setting,
    });
  } catch (error) {
    deleteFile(req);

    return res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

// Update Setting
const updateSetting = async (req, res) => {
  try {
    const { id } = req.params;
    const { m_app_key, m_app_value } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      deleteFile(req);

      return res.status(400).json({
        status: false,
        message: "Invalid setting id",
      });
    }

    const setting = await ApplicationSetting.findById(id);

    if (!setting) {
      deleteFile(req);

      return res.status(404).json({
        status: false,
        message: "Setting not found",
      });
    }

    if (m_app_key && m_app_key !== setting.m_app_key) {
      const duplicateKey = await ApplicationSetting.findOne({
        m_app_key,
        _id: { $ne: id },
      });

      if (duplicateKey) {
        deleteFile(req);

        return res.status(400).json({
          status: false,
          message: "Key already exists",
        });
      }
    }

    // New image uploaded
    if (req.files?.setting_file?.length > 0) {
      if (setting.setting_file) {
        if (setting.setting_file.startsWith("http")) {
          await deleteFromCloudinary(setting.setting_file);
        } else if (fs.existsSync(`src/uploads/settings/${setting.setting_file}`)) {
          fs.unlinkSync(`src/uploads/settings/${setting.setting_file}`);
        }
      }

      setting.setting_file = req.files.setting_file[0].path;
    } else if (m_app_value !== undefined) {
      setting.m_app_value = m_app_value;
    }

    if (m_app_key) {
      setting.m_app_key = m_app_key;
    }

    await setting.save();
    invalidate();

    return res.status(200).json({
      status: true,
      message: "Setting updated successfully",
      data: setting,
    });
  } catch (error) {
    deleteFile(req);

    return res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

// Saves several text settings at once: { settings: { "Application Name": "..." } }.
// Each is one row (m_app_key / m_app_value); missing rows are created.
const saveSettings = async (req, res) => {
  try {
    const input = req.body?.settings;
    const entries = input && typeof input === "object" && !Array.isArray(input) ? Object.entries(input) : [];

    if (!entries.length || entries.some(([key, value]) => !key.trim() || typeof value !== "string")) {
      return res.status(400).json({
        status: false,
        message: "settings must be an object of name -> text value",
      });
    }

    invalidate();
    await ApplicationSetting.bulkWrite(
      entries.map(([key, value]) => ({
        updateOne: {
          filter: { m_app_key: key.trim() },
          update: { $set: { m_app_value: value.trim() } },
          upsert: true,
        },
      })),
    );

    invalidate();
    return res.status(200).json({
      status: true,
      message: "Settings saved",
      saved: entries.length,
    });
  } catch (error) {
    return res.status(500).json({ status: false, message: error.message });
  }
};

const getAllSettings = async (req, res) => {
  try {
    const settings = await ApplicationSetting.find();

    const data = settings.map((item) => ({
      ...item.toObject(),
      setting_file: item.setting_file
        ? (item.setting_file.startsWith("http") ? item.setting_file : `${req.protocol}://${req.get("host")}/uploads/settings/${item.setting_file}`)
        : null,
    }));

    res.status(200).json({
      status: true,
      count: data.length,
      data
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

const getGeneralSettings = async (req, res) => {
  try {
    const settings = await ApplicationSetting.find({
      m_app_key: {
        $in: [
          "Date Format",
          "Time Format",
          "Time Zone",
          "Application Name",
          "Address",
          "Email",
          "Mobile",
          "Alternate Mobile",
        ],
      },
    });

    res.status(200).json({
      status: true,
      data: settings,
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

const getSocialMediaSettings = async (req, res) => {
  try {
    const settings = await ApplicationSetting.find({
      m_app_key: {
        $in: [
          "Facebook Url",
          "Instagram Url",
          "Linkeding Url",
          "Twitter Url",
          "Youtube Url",
          "Whats App",
          "Telegram",
          "Website Url",
          "Playstore Url",
          "Appstore Url",
        ],
      },
    });

    res.status(200).json({
      status: true,
      data: settings,
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

const getSeoSettings = async (req, res) => {
  try {
    const settings = await ApplicationSetting.find({
      m_app_key: {
        $in: [
          "Application Title",
          "Application Keywords",
          "Description",
          "Author",
          "Google Recaptcha",
          "Recaptcha Key",
          "Recaptcha Key Secret",
          "Google Analytics Code",
        ],
      },
    });

    res.status(200).json({
      status: true,
      data: settings,
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

const getEmailSettings = async (req, res) => {
  try {
    const settings = await ApplicationSetting.find({
      m_app_key: {
        $in: [
          "SMTP Host",
          "SMTP Username",
          "SMTP Password",
          "SMTP Port",
          "Mail Encryption",
          "Mail From Name",
        ],
      },
    });

    res.status(200).json({
      status: true,
      data: settings,
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

const getSmsSettings = async (req, res) => {
  try {
    const settings = await ApplicationSetting.find({
      m_app_key: {
        $in: [
          "Msg 91 API Url",
          "Msg 91 API Key",
          "Msg 91 Sender ID",
          "Msg 91 Templete ID",
          "Msg 91 Message",
          "Msg 91 Title",
        ],
      },
    });

    res.status(200).json({
      status: true,
      data: settings,
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

const getPaymentSettings = async (req, res) => {
  try {
    const settings = await ApplicationSetting.find({
      m_app_key: {
        $in: [
          "Online Payment",
          "Razorpay Test Key",
          "Razorpay Test Secret",
          "Razorpay Live Key",
          "Razorpay Live Secret",
          "Gateway Status",
        ],
      },
    });

    res.status(200).json({
      status: true,
      data: settings,
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

const getLiveClassSettings = async (req, res) => {
  try {
    const settings = await ApplicationSetting.find({
      m_app_key: {
        $in: ["Api Key", "Api Secret", "Email Address"],
      },
    });

    res.status(200).json({
      status: true,
      data: settings,
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

const getVisualSettings = async (req, res) => {
  try {
    const settings = await ApplicationSetting.find({
      m_app_key: {
        $in: [
          "App Icon",
          "App Logo",
          "Footer Logo",
          "Mobile Logo",
          "Admin Login Image",
          "Home Screen Image",
          "Default Image",
        ],
      },
    });

    res.status(200).json({
      status: true,
      data: settings,
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

// Public. Timings (seconds) set under Application Setting > Enrollment Popup, plus a random sample of
// real enrollments (first name only) for the website's bottom-left "X enrolled in Y" popup.
// Public (no login): the non-secret settings the website and apps display
const IMAGE_KEYS = {
  appIcon: "App Icon", appLogo: "App Logo", footerLogo: "Footer Logo", mobileLogo: "Mobile Logo",
  adminLoginImage: "Admin Login Image", homeScreenImage: "Home Screen Image", defaultImage: "Default Image",
};

const getPublicSettings = async (req, res) => {
  try {
    const rows = await ApplicationSetting.find({}).lean();
    const v = Object.fromEntries(rows.map((r) => [r.m_app_key, r.m_app_value || ""]));
    const files = Object.fromEntries(rows.map((r) => [r.m_app_key, r.setting_file || ""]));
    const origin = `${req.headers["x-forwarded-proto"] || req.protocol}://${req.get("host")}`;

    // Cloud images are full URLs. Older ones are bare file names kept on this server;
    // send nothing if that file is gone so the site shows its own default instead of a broken image.
    const imageUrl = (file) => {
      if (!file) return "";
      if (file.startsWith("http")) return file;
      return fs.existsSync(`src/uploads/settings/${file}`) ? `${origin}/uploads/settings/${file}` : "";
    };

    return res.json({
      status: true,
      data: {
        general: { name: v["Application Name"], email: v["Email"], mobile: v["Mobile"], alternateMobile: v["Alternate Mobile"], address: v["Address"] },
        social: {
          facebook: v["Facebook Url"], instagram: v["Instagram Url"], linkedin: v["Linkeding Url"], twitter: v["Twitter Url"],
          youtube: v["Youtube Url"], whatsapp: v["Whats App"], telegram: v["Telegram"], website: v["Website Url"],
          playstore: v["Playstore Url"], appstore: v["Appstore Url"],
        },
        seo: { title: v["Application Title"], keywords: v["Application Keywords"], description: v["Description"], author: v["Author"] },
        images: Object.fromEntries(Object.entries(IMAGE_KEYS).map(([k, key]) => [k, imageUrl(files[key])])),
      },
    });
  } catch (error) {
    return res.status(500).json({ status: false, message: error.message });
  }
};

// Admin: sends a real email using the saved SMTP settings, so they can be checked before switching over
const testEmail = async (req, res) => {
  try {
    const to = String(req.body?.to || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return res.status(400).json({ status: false, message: "Enter a valid email address to send the test to" });
    }
    await sendEmail.sendTestWithSettings(to);
    return res.json({ status: true, message: `Test email sent to ${to}. Check that inbox.` });
  } catch (error) {
    return res.status(400).json({ status: false, message: error.message });
  }
};

// Admin: asks Razorpay (read-only) whether the saved keys for the selected mode are accepted
const testRazorpay = async (req, res) => {
  try {
    const live = (await getSetting("Gateway Status")) !== "Test Mode";
    const keyId = await getSetting(live ? "Razorpay Live Key" : "Razorpay Test Key");
    const keySecret = await getSetting(live ? "Razorpay Live Secret" : "Razorpay Test Secret");
    if (!keyId || !keySecret) {
      return res.status(400).json({ status: false, message: `Save the Razorpay ${live ? "Live" : "Test"} key and secret first` });
    }
    const Razorpay = require("razorpay");
    await new Razorpay({ key_id: keyId, key_secret: keySecret }).orders.all({ count: 1 });
    return res.json({ status: true, message: `Razorpay accepted the ${live ? "Live" : "Test"} keys.` });
  } catch (error) {
    const reason = error?.error?.description || error.message || "Razorpay rejected the keys";
    return res.status(400).json({ status: false, message: `Razorpay said: ${reason}` });
  }
};

const POPUP_DEFAULTS = { "Popup Enabled": "Enable", "Popup First Delay": "4", "Popup Visible Time": "5", "Popup Gap Time": "3.5", "Popup Student Source": "Enrolled students", "Popup Students": "" };

const getEnrollmentPopup = async (req, res) => {
  try {
    const rows = await ApplicationSetting.find({ m_app_key: { $in: Object.keys(POPUP_DEFAULTS) } }).lean();
    const cfg = { ...POPUP_DEFAULTS, ...Object.fromEntries(rows.filter((r) => r.m_app_value).map((r) => [r.m_app_key, r.m_app_value])) };
    const sec = (key) => Math.max(1, Number(cfg[key]) || Number(POPUP_DEFAULTS[key]));

    const source = cfg["Popup Student Source"];
    let items = [];

    if (source !== "My list only") {
      const enrollments = await Enrollment.aggregate([{ $match: { status: 1 } }, { $sample: { size: 25 } }]);
      const [students, courses] = await Promise.all([
        Candidate.find({ _id: { $in: enrollments.map((e) => e.user_id) } }).select("c_first_name c_current_city_name").lean(),
        Course.find({ _id: { $in: enrollments.map((e) => e.course_id) } }).select("m_course_title").lean(),
      ]);
      const studentMap = new Map(students.map((s) => [String(s._id), s]));
      const courseMap = new Map(courses.map((c) => [String(c._id), c.m_course_title]));

      items = enrollments
        .map((e) => ({
          name: String(studentMap.get(String(e.user_id))?.c_first_name || "").trim(),
          city: String(studentMap.get(String(e.user_id))?.c_current_city_name || "").trim(),
          course: courseMap.get(String(e.course_id)),
        }))
        .filter((i) => i.name && i.course);
    }

    if (source !== "Enrolled students") {
      let mine = [];
      try { mine = JSON.parse(cfg["Popup Students"] || "[]"); } catch { /* bad JSON: ignore the list */ }
      const clean = (Array.isArray(mine) ? mine : [])
        .map((m) => ({ name: String(m?.name || "").trim(), city: String(m?.city || "").trim(), course: String(m?.course || "").trim() }))
        .filter((m) => m.name);
      // A name without a course gets a random live course title so the popup still reads naturally.
      let titles = [];
      if (clean.some((m) => !m.course)) {
        titles = (await Course.find({ m_course_status: 1 }).select("m_course_title").lean()).map((c) => c.m_course_title).filter(Boolean);
      }
      items = items.concat(
        clean
          .map((m) => ({ ...m, course: m.course || titles[Math.floor(Math.random() * titles.length)] }))
          .filter((m) => m.course)
      );
    }

    return res.json({
      status: true,
      data: {
        enabled: cfg["Popup Enabled"] !== "Disable",
        firstDelay: sec("Popup First Delay"),
        visible: sec("Popup Visible Time"),
        gap: sec("Popup Gap Time"),
        items,
      },
    });
  } catch (error) {
    return res.status(500).json({ status: false, message: error.message });
  }
};

// Admin picker: distinct actively-enrolled students with their latest course.
const listEnrolledStudents = async (req, res) => {
  try {
    const q = String(req.query.search || "").trim();
    const latest = await Enrollment.aggregate([
      { $match: { status: 1 } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: "$user_id", course_id: { $first: "$course_id" } } },
    ]);
    const filter = { _id: { $in: latest.map((l) => l._id) } };
    if (q) filter.c_first_name = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    const students = await Candidate.find(filter).select("c_first_name c_last_name c_current_city_name").sort({ c_first_name: 1 }).limit(100).lean();
    const courseOf = new Map(latest.map((l) => [String(l._id), l.course_id]));
    const courses = await Course.find({ _id: { $in: students.map((st) => courseOf.get(String(st._id))) } }).select("m_course_title").lean();
    const titleOf = new Map(courses.map((c) => [String(c._id), c.m_course_title]));
    const data = students
      .map((st) => ({
        id: String(st._id),
        name: [st.c_first_name, st.c_last_name].filter(Boolean).join(" ").trim(),
        city: String(st.c_current_city_name || "").trim(),
        course: titleOf.get(String(courseOf.get(String(st._id)))) || "",
      }))
      .filter((d) => d.name);
    return res.json({ status: true, data });
  } catch (error) {
    return res.status(500).json({ status: false, message: error.message });
  }
};

module.exports = {
  listEnrolledStudents,
  getPublicSettings,
  testEmail,
  testRazorpay,
  getEnrollmentPopup,
  saveSettings,
  addSetting,
  updateSetting,
  getAllSettings,
  getGeneralSettings,
  getSocialMediaSettings,
  getSeoSettings,
  getEmailSettings,
  getSmsSettings,
  getPaymentSettings,
  getLiveClassSettings,
  getVisualSettings,
};
