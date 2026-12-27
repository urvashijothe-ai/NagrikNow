const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Per-file write queue for safe atomic persistence
const writeQueues = new Map();

function getFilePath(collection) {
  return path.join(DATA_DIR, `${collection}.json`);
}

function readCollection(collection, fallback = []) {
  ensureDirs();
  const filePath = getFilePath(collection);
  if (!fs.existsSync(filePath)) {
    writeCollectionSync(collection, fallback);
    return JSON.parse(JSON.stringify(fallback));
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return JSON.parse(JSON.stringify(fallback));
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Error reading ${collection}.json:`, err.message);
    return JSON.parse(JSON.stringify(fallback));
  }
}

function writeCollectionSync(collection, data) {
  ensureDirs();
  const filePath = getFilePath(collection);
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function writeCollection(collection, data) {
  const prev = writeQueues.get(collection) || Promise.resolve();
  const next = prev.then(() => {
    writeCollectionSync(collection, data);
  }).catch((err) => {
    console.error(`Error writing ${collection}.json:`, err.message);
  });
  writeQueues.set(collection, next);
  return next;
}

function updateCollection(collection, updater, fallback = []) {
  const current = readCollection(collection, fallback);
  const updated = updater(current);
  writeCollectionSync(collection, updated);
  return updated;
}

module.exports = {
  DATA_DIR,
  UPLOAD_DIR,
  ensureDirs,
  readCollection,
  writeCollection,
  writeCollectionSync,
  updateCollection,
};
