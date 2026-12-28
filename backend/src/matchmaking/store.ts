import { getRedisClient, isRedisReady } from '../config/redis.js';
import type { ChatMode, Gender, MatchPreference } from '../types/socket.js';

export interface QueueEntry {
  userId: string;
  socketId: string;
  mode: ChatMode;
  preference: MatchPreference;
  gender: Gender;
  country: string;
  language: string;
  showCountry: boolean;
  joinedAt: number;
  lastPartnerId?: string;
}

export interface ActiveMatch {
  sessionId: string;
  mode: ChatMode;
  userA: {
    userId: string;
    socketId: string;
    preference: MatchPreference;
    country: string;
    language: string;
    showCountry: boolean;
    trialDeducted: boolean;
    disconnectedAt?: number;
  };
  userB: {
    userId: string;
    socketId: string;
    preference: MatchPreference;
    country: string;
    language: string;
    showCountry: boolean;
    trialDeducted: boolean;
    disconnectedAt?: number;
  };
  startedAt: number;
}

const REDIS_QUEUE_KEY = 'omnilivein:mm:queue';
const REDIS_ONLINE_KEY = 'omnilivein:mm:online';
const REDIS_SESSION_PREFIX = 'omnilivein:mm:session:';
const REDIS_USER_SESSION_PREFIX = 'omnilivein:mm:user_session:';

class MatchmakingStore {
  private queue = new Map<string, QueueEntry>();
  private onlineUsers = new Map<string, Set<string>>(); // userId -> socketIds
  private sessions = new Map<string, ActiveMatch>(); // sessionId -> ActiveMatch
  private userToSession = new Map<string, string>(); // userId -> sessionId
  private lastPartner = new Map<string, string>(); // userId -> partnerUserId

  async setUserOnline(userId: string, socketId: string): Promise<void> {
    let set = this.onlineUsers.get(userId);
    if (!set) {
      set = new Set();
      this.onlineUsers.set(userId, set);
    }
    set.add(socketId);

    if (isRedisReady()) {
      await getRedisClient()?.sadd(REDIS_ONLINE_KEY, userId);
    }
  }

  async setUserOffline(userId: string, socketId: string): Promise<boolean> {
    const set = this.onlineUsers.get(userId);
    if (set) {
      set.delete(socketId);
      if (set.size === 0) {
        this.onlineUsers.delete(userId);
        if (isRedisReady()) {
          await getRedisClient()?.srem(REDIS_ONLINE_KEY, userId);
        }
        return true; // user has no remaining sockets
      }
    }
    return false;
  }

  async getOnlineUserCount(): Promise<number> {
    if (isRedisReady()) {
      const count = await getRedisClient()?.scard(REDIS_ONLINE_KEY);
      if (typeof count === 'number') return count;
    }
    return this.onlineUsers.size;
  }

  isUserOnline(userId: string): boolean {
    const set = this.onlineUsers.get(userId);
    return Boolean(set && set.size > 0);
  }

  getSocketIds(userId: string): string[] {
    return Array.from(this.onlineUsers.get(userId) ?? []);
  }

  async enqueue(entry: QueueEntry): Promise<void> {
    this.queue.set(entry.userId, entry);
    if (isRedisReady()) {
      await getRedisClient()?.hset(REDIS_QUEUE_KEY, entry.userId, JSON.stringify(entry));
    }
  }

  async dequeue(userId: string): Promise<QueueEntry | undefined> {
    const entry = this.queue.get(userId);
    this.queue.delete(userId);
    if (isRedisReady()) {
      await getRedisClient()?.hdel(REDIS_QUEUE_KEY, userId);
    }
    return entry;
  }

  getQueueEntry(userId: string): QueueEntry | undefined {
    return this.queue.get(userId);
  }

  listQueue(): QueueEntry[] {
    return Array.from(this.queue.values());
  }

  getQueueSize(): number {
    return this.queue.size;
  }

  async saveSession(match: ActiveMatch): Promise<void> {
    this.sessions.set(match.sessionId, match);
    this.userToSession.set(match.userA.userId, match.sessionId);
    this.userToSession.set(match.userB.userId, match.sessionId);
    this.lastPartner.set(match.userA.userId, match.userB.userId);
    this.lastPartner.set(match.userB.userId, match.userA.userId);

    if (isRedisReady()) {
      const redis = getRedisClient();
      if (redis) {
        await redis
          .multi()
          .set(`${REDIS_SESSION_PREFIX}${match.sessionId}`, JSON.stringify(match), 'EX', 60 * 60 * 6)
          .set(`${REDIS_USER_SESSION_PREFIX}${match.userA.userId}`, match.sessionId, 'EX', 60 * 60 * 6)
          .set(`${REDIS_USER_SESSION_PREFIX}${match.userB.userId}`, match.sessionId, 'EX', 60 * 60 * 6)
          .exec();
      }
    }
  }

  getSession(sessionId: string): ActiveMatch | undefined {
    return this.sessions.get(sessionId);
  }

  getSessionByUser(userId: string): ActiveMatch | undefined {
    const sid = this.userToSession.get(userId);
    if (!sid) return undefined;
    return this.sessions.get(sid);
  }

  getActiveSessionCount(): number {
    return this.sessions.size;
  }

  getActiveVideoSessionCount(): number {
    let count = 0;
    for (const s of this.sessions.values()) {
      if (s.mode === 'video') count++;
    }
    return count;
  }

  getLastPartner(userId: string): string | undefined {
    return this.lastPartner.get(userId);
  }

  async removeSession(sessionId: string): Promise<ActiveMatch | undefined> {
    const match = this.sessions.get(sessionId);
    if (!match) return undefined;
    this.sessions.delete(sessionId);
    if (this.userToSession.get(match.userA.userId) === sessionId) {
      this.userToSession.delete(match.userA.userId);
    }
    if (this.userToSession.get(match.userB.userId) === sessionId) {
      this.userToSession.delete(match.userB.userId);
    }

    if (isRedisReady()) {
      const redis = getRedisClient();
      if (redis) {
        await redis
          .multi()
          .del(`${REDIS_SESSION_PREFIX}${sessionId}`)
          .del(`${REDIS_USER_SESSION_PREFIX}${match.userA.userId}`)
          .del(`${REDIS_USER_SESSION_PREFIX}${match.userB.userId}`)
          .exec();
      }
    }
    return match;
  }

  async pruneStaleQueue(maxAgeMs = 120_000): Promise<number> {
    const now = Date.now();
    let pruned = 0;
    for (const [userId, entry] of this.queue.entries()) {
      if (now - entry.joinedAt > maxAgeMs || !this.isUserOnline(userId)) {
        await this.dequeue(userId);
        pruned++;
      }
    }
    return pruned;
  }

  resetAllForTests(): void {
    this.queue.clear();
    this.onlineUsers.clear();
    this.sessions.clear();
    this.userToSession.clear();
    this.lastPartner.clear();
  }
}

export const matchmakingStore = new MatchmakingStore();
