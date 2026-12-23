const mongoose = require('mongoose');
const env = require('./env');

const connectDB = async (uriOverride) => {
  const uri = uriOverride || env.mongodbUri;
  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(uri, {
    autoIndex: !env.isProd,
    serverSelectionTimeoutMS: 8000,
  });

  if (!env.isTest) {
    console.log(`[MongoDB] Connected: ${conn.connection.host}/${conn.connection.name}`);
  }
  return conn;
};

const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

module.exports = { connectDB, disconnectDB };
