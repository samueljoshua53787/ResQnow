const mysql = require('mysql2/promise');
const config = require('./env');
const logger = require('../utils/logger');

let pool = null;
let isFallback = false;

// Memory storage for fallback mode when MySQL is offline
const memoryStore = {
  users: [],
  ambulance_drivers: [],
  hospitals: [],
  emergency_contacts: [],
  otp_verifications: [],
  emergency_incidents: [],
  refresh_tokens: [],
  _autoId: 100
};

// Seed sample hospital and ambulance if memory mode
const seedMemoryData = () => {
  if (memoryStore.hospitals.length === 0) {
    memoryStore.hospitals.push({
      id: 1,
      name: 'Manipal Hospital HAL Airport Road',
      registration_no: 'HOSP-BLR-001',
      address: '98, HAL Old Airport Rd, Kodihalli, Bengaluru, Karnataka 560017',
      contact_no: '+91 80 2502 4444',
      bed_capacity: 40,
      available_beds: 12,
      lat: 12.9582,
      lng: 77.6493
    });
    memoryStore.hospitals.push({
      id: 2,
      name: 'Fortis Hospital Bannerghatta Road',
      registration_no: 'HOSP-BLR-002',
      address: '154/9, Bannerghatta Main Rd, Opposite IIM, Bengaluru, Karnataka 560076',
      contact_no: '+91 80 6621 4444',
      bed_capacity: 50,
      available_beds: 8,
      lat: 12.8948,
      lng: 77.5985
    });
    memoryStore.hospitals.push({
      id: 3,
      name: 'Apollo Hospital Sheshadripuram',
      registration_no: 'HOSP-BLR-003',
      address: '1, Old No. 28, Platform Rd, Sheshadripuram, Bengaluru, Karnataka 560020',
      contact_no: '+91 80 4668 8888',
      bed_capacity: 35,
      available_beds: 15,
      lat: 12.9897,
      lng: 77.5732
    });
  }
};

const initMySQL = async () => {
  try {
    pool = mysql.createPool({
      host: config.MYSQL.host,
      port: config.MYSQL.port,
      user: config.MYSQL.user,
      password: config.MYSQL.password,
      database: config.MYSQL.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 3000
    });

    // Test connection
    const connection = await pool.getConnection();
    logger.info('Connected to MySQL Database successfully');
    
    // Auto-create tables
    await createTables(connection);
    connection.release();
    return pool;
  } catch (err) {
    logger.warn(`MySQL connection failed (${err.message}). Activating In-Memory Relational Engine.`);
    isFallback = true;
    seedMemoryData();
    return null;
  }
};

const createTables = async (connection) => {
  const tableQueries = [
    `CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('user', 'ambulance', 'hospital') NOT NULL DEFAULT 'user',
      is_verified BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );`,
    `CREATE TABLE IF NOT EXISTS ambulance_drivers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      license_no VARCHAR(100) NOT NULL,
      vehicle_no VARCHAR(100) NOT NULL,
      vehicle_type VARCHAR(50) DEFAULT 'Standard ALS Ambulance',
      base_location VARCHAR(255) DEFAULT 'Bangalore Central Depot',
      is_verified BOOLEAN DEFAULT FALSE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );`,
    `CREATE TABLE IF NOT EXISTS hospitals (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL,
      name VARCHAR(255) NOT NULL,
      registration_no VARCHAR(100) NOT NULL,
      address TEXT NOT NULL,
      contact_no VARCHAR(50) NOT NULL,
      bed_capacity INT DEFAULT 20,
      available_beds INT DEFAULT 5,
      lat DECIMAL(10, 8) DEFAULT 12.9716,
      lng DECIMAL(11, 8) DEFAULT 77.5946,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );`,
    `CREATE TABLE IF NOT EXISTS emergency_contacts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      name VARCHAR(255) NOT NULL,
      phone VARCHAR(50) NOT NULL,
      relationship VARCHAR(100) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );`,
    `CREATE TABLE IF NOT EXISTS otp_verifications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL,
      email VARCHAR(255) NOT NULL,
      otp_hash VARCHAR(255) NOT NULL,
      purpose VARCHAR(50) NOT NULL DEFAULT 'verification',
      expires_at DATETIME NOT NULL,
      used BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );`,
    `CREATE TABLE IF NOT EXISTS emergency_incidents (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      ambulance_id INT NULL,
      hospital_id INT NULL,
      status ENUM('triggered', 'assigned', 'in_transit', 'resolved', 'cancelled') DEFAULT 'triggered',
      lat DECIMAL(10, 8) NOT NULL,
      lng DECIMAL(11, 8) NOT NULL,
      speed_before FLOAT DEFAULT 0,
      impact_magnitude FLOAT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      resolved_at TIMESTAMP NULL
    );`,
    `CREATE TABLE IF NOT EXISTS refresh_tokens (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      token_hash VARCHAR(255) NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );`
  ];

  for (const query of tableQueries) {
    await connection.query(query);
  }

  // Seed default hospitals if table empty
  const [rows] = await connection.query('SELECT COUNT(*) as count FROM hospitals');
  if (rows[0].count === 0) {
    await connection.query(`
      INSERT INTO hospitals (name, registration_no, address, contact_no, bed_capacity, available_beds, lat, lng) VALUES
      ('Manipal Hospital HAL Airport Road', 'HOSP-BLR-001', '98, HAL Old Airport Rd, Kodihalli, Bengaluru', '+91 80 2502 4444', 40, 12, 12.9582, 77.6493),
      ('Fortis Hospital Bannerghatta Road', 'HOSP-BLR-002', '154/9, Bannerghatta Main Rd, Bengaluru', '+91 80 6621 4444', 50, 8, 12.8948, 77.5985),
      ('Apollo Hospital Sheshadripuram', 'HOSP-BLR-003', '1, Platform Rd, Sheshadripuram, Bengaluru', '+91 80 4668 8888', 35, 15, 12.9897, 77.5732)
    `);
  }
};

/**
 * Execute SQL query with parameter binding or fallback to memory store
 */
const query = async (sql, params = []) => {
  if (!isFallback && pool) {
    const [results] = await pool.execute(sql, params);
    return results;
  }
  // Memory Store Engine for Fallback
  return handleMemoryQuery(sql, params);
};

const handleMemoryQuery = (sql, params) => {
  const cleanSql = sql.trim().toLowerCase();
  
  if (cleanSql.startsWith('insert into users')) {
    const id = ++memoryStore._autoId;
    const user = {
      id,
      name: params[0],
      email: params[1],
      password_hash: params[2],
      role: params[3] || 'user',
      is_verified: params[4] !== undefined ? params[4] : false,
      created_at: new Date()
    };
    memoryStore.users.push(user);
    return { insertId: id, affectedRows: 1 };
  }

  if (cleanSql.startsWith('select * from users where email')) {
    const email = params[0];
    return memoryStore.users.filter(u => u.email === email);
  }

  if (cleanSql.startsWith('select * from users where id')) {
    const id = parseInt(params[0], 10);
    return memoryStore.users.filter(u => u.id === id);
  }

  if (cleanSql.startsWith('update users set is_verified')) {
    const isVerified = params[0];
    const userId = parseInt(params[1], 10);
    const user = memoryStore.users.find(u => u.id === userId);
    if (user) user.is_verified = isVerified;
    return { affectedRows: user ? 1 : 0 };
  }

  if (cleanSql.startsWith('update users set password_hash')) {
    const passHash = params[0];
    const email = params[1];
    const user = memoryStore.users.find(u => u.email === email);
    if (user) user.password_hash = passHash;
    return { affectedRows: user ? 1 : 0 };
  }

  if (cleanSql.startsWith('insert into ambulance_drivers')) {
    const id = ++memoryStore._autoId;
    const driver = {
      id,
      user_id: params[0],
      license_no: params[1],
      vehicle_no: params[2],
      vehicle_type: params[3] || 'Standard ALS Ambulance',
      base_location: params[4] || 'Bangalore Central Depot',
      is_verified: params[5] !== undefined ? params[5] : false
    };
    memoryStore.ambulance_drivers.push(driver);
    return { insertId: id, affectedRows: 1 };
  }

  if (cleanSql.startsWith('select * from ambulance_drivers where user_id')) {
    const userId = parseInt(params[0], 10);
    return memoryStore.ambulance_drivers.filter(d => d.user_id === userId);
  }

  if (cleanSql.startsWith('insert into hospitals')) {
    const id = ++memoryStore._autoId;
    const hospital = {
      id,
      user_id: params[0],
      name: params[1],
      registration_no: params[2],
      address: params[3],
      contact_no: params[4],
      bed_capacity: params[5] || 20,
      available_beds: params[6] || 5,
      lat: params[7] || 12.9716,
      lng: params[8] || 77.5946
    };
    memoryStore.hospitals.push(hospital);
    return { insertId: id, affectedRows: 1 };
  }

  if (cleanSql.startsWith('select * from hospitals where user_id')) {
    const userId = parseInt(params[0], 10);
    return memoryStore.hospitals.filter(h => h.user_id === userId);
  }

  if (cleanSql.includes('from hospitals')) {
    return [...memoryStore.hospitals];
  }

  if (cleanSql.startsWith('update hospitals set available_beds')) {
    const beds = parseInt(params[0], 10);
    const id = parseInt(params[1], 10);
    const hosp = memoryStore.hospitals.find(h => h.id === id || h.user_id === id);
    if (hosp) hosp.available_beds = beds;
    return { affectedRows: hosp ? 1 : 0 };
  }

  if (cleanSql.startsWith('insert into emergency_contacts')) {
    const id = ++memoryStore._autoId;
    const contact = {
      id,
      user_id: params[0],
      name: params[1],
      phone: params[2],
      relationship: params[3],
      created_at: new Date()
    };
    memoryStore.emergency_contacts.push(contact);
    return { insertId: id, affectedRows: 1 };
  }

  if (cleanSql.startsWith('delete from emergency_contacts where user_id')) {
    const userId = parseInt(params[0], 10);
    memoryStore.emergency_contacts = memoryStore.emergency_contacts.filter(c => c.user_id !== userId);
    return { affectedRows: 1 };
  }

  if (cleanSql.startsWith('select * from emergency_contacts where user_id')) {
    const userId = parseInt(params[0], 10);
    return memoryStore.emergency_contacts.filter(c => c.user_id === userId);
  }

  if (cleanSql.startsWith('insert into otp_verifications')) {
    const id = ++memoryStore._autoId;
    const otpRec = {
      id,
      user_id: params[0],
      email: params[1],
      otp_hash: params[2],
      purpose: params[3] || 'verification',
      expires_at: params[4],
      used: false
    };
    memoryStore.otp_verifications.push(otpRec);
    return { insertId: id, affectedRows: 1 };
  }

  if (cleanSql.includes('from otp_verifications where email')) {
    const email = params[0];
    const purpose = params[1] || 'verification';
    return memoryStore.otp_verifications
      .filter(o => o.email === email && o.purpose === purpose && !o.used)
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  }

  if (cleanSql.startsWith('update otp_verifications set used')) {
    const id = parseInt(params[0], 10);
    const otpRec = memoryStore.otp_verifications.find(o => o.id === id);
    if (otpRec) otpRec.used = true;
    return { affectedRows: otpRec ? 1 : 0 };
  }

  if (cleanSql.startsWith('insert into emergency_incidents')) {
    const id = ++memoryStore._autoId;
    const incident = {
      id,
      user_id: params[0],
      lat: params[1],
      lng: params[2],
      speed_before: parseFloat(params[3]) || 0,
      impact_magnitude: parseFloat(params[4]) || 0,
      status: 'triggered',
      ambulance_id: null,
      hospital_id: null,
      created_at: new Date()
    };
    memoryStore.emergency_incidents.push(incident);
    return { insertId: id, affectedRows: 1 };
  }

  // Active / Triggered Emergency Incidents with User details joined
  if (cleanSql.includes('from emergency_incidents')) {
    let list = [...memoryStore.emergency_incidents];

    if (cleanSql.includes('where ei.status in') || cleanSql.includes('where status in')) {
      if (cleanSql.includes("'assigned', 'in_transit'")) {
        list = list.filter(i => ['assigned', 'in_transit'].includes(i.status));
      } else if (cleanSql.includes("'triggered', 'assigned'")) {
        list = list.filter(i => ['triggered', 'assigned'].includes(i.status));
      }
    } else if (cleanSql.includes('where id =') || cleanSql.includes('where ei.id =')) {
      const id = parseInt(params[0], 10);
      list = list.filter(i => i.id === id);
    } else if (cleanSql.includes('where user_id =') || cleanSql.includes('where ei.user_id =')) {
      const userId = parseInt(params[0], 10);
      list = list.filter(i => i.user_id === userId);
    }

    // Attach joined user details (victim_name)
    return list.map(i => {
      const user = memoryStore.users.find(u => u.id === i.user_id);
      return {
        ...i,
        victim_name: user?.name || `Driver (Victim #${i.user_id})`,
        victim_email: user?.email || 'driver@resqnow.org'
      };
    }).sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  }

  if (cleanSql.includes('from ambulance_drivers')) {
    let drivers = [...memoryStore.ambulance_drivers];
    if (cleanSql.includes('where ad.user_id =') || cleanSql.includes('where user_id =')) {
      const userId = parseInt(params[0], 10);
      drivers = drivers.filter(d => d.user_id === userId);
    }
    return drivers.map(d => {
      const user = memoryStore.users.find(u => u.id === d.user_id);
      return {
        ...d,
        driver_name: user?.name || 'Verified Ambulance Unit',
        name: user?.name || 'Verified Ambulance Unit',
        email: user?.email || 'ambulance@resqnow.org'
      };
    });
  }

  if (cleanSql.startsWith('update emergency_incidents set ambulance_id')) {
    const ambId = params[0];
    const status = params[1];
    const id = parseInt(params[2], 10);
    const incident = memoryStore.emergency_incidents.find(i => i.id === id);
    if (incident) {
      incident.ambulance_id = ambId;
      incident.status = status;
    }
    return { affectedRows: incident ? 1 : 0 };
  }

  if (cleanSql.startsWith('update emergency_incidents set hospital_id')) {
    const hospId = params[0];
    const status = params[1];
    const id = parseInt(params[2], 10);
    const incident = memoryStore.emergency_incidents.find(i => i.id === id);
    if (incident) {
      incident.hospital_id = hospId;
      incident.status = status;
    }
    return { affectedRows: incident ? 1 : 0 };
  }

  if (cleanSql.startsWith('update emergency_incidents set status')) {
    const status = params[0];
    const id = parseInt(params[1], 10);
    const incident = memoryStore.emergency_incidents.find(i => i.id === id);
    if (incident) incident.status = status;
    return { affectedRows: incident ? 1 : 0 };
  }

  return [];
};

module.exports = {
  initMySQL,
  query,
  isFallback: () => isFallback,
  memoryStore
};
