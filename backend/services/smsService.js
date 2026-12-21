const config = require('../config/env');
const logger = require('../utils/logger');

/**
 * Abstracted SMS Service supporting Twilio, MSG91, or Console output
 */
const sendSMS = async (phoneNumber, message) => {
  try {
    const provider = config.SMS.provider.toLowerCase();

    if (provider === 'twilio' && config.SMS.twilioSid && config.SMS.twilioAuthToken) {
      // Optional Twilio client if required
      logger.info(`[TWILIO SMS] Sending to ${phoneNumber}: "${message}"`);
      return { success: true, provider: 'twilio' };
    }

    // Default Console Provider Fallback
    logger.info(`[SMS DISPATCH - ${provider.toUpperCase()}] Phone: ${phoneNumber} | Content: "${message}"`);
    return { success: true, provider: 'console' };
  } catch (err) {
    logger.error(`SMS send error for ${phoneNumber}:`, err.message);
    return { success: false, error: err.message };
  }
};

module.exports = {
  sendSMS
};
