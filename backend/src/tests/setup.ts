import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedDefaults } from '../services/seed.service.js';
import { matchmakingStore } from '../matchmaking/store.js';

let mongod: MongoMemoryServer | null = null;

export async function setupTestDb() {
  process.env.NODE_ENV = 'test';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret_1234567890';
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await connectDB(uri);
  await seedDefaults();
  matchmakingStore.resetAllForTests();
}

export async function teardownTestDb() {
  matchmakingStore.resetAllForTests();
  await disconnectDB();
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}

export function buildAdultPayload(overrides: Record<string, unknown> = {}) {
  const rand = Math.random().toString(36).slice(2, 8);
  return {
    fullName: `Test User ${rand}`,
    username: `user_${rand}`,
    email: `user_${rand}@example.com`,
    password: 'StrongPassword1!',
    confirmPassword: 'StrongPassword1!',
    dateOfBirth: '1998-05-15',
    gender: 'male',
    country: 'IN',
    ageConfirmed: true,
    guidelinesAccepted: true,
    ...overrides,
  };
}
