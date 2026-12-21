const { query } = require('../config/db.mysql');
const logger = require('../utils/logger');

/**
 * Get Emergency Contacts for Logged-In User
 */
const getEmergencyContacts = async (req, res) => {
  const userId = req.user.id;
  const contacts = await query(
    `SELECT id, name, phone, relationship FROM emergency_contacts WHERE user_id = ? ORDER BY id ASC`,
    [userId]
  );

  return res.json({
    success: true,
    data: contacts
  });
};

/**
 * Save / Replace Emergency Contacts (Must be exactly 4)
 */
const saveEmergencyContacts = async (req, res) => {
  const userId = req.user.id;
  const { contacts } = req.body;

  if (!Array.isArray(contacts) || contacts.length !== 4) {
    return res.status(400).json({
      success: false,
      message: 'Validation Error: You must provide exactly 4 emergency contacts.'
    });
  }

  // Delete existing contacts for user
  await query(`DELETE FROM emergency_contacts WHERE user_id = ?`, [userId]);

  // Insert 4 new contacts
  for (const c of contacts) {
    await query(
      `INSERT INTO emergency_contacts (user_id, name, phone, relationship) VALUES (?, ?, ?, ?)`,
      [userId, c.name.trim(), c.phone.trim(), c.relationship.trim()]
    );
  }

  const updatedContacts = await query(
    `SELECT id, name, phone, relationship FROM emergency_contacts WHERE user_id = ? ORDER BY id ASC`,
    [userId]
  );

  return res.json({
    success: true,
    message: 'Emergency contacts saved successfully!',
    data: updatedContacts
  });
};

/**
 * Get User Profile
 */
const getProfile = async (req, res) => {
  const userId = req.user.id;
  const users = await query(`SELECT id, name, email, role, is_verified, created_at FROM users WHERE id = ?`, [userId]);
  if (users.length === 0) {
    return res.status(404).json({ success: false, message: 'User profile not found.' });
  }

  const contacts = await query(`SELECT id, name, phone, relationship FROM emergency_contacts WHERE user_id = ?`, [userId]);

  return res.json({
    success: true,
    data: {
      ...users[0],
      isVerified: Boolean(users[0].is_verified),
      emergencyContacts: contacts
    }
  });
};

module.exports = {
  getEmergencyContacts,
  saveEmergencyContacts,
  getProfile
};
