import type { Types } from 'mongoose';
import { Notification } from '../models/Notification.js';

type SocketEmitter = (userId: string, event: string, payload: unknown) => void;
let emitToUserFn: SocketEmitter | null = null;

export function registerNotificationEmitter(fn: SocketEmitter): void {
  emitToUserFn = fn;
}

export async function createNotification(input: {
  userId: string | Types.ObjectId;
  title: string;
  body: string;
  type: 'system' | 'subscription' | 'payment' | 'safety' | 'support';
  link?: string;
}) {
  const doc = await Notification.create({
    userId: input.userId,
    title: input.title,
    body: input.body,
    type: input.type,
    link: input.link,
  });

  if (emitToUserFn) {
    emitToUserFn(String(input.userId), 'notification:new', {
      id: doc._id.toString(),
      title: doc.title,
      body: doc.body,
      type: doc.type,
      link: doc.link,
      isRead: doc.isRead,
      createdAt: doc.createdAt,
    });
  }

  return doc;
}

export function emitSubscriptionUpdated(userId: string, payload: unknown): void {
  if (emitToUserFn) {
    emitToUserFn(userId, 'subscription:updated', payload);
  }
}
