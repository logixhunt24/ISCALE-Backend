const crypto = require("crypto");
const WebSession = require("../models/web_session");

// A student can be signed in on one website and one mobile app at a time. Each platform
// has its own session id on the same record; logging in again on a platform replaces that
// platform's id, which signs the older device out (see authMiddleware).
const PLATFORMS = {
  web: { id: "session_id", at: "last_login" },
  app: { id: "app_session_id", at: "app_last_login" },
};

// Sent by the website on every request; the mobile apps do not send it.
const isWebClient = (req) =>
  String(req?.headers?.["x-client-platform"] || "").toLowerCase() === "web";

const platformOf = (req, forceWeb = false) => (forceWeb || isWebClient(req) ? "web" : "app");

// "userId:platform" -> { sid, at }  — keeps the per-request check off the database.
const CACHE_MS = 15 * 1000;
const cache = new Map();

const remember = (userId, platform, sid) => cache.set(userId + ":" + platform, { sid, at: Date.now() });

// Starts a new session on this platform for the user and returns its id, replacing any previous one.
const startSession = async (userId, platform, req) => {
  const p = PLATFORMS[platform];
  const sid = crypto.randomUUID();
  await WebSession.findOneAndUpdate(
    { user_id: String(userId) },
    {
      [p.id]: sid,
      [p.at]: new Date(),
      ...(platform === "web" && {
        user_agent: String(req?.headers?.["user-agent"] || "").slice(0, 255),
        ip: String(req?.headers?.["x-forwarded-for"] || req?.ip || "").split(",")[0].trim().slice(0, 64),
      }),
    },
    { upsert: true, new: true },
  );
  remember(String(userId), platform, sid);
  return sid;
};

// Is `sid` still the user's current session on that platform?
const isCurrentSession = async (userId, platform, sid) => {
  const p = PLATFORMS[platform] || PLATFORMS.web;
  const key = String(userId);
  const hit = cache.get(key + ":" + platform);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.sid === sid;

  const row = await WebSession.findOne({ user_id: key }).select(p.id).lean();
  const current = row?.[p.id];

  if (!current) {
    // No record (e.g. the write after login was lost): adopt this token instead of locking the student out.
    await WebSession.updateOne({ user_id: key }, { $set: { [p.id]: sid, [p.at]: new Date() } }, { upsert: true });
    remember(key, platform, sid);
    return true;
  }

  remember(key, platform, current);
  return current === sid;
};

module.exports = { isWebClient, platformOf, startSession, isCurrentSession };
