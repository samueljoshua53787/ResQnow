/**
 * ResQnow Database Seeder Script
 * Run `node seed.js` to seed MySQL and MongoDB databases with initial demo data.
 */

const path = require('path');
const mysqlConfig = require('../backend/config/env').MYSQL;
const mysql = require('mysql2/promise');

async function seed() {
  console.log('🌱 Starting ResQnow Database Seed...');
  
  try {
    const connection = await mysql.createConnection({
      host: mysqlConfig.host,
      port: mysqlConfig.port,
      user: mysqlConfig.user,
      password: mysqlConfig.password
    });

    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${mysqlConfig.database}\`;`);
    await connection.query(`USE \`${mysqlConfig.database}\`;`);
    console.log(`✅ MySQL Connected & Database '${mysqlConfig.database}' initialized.`);

    // Seed Hospitals
    const [rows] = await connection.query('SELECT COUNT(*) as count FROM hospitals');
    if (rows[0].count === 0) {
      await connection.query(`
        INSERT INTO hospitals (name, registration_no, address, contact_no, bed_capacity, available_beds, lat, lng) VALUES
        ('Manipal Hospital HAL Airport Road', 'HOSP-BLR-001', '98, HAL Old Airport Rd, Kodihalli, Bengaluru', '+91 80 2502 4444', 40, 12, 12.9582, 77.6493),
        ('Fortis Hospital Bannerghatta Road', 'HOSP-BLR-002', '154/9, Bannerghatta Main Rd, Bengaluru', '+91 80 6621 4444', 50, 8, 12.8948, 77.5985),
        ('Apollo Hospital Sheshadripuram', 'HOSP-BLR-003', '1, Platform Rd, Sheshadripuram, Bengaluru', '+91 80 4668 8888', 35, 15, 12.9897, 77.5732)
      `);
      console.log('✅ Seeded default hospitals into MySQL.');
    } else {
      console.log('ℹ️ Hospitals already seeded.');
    }

    await connection.end();
    console.log('🎉 Database seeding complete!');
  } catch (err) {
    console.warn(`⚠️ MySQL Seed Warning: ${err.message}`);
    console.log('ℹ️ In-Memory DB Engine will automatically seed runtime fallback data when backend starts without MySQL.');
  }
}

seed();
