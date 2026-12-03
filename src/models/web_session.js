const mongoose = require("mongoose");

// The active sessions per student: one website (session_id) and one mobile app (app_session_id).
// Logging in again on a platform replaces that platform's id and signs the older device out (see authMiddleware).
const webSessionSchema = new mongoose.Schema(
  {
    user_id: { type: String, required: true, unique: true, index: true },
    session_id: { type: String, default: "" }, // website session
    app_session_id: { type: String, default: "" }, // mobile app session
    app_last_login: { type: Date },
    user_agent: { type: String, default: "" },
    ip: { type: String, default: "" },
    last_login: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

module.exports = mongoose.model("web_session", webSessionSchema);
