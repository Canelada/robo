require('dotenv').config();

const fs = require('fs');
const path = require('path');
const db = require('./database');

async function runMigrations() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  console.log('apply schema.sql');

  await db.query('BEGIN');
  try {
    await db.query(sql);
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log('schema ok');
      process.exit(0);
    })
    .catch((error) => {
      console.error('schema failed:', error);
      process.exit(1);
    });
}

module.exports = { runMigrations };
