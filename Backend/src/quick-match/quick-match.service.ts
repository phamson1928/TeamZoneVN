import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { REDIS_CLIENT } from '../common/redis/redis-client.provider';
import { NotificationsService } from '../notifications/notifications.service';
import { ChatGateway } from '../chat/chat.gateway';
import { JoinQuickMatchDto } from './dto/join-quick-match.dto';

const UNLOCK_SCRIPT = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

@Injectable()
export class QuickMatchService {
  private readonly storageBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly notificationsService: NotificationsService,
    private readonly chatGateway: ChatGateway,
    private readonly configService: ConfigService,
  ) {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
    this.storageBaseUrl = `${supabaseUrl}/storage/v1/object/public/game-assets`;
  }

  private transformAssetUrl(path?: string | null): string | null {
    if (!path) return null;
    if (path.startsWith('http')) return path;
    return `${this.storageBaseUrl}/${path}`;
  }

  private queueKey(gameId: string, requiredPlayers: number): string {
    return `qm:queue:${gameId}:${requiredPlayers}`;
  }

  private lockKey(gameId: string, requiredPlayers: number): string {
    return `qm:lock:${gameId}:${requiredPlayers}`;
  }

  private async withQueueLock<T>(
    gameId: string,
    requiredPlayers: number,
    fn: () => Promise<T>,
  ): Promise<T> {
    const key = this.lockKey(gameId, requiredPlayers);
    const token = randomUUID();
    let acquired = false;

    for (let attempt = 0; attempt < 10; attempt++) {
      const ok = await this.redis.set(key, token, 'PX', 5000, 'NX');
      if (ok === 'OK') {
        acquired = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 60));
    }

    if (!acquired) {
      throw new ConflictException(
        'Hàng đợi đang bận xử lý, vui lòng thử lại sau giây lát',
      );
    }

    try {
      return await fn();
    } finally {
      await this.redis.eval(UNLOCK_SCRIPT, 1, key, token);
    }
  }

  private areRanksCompatible(a?: string | null, b?: string | null): boolean {
    if (!a || !b) return true;
    return a.trim().toLowerCase() === b.trim().toLowerCase();
  }

  async joinQueue(userId: string, dto: JoinQuickMatchDto) {
    const game = await this.prisma.game.findUnique({
      where: { id: dto.gameId },
    });
    if (!game || !game.isActive) {
      throw new NotFoundException('Game không tồn tại hoặc đang tạm khóa');
    }

    const cleanedRank = dto.rank?.trim() || null;
    const cleanedRole = dto.role?.trim() || null;

    const existing = await this.prisma.quickMatchQueue.findUnique({
      where: { userId },
    });
    if (existing) {
      throw new ConflictException('Bạn đang ở trong hàng đợi Quick Match');
    }

    return this.withQueueLock(dto.gameId, dto.requiredPlayers, async () => {
      const doubleCheck = await this.prisma.quickMatchQueue.findUnique({
        where: { userId },
      });
      if (doubleCheck) {
        throw new ConflictException('Bạn đang ở trong hàng đợi Quick Match');
      }

      const entry = await this.prisma.quickMatchQueue.create({
        data: {
          userId,
          gameId: dto.gameId,
          requiredPlayers: dto.requiredPlayers,
          rank: cleanedRank,
          role: cleanedRole,
        },
      });

      const zKey = this.queueKey(dto.gameId, dto.requiredPlayers);
      await this.redis.zadd(zKey, Date.now(), userId);

      const candidates = await this.prisma.quickMatchQueue.findMany({
        where: {
          gameId: dto.gameId,
          requiredPlayers: dto.requiredPlayers,
        },
        orderBy: { createdAt: 'asc' },
        include: {
          user: {
            select: { id: true, username: true, avatarUrl: true },
          },
        },
      });

      const candidateIds = candidates.map((c) => c.userId);
      const blocks = await this.prisma.userBlock.findMany({
        where: {
          OR: [
            { blockerId: { in: candidateIds } },
            { blockedId: { in: candidateIds } },
          ],
        },
        select: { blockerId: true, blockedId: true },
      });

      const isBlockedPair = (a: string, b: string) =>
        blocks.some(
          (blk) =>
            (blk.blockerId === a && blk.blockedId === b) ||
            (blk.blockerId === b && blk.blockedId === a),
        );

      // Anchor around the newly joined user so they get matched immediately if compatible peers exist
      const anchor = candidates.find((c) => c.userId === userId) ?? entry;
      const selected: typeof candidates = [];

      const anchorWithUser = candidates.find((c) => c.userId === userId);
      if (anchorWithUser) {
        selected.push(anchorWithUser);
      }

      for (const candidate of candidates) {
        if (selected.length >= dto.requiredPlayers) break;
        if (candidate.userId === userId) continue;

        const compatibleWithAll = selected.every(
          (member) =>
            !isBlockedPair(member.userId, candidate.userId) &&
            this.areRanksCompatible(member.rank, candidate.rank),
        );
        if (compatibleWithAll) {
          selected.push(candidate);
        }
      }

      if (selected.length < dto.requiredPlayers) {
        const queueCount = await this.redis.zcard(zKey);
        return {
          matched: false,
          inQueue: true,
          queueCount: Math.max(queueCount, candidates.length),
          entry,
        };
      }

      const matchedUserIds = selected.map((s) => s.userId);
      const leaderId = selected[0].userId;

      const created = await this.prisma.$transaction(async (tx) => {
        const zone = await tx.zone.create({
          data: {
            gameId: dto.gameId,
            ownerId: leaderId,
            title: `Quick Match - ${game.name}`,
            description: `Đội ghép tự động (${dto.requiredPlayers} người)`,
            requiredPlayers: dto.requiredPlayers - 1,
            targetRank:
              anchor.rank ?? selected.find((s) => s.rank)?.rank ?? null,
            neededRoles: [],
            status: 'FULL',
            autoApprove: true,
          },
        });

        const group = await tx.group.create({
          data: {
            zoneId: zone.id,
            leaderId,
            gameId: dto.gameId,
            members: {
              createMany: {
                data: matchedUserIds.map((uid, idx) => ({
                  userId: uid,
                  role: idx === 0 ? 'LEADER' : 'MEMBER',
                })),
              },
            },
          },
        });

        await tx.quickMatchQueue.deleteMany({
          where: { userId: { in: matchedUserIds } },
        });

        return { zone, group };
      });

      await this.redis.zrem(zKey, ...matchedUserIds);

      const members = selected.map((s) => ({
        id: s.user.id,
        username: s.user.username,
        avatarUrl: s.user.avatarUrl,
        rank: s.rank,
        role: s.role,
      }));

      await this.notificationsService.createMany(matchedUserIds, {
        type: NotificationType.QUICK_MATCH_FOUND,
        title: `Đã tìm thấy đội ${game.name}!`,
        data: {
          groupId: created.group.id,
          zoneId: created.zone.id,
          gameId: game.id,
        },
      });

      for (const uid of matchedUserIds) {
        this.chatGateway.emitQuickMatchFound(uid, {
          groupId: created.group.id,
          zoneId: created.zone.id,
          gameId: game.id,
          gameName: game.name,
          members,
        });
      }

      void this.notificationsService.sendPushToUsers(matchedUserIds, {
        title: `Tìm thấy đội ${game.name}!`,
        body: `Đã ghép đủ ${dto.requiredPlayers} người. Vào phòng chat ngay!`,
        data: {
          type: NotificationType.QUICK_MATCH_FOUND,
          groupId: created.group.id,
          zoneId: created.zone.id,
        },
      });

      return {
        matched: true,
        groupId: created.group.id,
        zoneId: created.zone.id,
        game: { id: game.id, name: game.name },
        members,
      };
    });
  }

  async leaveQueue(userId: string) {
    const existing = await this.prisma.quickMatchQueue.findUnique({
      where: { userId },
    });
    if (!existing) {
      return { left: false, message: 'Bạn không ở trong hàng đợi nào' };
    }

    await this.prisma.quickMatchQueue.deleteMany({
      where: { userId },
    });
    await this.redis.zrem(
      this.queueKey(existing.gameId, existing.requiredPlayers),
      userId,
    );

    return { left: true, message: 'Đã rời khỏi hàng đợi Quick Match' };
  }

  async getStatus(userId: string) {
    const entry = await this.prisma.quickMatchQueue.findUnique({
      where: { userId },
      include: {
        game: {
          select: { id: true, name: true, iconUrl: true },
        },
      },
    });

    if (!entry) {
      return { inQueue: false, entry: null, queueCount: 0 };
    }

    const queueCount = await this.prisma.quickMatchQueue.count({
      where: {
        gameId: entry.gameId,
        requiredPlayers: entry.requiredPlayers,
      },
    });

    return {
      inQueue: true,
      entry: {
        ...entry,
        game: entry.game
          ? {
              ...entry.game,
              iconUrl: this.transformAssetUrl(entry.game.iconUrl),
            }
          : entry.game,
      },
      queueCount,
    };
  }
}
