const path = require('path');
const dotenv = require('dotenv');
const { connectTestDB } = require('../../src/config/db');

const TEST_ENV_PATH = path.resolve(__dirname, '../../.env.test');

/**
 * Loads server/.env.test (if present) and connects to the isolated test MongoDB deployment.
 * Never loads server/.env or falls back to MONGODB_URI.
 */
const connectTestDatabase = async () => {
  dotenv.config({ path: TEST_ENV_PATH });

  return connectTestDB({
    testEnv: process.env.ASSETDESK_TEST_ENV,
    testUri: process.env.MONGODB_TEST_URI,
    devUri: process.env.MONGODB_URI,
  });
};

module.exports = {
  connectTestDatabase,
};
