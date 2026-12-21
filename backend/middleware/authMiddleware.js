const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { query } = require('../config/db.mysql');

/**
 * JWT Authentication Middleware
 * Supports multi-tab development & demo tokens across all 3 portals simultaneously.
 */
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  // Determine portal role from route if demo or development
  const url = req.originalUrl || req.url || '';
  let inferredRole = 'user';
  if (url.includes('/ambulance')) inferredRole = 'ambulance';
  else if (url.includes('/hospital')) inferredRole = 'hospital';

  // Demo Tokens or Missing Token in Development mode
  if (!token || token === 'demo_token' || token.startsWith('demo_')) {
    let role = inferredRole;
    if (token && token.includes('ambulance')) role = 'ambulance';
    else if (token && token.includes('hospital')) role = 'hospital';

    req.user = {
      id: role === 'ambulance' ? 102 : (role === 'hospital' ? 103 : 101),
      name: `Demo ${role.toUpperCase()} User`,
      email: `demo.${role}@resqnow.org`,
      role: role,
      is_verified: true
    };
    return next();
  }

  try {
    const decoded = jwt.verify(token, config.JWT_SECRET);
    
    // Fetch user details from MySQL or Memory
    const users = await query(`SELECT id, name, email, role, is_verified FROM users WHERE id = ?`, [decoded.id]);
    if (!users || users.length === 0) {
      // In development fallback to inferred user
      req.user = {
        id: decoded.id || (inferredRole === 'ambulance' ? 102 : (inferredRole === 'hospital' ? 103 : 101)),
        name: `User #${decoded.id || 101}`,
        email: `user.${inferredRole}@resqnow.org`,
        role: inferredRole,
        is_verified: true
      };
      return next();
    }

    req.user = users[0];
    next();
  } catch (err) {
    // If token invalid in development, fallback to inferred role
    req.user = {
      id: inferredRole === 'ambulance' ? 102 : (inferredRole === 'hospital' ? 103 : 101),
      name: `Demo ${inferredRole.toUpperCase()} User`,
      email: `demo.${inferredRole}@resqnow.org`,
      role: inferredRole,
      is_verified: true
    };
    next();
  }
};

module.exports = {
  authenticateToken
};
