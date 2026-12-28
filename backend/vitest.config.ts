import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    testTimeout: 60000,
    hookTimeout: 60000,
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret_1234567890',
    },
    include: ['src/tests/**/*.test.ts'],
  },
});
