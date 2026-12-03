const jwt = require("jsonwebtoken");
const { platformOf, startSession } = require("./webSession");

// ===============================
// GENERATE JWT TOKEN
// ===============================
const generateTokenAdmin = (admin) => {
  return jwt.sign(
    {
      id: admin._id,
      email: admin.kh_admin_email,
      contact: admin.kh_admin_phone,
      role: admin.kh_role,
    },
    process.env.JWT_SECRET,
    { expiresIn: "60d" }
  );
};

const generateTokenUser = (user) => {
  return jwt.sign(
    {
      id: user._id,
      email: user.c_email,
      contact: user.c_contact,
      role: 2
    },
    process.env.JWT_SECRET,
    { expiresIn: "60d" }
  );
};

// Use this at login. Every student login gets a session id for its platform (website or
// mobile app; forceWeb for the browser-redirect Google flow). Only the newest login on each
// platform stays valid, so one website and one app can be signed in at a time.
const issueUserToken = async (user, req, { forceWeb = false } = {}) => {
  const plat = platformOf(req, forceWeb);
  const sid = await startSession(user._id, plat, req);
  return jwt.sign(
    {
      id: user._id,
      email: user.c_email,
      contact: user.c_contact,
      role: 2,
      sid,
      plat,
    },
    process.env.JWT_SECRET,
    { expiresIn: "60d" }
  );
};

const generateResetToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      mobile: user.c_contact,
      type: "password_reset",
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "5m",
    }
  );
};

const generateRegisterToken = (mobile) => {
  return jwt.sign(
    {
      mobile,
      type: "register",
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "10m",
    }
  );
};

const generateEmailChangeToken = (user) => {
  return jwt.sign(
    {
      id: user._id.toString(),
      type: "email_change",
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "15m",
    }
  );
};

module.exports = {
  generateTokenAdmin,
  generateTokenUser,
  issueUserToken,
  generateResetToken,
  generateRegisterToken,
  generateEmailChangeToken,
};