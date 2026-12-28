import { logger } from '../config/logger.js';
import { expireOverdueSubscriptions } from '../services/subscription.service.js';

let intervalRef: NodeJS.Timeout | null = null;

export function startSubscriptionExpiryJob(intervalMs = 60_000): void {
  if (intervalRef) return;
  intervalRef = setInterval(() => {
    void expireOverdueSubscriptions()
      .then((count) => {
        if (count > 0) {
          logger.info({ expiredCount: count }, 'Expired overdue subscriptions');
        }
      })
      .catch((err) => {
        logger.error({ err }, 'Subscription expiry job error');
      });
  }, intervalMs);
  intervalRef.unref();
}

export function stopSubscriptionExpiryJob(): void {
  if (intervalRef) {
    clearInterval(intervalRef);
    intervalRef = null;
  }
}
