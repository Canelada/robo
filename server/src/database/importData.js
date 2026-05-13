require('dotenv').config();

const fs = require('fs');
const path = require('path');
const db = require('./database');
const { runMigrations } = require('./migrate');
const { ensureDefaultUser } = require('../services/authService');

async function importData() {
  const seedDir = path.join(__dirname, 'seed');
  const files = fs
    .readdirSync(seedDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  await runMigrations();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(seedDir, file), 'utf8');
    console.log(`import ${file}`);

    await db.query('BEGIN');
    try {
      await db.query(sql);
      await db.query('COMMIT');
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    }
  }

  await ensureDefaultUser();
}

if (require.main === module) {
  importData()
    .then(() => {
      console.log('import data ok');
      process.exit(0);
    })
    .catch((error) => {
      console.error('import data failed:', error);
      process.exit(1);
    });
}

module.exports = { importData };
