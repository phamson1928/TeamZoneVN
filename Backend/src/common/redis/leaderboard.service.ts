import { Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from './redis-client.provider';

@Injectable()
export class LeaderboardRedisService {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async addScore(userId: string, score: number, key = 'lb:all'): Promise<void> {
    await this.redis.zadd(key, score, userId);
  }

  async removeMember(userId: string, key = 'lb:all'): Promise<void> {
    await this.redis.zrem(key, userId);
  }

  async getTop(
    limit = 50,
    key = 'lb:all',
  ): Promise<{ userId: string; score: number }[]> {
    const raw = await this.redis.zrevrange(key, 0, limit - 1, 'WITHSCORES');
    const result: { userId: string; score: number }[] = [];
    for (let i = 0; i < raw.length; i += 2) {
      result.push({ userId: raw[i], score: Number(raw[i + 1]) });
    }
    return result;
  }

  async setExpiry(key = 'lb:all', seconds = 120): Promise<void> {
    await this.redis.expire(key, seconds);
  }

  async invalidate(keys: string[]): Promise<void> {
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }
}
