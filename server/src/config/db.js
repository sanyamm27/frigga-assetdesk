const dns = require('dns');
const mongoose = require('mongoose');

const TEST_DB_NAME = 'assetdesk_test';

/**
 * Fallback when Node's DNS resolver defaults to localhost, which breaks mongodb+srv:// SRV lookups.
 */
const applySrvDnsFallback = (mongoUri) => {
  if (mongoUri.startsWith('mongodb+srv://')) {
    const currentServers = dns.getServers();
    if (
      currentServers.length === 0 ||
      currentServers.every((server) => server === '127.0.0.1' || server === '::1')
    ) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    }
  }
};

/**
 * Extracts the database name from a mongodb:// or mongodb+srv:// URI without leaking credentials.
 */
const extractDatabaseName = (uri) => {
  if (typeof uri !== 'string') {
    return null;
  }

  const trimmed = uri.trim();
  const schemeMatch = trimmed.match(/^mongodb(?:\+srv)?:\/\/(.+)$/);
  if (!schemeMatch) {
    return null;
  }

  const withoutQuery = schemeMatch[1].split('?')[0];
  const slashIndex = withoutQuery.indexOf('/');
  if (slashIndex === -1) {
    return '';
  }

  const rawPath = withoutQuery.slice(slashIndex + 1);
  if (!rawPath || rawPath.includes('/')) {
    return '';
  }

  try {
    return decodeURIComponent(rawPath);
  } catch {
    return rawPath;
  }
};

/**
 * Validates explicit test-mode configuration before any test database connection is attempted.
 */
const validateTestDatabaseConfig = ({ testEnv, testUri, devUri } = {}) => {
  if (testEnv !== 'true') {
    throw new Error('Test database connection requires ASSETDESK_TEST_ENV=true');
  }

  const normalizedTestUri = typeof testUri === 'string' ? testUri.trim() : '';
  if (!normalizedTestUri) {
    throw new Error('Test database connection requires MONGODB_TEST_URI');
  }

  const normalizedDevUri = typeof devUri === 'string' ? devUri.trim() : '';
  if (normalizedDevUri && normalizedTestUri === normalizedDevUri) {
    throw new Error('MONGODB_TEST_URI must differ from MONGODB_URI');
  }

  const dbName = extractDatabaseName(normalizedTestUri);
  if (dbName === null) {
    throw new Error('MONGODB_TEST_URI must be a valid mongodb:// or mongodb+srv:// URI');
  }
  if (dbName !== TEST_DB_NAME) {
    throw new Error(`MONGODB_TEST_URI must target the "${TEST_DB_NAME}" database`);
  }

  return normalizedTestUri;
};

/**
 * Connects to MongoDB using the MONGODB_URI environment variable.
 * Skips connection with a warning if MONGODB_URI is not defined.
 */
const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    console.warn('MONGODB_URI is not set. Skipping MongoDB connection.');
    return null;
  }

  applySrvDnsFallback(mongoUri);

  try {
    const conn = await mongoose.connect(mongoUri);
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

/**
 * Connects to the isolated test MongoDB database and verifies replica-set or mongos topology.
 * Rejects without falling back to MONGODB_URI or exposing credentials.
 */
const connectTestDB = async (config = {}) => {
  const testUri = validateTestDatabaseConfig({
    testEnv: config.testEnv ?? process.env.ASSETDESK_TEST_ENV,
    testUri: config.testUri ?? process.env.MONGODB_TEST_URI,
    devUri: config.devUri ?? process.env.MONGODB_URI,
  });

  applySrvDnsFallback(testUri);

  let conn;
  try {
    conn = await mongoose.connect(testUri);
  }  catch (error) {
  console.error('Test MongoDB connection error:', error);
  throw error;
}

  try {
    const hello = await conn.connection.db.admin().command({ hello: 1 });
    const isReplicaSet = Boolean(hello && hello.setName);
    const isMongos = Boolean(hello && hello.msg === 'isdbgrid');

    if (!isReplicaSet && !isMongos) {
      throw new Error(
        'Test MongoDB deployment must be a replica set or mongos to support transactions'
      );
    }

    return conn;
  } catch (error) {
    await mongoose.disconnect().catch(() => {});
    if (error.message.includes('replica set or mongos')) {
      throw error;
    }
    throw new Error('Failed to verify test MongoDB deployment topology');
  }
};

connectDB.connectTestDB = connectTestDB;
connectDB.validateTestDatabaseConfig = validateTestDatabaseConfig;

module.exports = connectDB;
