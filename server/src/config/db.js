const dns = require('dns');
const mongoose = require('mongoose');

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

  // Fallback when Node's DNS resolver defaults to localhost, which breaks mongodb+srv:// SRV lookups
  if (mongoUri.startsWith('mongodb+srv://')) {
    const currentServers = dns.getServers();
    if (
      currentServers.length === 0 ||
      currentServers.every((server) => server === '127.0.0.1' || server === '::1')
    ) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    }
  }

  try {
    const conn = await mongoose.connect(mongoUri);
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
