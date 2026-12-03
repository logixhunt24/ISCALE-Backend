const Razorpay = require("razorpay");
const { get, usesSettings } = require("../services/appSettings");

// Keys come from the server's .env by default. With "Payment Source" = "These settings"
// they come from the Application Setting page: the live pair or the test pair, per "Gateway Status".
const resolveRazorpay = async () => {
  if (await usesSettings("Payment Source")) {
    const live = (await get("Gateway Status")) !== "Test Mode";
    const keyId = await get(live ? "Razorpay Live Key" : "Razorpay Test Key");
    const keySecret = await get(live ? "Razorpay Live Secret" : "Razorpay Test Secret");
    if (keyId && keySecret) return { keyId, keySecret };
  }
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    return { keyId: process.env.RAZORPAY_KEY_ID, keySecret: process.env.RAZORPAY_KEY_SECRET };
  }
  throw new Error("Razorpay is not configured - set the keys on the Application Setting page or RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET");
};

const clients = new Map();
// { client, keyId, keySecret } for the current configuration
const getRazorpay = async () => {
  const cfg = await resolveRazorpay();
  const id = `${cfg.keyId}|${cfg.keySecret}`;
  if (!clients.has(id)) clients.set(id, new Razorpay({ key_id: cfg.keyId, key_secret: cfg.keySecret }));
  return { client: clients.get(id), ...cfg };
};

// "Online Payment" = Inactive on the settings page switches paying off for everyone
const onlinePaymentsEnabled = async () => (await get("Online Payment")) !== "Inactive";
const PAYMENTS_OFF_MESSAGE = "Online payments are temporarily unavailable. Please try again later.";

module.exports = { resolveRazorpay, getRazorpay, onlinePaymentsEnabled, PAYMENTS_OFF_MESSAGE };
