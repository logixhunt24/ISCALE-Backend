// Reads the values saved on the admin's Application Setting page (one row per setting).
// Cached briefly so settings can be used on busy paths without a database read each time.
const ApplicationSetting = require("../models/application_settings");

const TTL_MS = 15 * 1000;
let cache = null;
let loadedAt = 0;

const load = async () => {
  if (cache && Date.now() - loadedAt < TTL_MS) return cache;
  try {
    const rows = await ApplicationSetting.find({}).lean();
    cache = Object.fromEntries(rows.map((r) => [r.m_app_key, { value: r.m_app_value || "", file: r.setting_file || "" }]));
    loadedAt = Date.now();
  } catch (err) {
    // shortcut: on a database error use whatever we had (or nothing), so callers fall back to server config
    cache = cache || {};
  }
  return cache;
};

const get = async (key, fallback = "") => (await load())[key]?.value || fallback;
const getFile = async (key) => (await load())[key]?.file || "";

// Call after any change so it takes effect immediately instead of after the cache expires
const invalidate = () => { cache = null; };

// Email, payments and SMS can come from the server's own configuration (.env, the default)
// or from the Application Setting page. The admin chooses with "<Name> Source".
const USE_SETTINGS = "These settings";
const usesSettings = async (sourceKey) => (await get(sourceKey)) === USE_SETTINGS;

module.exports = { get, getFile, invalidate, usesSettings, USE_SETTINGS };
