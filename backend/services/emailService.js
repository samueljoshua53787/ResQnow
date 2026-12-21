const nodemailer = require('nodemailer');
const config = require('../config/env');
const logger = require('../utils/logger');

let transporter = null;

if (config.EMAIL.user && config.EMAIL.pass) {
  transporter = nodemailer.createTransport({
    host: config.EMAIL.smtpHost,
    port: config.EMAIL.smtpPort,
    secure: config.EMAIL.smtpPort === 465,
    auth: {
      user: config.EMAIL.user,
      pass: config.EMAIL.pass
    }
  });
}

const sendEmail = async ({ to, subject, text, html }) => {
  try {
    if (transporter) {
      const info = await transporter.sendMail({
        from: `ResQnow Emergency Alert <${config.EMAIL.from}>`,
        to,
        subject,
        text,
        html
      });
      logger.info(`Email sent to ${to}: MessageID ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    }
    
    // Console fallback if SMTP credentials not configured
    logger.info(`[EMAIL DISPATCH - CONSOLE FALLBACK] To: ${to} | Subject: ${subject} | Body: ${text || html}`);
    return { success: true, fallback: true };
  } catch (err) {
    logger.error(`Failed to send email to ${to}:`, err.message);
    return { success: false, error: err.message };
  }
};

module.exports = {
  sendEmail
};
