/**
 * Development helper for running the OpsPilot API against an ephemeral
 * mongodb-memory-server instance when a local mongod daemon is not installed.
 *
 * NOTE: Production and normal development should use server.js with MONGODB_URI.
 */
const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDB, disconnectDB } = require('../config/db');
const env = require('../config/env');
const app = require('../app');
const { seedDatabase } = require('./seed');

const start = async () => {
  if (env.isProd) {
    throw new Error('devWithMemoryDb cannot be used in production.');
  }
  const mongod = await MongoMemoryServer.create({
    instance: { dbName: 'opspilot_dev' },
  });
  const uri = mongod.getUri();
  await connectDB(uri);
  await seedDatabase({ clearExisting: true });

  const server = app.listen(env.port, () => {
    console.log(`[OpsPilot Dev Memory DB] Real MongoDB (in-memory) ready at ${uri}`);
    console.log(`[OpsPilot API] Listening on http://localhost:${env.port}`);
  });

  const cleanup = async () => {
    server.close(async () => {
      await disconnectDB();
      await mongod.stop();
      process.exit(0);
    });
  };

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
};

start().catch((err) => {
  console.error('[OpsPilot Dev Memory DB] Startup failed:', err);
  process.exit(1);
});
