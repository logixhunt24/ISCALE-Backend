const nodemailer = require("nodemailer");
const { get, usesSettings } = require("../services/appSettings");

// SMTP details saved on the Application Setting page, or null when they are incomplete.
const smtpFromSettings = async () => {
  const [host, user, pass, port, encryption, fromName] = await Promise.all([
    get("SMTP Host"), get("SMTP Username"), get("SMTP Password"), get("SMTP Port"), get("Mail Encryption"), get("Mail From Name"),
  ]);
  if (!host || !user || !pass) return null;

  const portNumber = Number(port) || 587;
  const enc = String(encryption).toUpperCase();
  return {
    transport: {
      host,
      port: portNumber,
      secure: enc === "SSL" || (!enc && portNumber === 465),
      requireTLS: enc === "TLS",
      auth: { user, pass },
    },
    from: fromName ? `"${fromName.replace(/"/g, "")}" <${user}>` : user,
  };
};

const smtpFromEnv = () => ({
  transport: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  },
  from: process.env.MAIL_FROM || process.env.SMTP_USER,
});

// One transporter per distinct configuration
const transporters = new Map();
const transporterFor = (cfg) => {
  const key = JSON.stringify(cfg.transport);
  if (!transporters.has(key)) transporters.set(key, nodemailer.createTransport(cfg.transport));
  return transporters.get(key);
};

const sendEmail = async ({ to, subject, html, text }) => {
  const cfg = ((await usesSettings("Email Source")) && (await smtpFromSettings())) || smtpFromEnv();
  return transporterFor(cfg).sendMail({ from: cfg.from, to, subject, html, text });
};

// For the admin's "Send test email" button: always uses the saved settings, so they can be
// checked before "Email Source" is switched over to them.
sendEmail.sendTestWithSettings = async (to) => {
  const cfg = await smtpFromSettings();
  if (!cfg) throw new Error("Fill in SMTP Host, Username and Password first, and save them.");
  const t = nodemailer.createTransport(cfg.transport);
  await t.verify();
  return t.sendMail({
    from: cfg.from,
    to,
    subject: "Test email from your Application Setting",
    text: "This is a test. Your SMTP settings work.",
  });
};

module.exports = sendEmail;
