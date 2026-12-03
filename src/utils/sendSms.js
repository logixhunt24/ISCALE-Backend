const axios = require("axios");
const { get, usesSettings } = require("../services/appSettings");

const DEFAULTS = {
  url: "http://api.msg91.com/api/sendhttp.php",
  authkey: "306537AEgE6Y0PTXM85de4b274",
  sender: "THEiSC",
};

// Uses the MSG91 details from the Application Setting page only when "SMS Source" is set to
// "These settings"; otherwise the values the server has always used.
const sendSms = async (message, mobile, dltid) => {
  try {
    let cfg = DEFAULTS;
    if (await usesSettings("SMS Source")) {
      const [url, authkey, sender] = await Promise.all([get("Msg 91 API Url"), get("Msg 91 API Key"), get("Msg 91 Sender ID")]);
      if (authkey && sender) cfg = { url: url || DEFAULTS.url, authkey, sender };
    }

    const response = await axios.post(cfg.url, null, {
      params: {
        authkey: cfg.authkey,
        mobiles: mobile,
        message,
        sender: cfg.sender,
        route: 4,
        DLT_TE_ID: dltid,
      },
    });

    return response.data;
  } catch (error) {
    console.log(error.message);
    throw error;
  }
};

module.exports = sendSms;
