import { connectDB, disconnectDB } from './config/db.js';
import { logger } from './config/logger.js';
import { seedDefaults } from './services/seed.service.js';

async function run() {
  await connectDB();
  await seedDefaults();
  logger.info('Seed completed successfully');
  await disconnectDB();
}

run().catch((err) => {
  logger.error({ err }, 'Seed failed');
  process.exit(1);
});
