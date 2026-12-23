/**
 * Script to import hints & solutions from an Excel or CSV file
 * Usage:
 *   node scripts/importHintsExcel.js <path-to-file.xlsx>
 */
const fs = require('fs');
const path = require('path');
const { importFromBuffer } = require('../Backend/hintsManager');

const targetFile = process.argv[2] || path.resolve(__dirname, '../public/tests/hints_and_solutions_template.xlsx');

if (!fs.existsSync(targetFile)) {
  console.error(`❌ File not found: ${targetFile}`);
  console.log('Usage: node scripts/importHintsExcel.js <path-to-file.xlsx>');
  process.exit(1);
}

try {
  console.log(`📖 Reading spreadsheet: ${targetFile}...`);
  const buffer = fs.readFileSync(targetFile);
  const count = importFromBuffer(buffer);
  console.log(`✅ Success! Imported and indexed ${count} question hints & solutions.`);
} catch (err) {
  console.error('❌ Failed importing hints:', err.message);
  process.exit(1);
}

