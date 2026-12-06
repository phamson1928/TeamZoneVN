import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { LeaderboardQueryDto } from './dto/leaderboard-query.dto';
import { CreateTeammateReviewDto } from './dto/create-teammate-review.dto';
import { Prisma, ReputationTag } from '@prisma/client';
import { LeaderboardRedisService } from '../common/redis/leaderboard.service';

const REPUTATION_LEADERBOARD_KEY = 'lb:rep:all';
const LEADERBOARD_CACHE_TTL_SECONDS = 120;

@Injectable()
export class LeaderboardService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly leaderboardRedis: LeaderboardRedisService,
  ) {}

  async onModuleInit() {
    try {
      // Đảm bảo mỗi lần deploy/khởi động lại container, cache BXH sẽ đồng bộ lại từ DB
      await this.leaderboardRedis.invalidate([
        'lb:all',
        REPUTATION_LEADERBOARD_KEY,
      ]);
    } catch {
      // Bỏ qua nếu Redis chưa sẵn sàng lúc boot
    }
  }

  async likeUser(likerId: string, userId: string) {
    if (likerId === userId) {
      throw new ConflictException('Bạn không thể like chính mình');
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!targetUser) throw new NotFoundException('User không tồn tại');

    const existingLike = await this.prisma.userLike.findUnique({
      where: { userId_likerId: { userId, likerId } },
    });
    if (existingLike)
      throw new ConflictException('Bạn đã like người dùng này rồi');

    await this.prisma.userLike.create({
      data: { userId, likerId },
    });

    const likeCount = await this.prisma.userLike.count({ where: { userId } });
    await this.leaderboardRedis.addScore(userId, likeCount);
    return { message: 'Đã like thành công', likeCount };
  }

  async unlikeUser(likerId: string, userId: string) {
    const existingLike = await this.prisma.userLike.findUnique({
      where: { userId_likerId: { userId, likerId } },
    });
    if (!existingLike)
      throw new NotFoundException('Bạn chưa like người dùng này');

    await this.prisma.userLike.delete({
      where: { userId_likerId: { userId, likerId } },
    });

    const likeCount = await this.prisma.userLike.count({ where: { userId } });
    if (likeCount > 0) {
      await this.leaderboardRedis.addScore(userId, likeCount);
    } else {
      await this.leaderboardRedis.removeMember(userId);
    }
    return { message: 'Đã bỏ like thành công', likeCount };
  }

  async getLeaderboard(query: LeaderboardQueryDto) {
    const { period = 'all', gameId } = query;

    // period=all, không filter gameId → dùng Redis Sorted Sets, fallback DB nếu cache trống/stale
    if (period === 'all' && !gameId) {
      const entries = await this.leaderboardRedis.getTop();
      if (entries.length > 0) {
        const userIds = entries.map((e) => e.userId);
        const users = await this.prisma.user.findMany({
          where: { id: { in: userIds }, status: 'ACTIVE' },
          select: { id: true, username: true, avatarUrl: true },
        });
        const userMap = new Map(users.map((u) => [u.id, u]));
        const data = entries
          .filter((e) => userMap.has(e.userId))
          .map((e, i) => ({
            rank: i + 1,
            userId: e.userId,
            username: userMap.get(e.userId)!.username,
            avatarUrl: userMap.get(e.userId)!.avatarUrl,
            likeCount: e.score,
          }));
        if (data.length > 0) {
          return { period: 'all', gameId: null, data };
        }
      }

      const dbResult = await this.queryLeaderboardFromDb('all');
      for (const row of dbResult.data) {
        await this.leaderboardRedis.addScore(row.userId, row.likeCount);
      }
      if (dbResult.data.length > 0) {
        await this.leaderboardRedis.setExpiry(
          'lb:all',
          LEADERBOARD_CACHE_TTL_SECONDS,
        );
      }
      return dbResult;
    }

    // Fallback: query SQL cho period=week/month hoặc có gameId filter
    return this.queryLeaderboardFromDb(period, gameId);
  }

  private async queryLeaderboardFromDb(period: string, gameId?: string) {
    let dateFilter: Date | undefined;
    if (period === 'week') {
      dateFilter = new Date();
      dateFilter.setUTCDate(dateFilter.getUTCDate() - 7);
    } else if (period === 'month') {
      dateFilter = new Date();
      dateFilter.setUTCMonth(dateFilter.getUTCMonth() - 1);
    }

    const whereClause = dateFilter
      ? Prisma.sql`WHERE ul."createdAt" >= ${dateFilter}`
      : Prisma.empty;

    const rawLikes: { userId: string; likeCount: bigint }[] = await this.prisma
      .$queryRaw`
        SELECT ul."userId", COUNT(*) AS "likeCount"
        FROM "UserLike" ul
        ${whereClause}
        GROUP BY ul."userId"
        ORDER BY "likeCount" DESC
        LIMIT 50
      `;

    let filteredUserIds = rawLikes.map((r) => r.userId);
    if (gameId) {
      const gameProfiles = await this.prisma.userGameProfile.findMany({
        where: { gameId, userId: { in: filteredUserIds } },
        select: { userId: true },
      });
      const gameUserIds = new Set(gameProfiles.map((p) => p.userId));
      filteredUserIds = filteredUserIds.filter((id) => gameUserIds.has(id));
    }

    const likeMap = new Map(
      rawLikes.map((r) => [r.userId, Number(r.likeCount)]),
    );

    const users = await this.prisma.user.findMany({
      where: { id: { in: filteredUserIds }, status: 'ACTIVE' },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        gameProfiles: gameId
          ? {
              where: { gameId },
              select: { game: { select: { id: true, name: true } } },
            }
          : false,
      },
    });

    const ranked = users
      .map((u) => ({
        rank: 0,
        userId: u.id,
        username: u.username,
        avatarUrl: u.avatarUrl,
        likeCount: likeMap.get(u.id) ?? 0,
        gameProfile:
          gameId && u.gameProfiles ? (u.gameProfiles[0] ?? null) : undefined,
      }))
      .sort((a, b) => b.likeCount - a.likeCount)
      .map((u, idx) => ({ ...u, rank: idx + 1 }));

    return {
      period,
      gameId: gameId ?? null,
      data: ranked,
    };
  }

  async getUserLikeCount(userId: string, requesterId?: string) {
    const [likeCount, isLikedByMe] = await Promise.all([
      this.prisma.userLike.count({ where: { userId } }),
      requesterId
        ? this.prisma.userLike.findUnique({
            where: { userId_likerId: { userId, likerId: requesterId } },
          })
        : Promise.resolve(null),
    ]);

    return {
      likeCount,
      isLikedByMe: !!isLikedByMe,
    };
  }

  // ==========================
  // Phase 3: Group-scoped Reputation
  // ==========================

  async createTeammateReview(
    reviewerId: string,
    groupId: string,
    dto: CreateTeammateReviewDto,
  ) {
    if (reviewerId === dto.targetUserId) {
      throw new BadRequestException('Bạn không thể tự đánh giá chính mình');
    }

    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      select: { id: true },
    });
    if (!group) {
      throw new NotFoundException('Group không tồn tại');
    }

    const members = await this.prisma.groupMember.findMany({
      where: {
        groupId,
        userId: { in: [reviewerId, dto.targetUserId] },
      },
      select: { userId: true },
    });

    const memberIds = new Set(members.map((m) => m.userId));
    if (!memberIds.has(reviewerId)) {
      throw new ForbiddenException('Bạn không phải thành viên của group này');
    }
    if (!memberIds.has(dto.targetUserId)) {
      throw new BadRequestException(
        'Người được đánh giá không phải thành viên của group này',
      );
    }

    const block = await this.prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: reviewerId, blockedId: dto.targetUserId },
          { blockerId: dto.targetUserId, blockedId: reviewerId },
        ],
      },
    });
    if (block) {
      throw new ForbiddenException(
        'Không thể đánh giá người dùng đang có trạng thái chặn',
      );
    }

    const existing = await this.prisma.teammateReview.findUnique({
      where: {
        groupId_reviewerId_targetUserId: {
          groupId,
          reviewerId,
          targetUserId: dto.targetUserId,
        },
      },
    });
    if (existing) {
      throw new ConflictException(
        'Bạn đã đánh giá thành viên này trong group này rồi',
      );
    }

    const uniqueTags = Array.from(new Set(dto.tags));

    const review = await this.prisma.teammateReview.create({
      data: {
        groupId,
        reviewerId,
        targetUserId: dto.targetUserId,
        tags: uniqueTags,
      },
    });

    const totalReviews = await this.prisma.teammateReview.count({
      where: { targetUserId: dto.targetUserId },
    });
    await this.leaderboardRedis.addScore(
      dto.targetUserId,
      totalReviews,
      REPUTATION_LEADERBOARD_KEY,
    );

    return {
      review,
      totalReviews,
    };
  }

  async getMyGroupReviews(reviewerId: string, groupId: string) {
    const member = await this.prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: reviewerId } },
    });
    if (!member) {
      throw new ForbiddenException('Bạn không phải thành viên của group này');
    }

    const reviews = await this.prisma.teammateReview.findMany({
      where: { groupId, reviewerId },
      select: {
        id: true,
        targetUserId: true,
        tags: true,
        createdAt: true,
      },
    });

    return {
      groupId,
      reviewedUserIds: reviews.map((r) => r.targetUserId),
      reviews,
    };
  }

  async getUserReputation(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, avatarUrl: true },
    });
    if (!user) {
      throw new NotFoundException('Người dùng không tồn tại');
    }

    const reviews = await this.prisma.teammateReview.findMany({
      where: { targetUserId: userId },
      select: { tags: true },
    });

    const tagCounts: Record<ReputationTag, number> = {
      ACCURATE_RANK: 0,
      GOOD_COMMUNICATION: 0,
      PUNCTUAL: 0,
      FRIENDLY: 0,
      CARRY: 0,
    };

    let totalTags = 0;
    for (const r of reviews) {
      for (const tag of r.tags) {
        tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
        totalTags += 1;
      }
    }

    return {
      userId: user.id,
      totalReviews: reviews.length,
      totalTags,
      tagCounts,
    };
  }

  async getReputationLeaderboard(query: LeaderboardQueryDto) {
    const { period = 'all', gameId } = query;

    if (period === 'all' && !gameId) {
      const entries = await this.leaderboardRedis.getTop(
        50,
        REPUTATION_LEADERBOARD_KEY,
      );
      if (entries.length > 0) {
        const userIds = entries.map((e) => e.userId);
        const users = await this.prisma.user.findMany({
          where: { id: { in: userIds }, status: 'ACTIVE' },
          select: { id: true, username: true, avatarUrl: true },
        });
        const userMap = new Map(users.map((u) => [u.id, u]));
        const data = entries
          .filter((e) => userMap.has(e.userId))
          .map((e, i) => ({
            rank: i + 1,
            userId: e.userId,
            username: userMap.get(e.userId)!.username,
            avatarUrl: userMap.get(e.userId)!.avatarUrl,
            reputationScore: e.score,
          }));
        if (data.length > 0) {
          return { period: 'all', gameId: null, data };
        }
      }

      const dbResult = await this.queryReputationLeaderboardFromDb('all');
      for (const row of dbResult.data) {
        await this.leaderboardRedis.addScore(
          row.userId,
          row.reputationScore,
          REPUTATION_LEADERBOARD_KEY,
        );
      }
      if (dbResult.data.length > 0) {
        await this.leaderboardRedis.setExpiry(
          REPUTATION_LEADERBOARD_KEY,
          LEADERBOARD_CACHE_TTL_SECONDS,
        );
      }
      return dbResult;
    }

    return this.queryReputationLeaderboardFromDb(period, gameId);
  }

  private async queryReputationLeaderboardFromDb(
    period: string,
    gameId?: string,
  ) {
    let dateFilter: Date | undefined;
    if (period === 'week') {
      dateFilter = new Date();
      dateFilter.setUTCDate(dateFilter.getUTCDate() - 7);
    } else if (period === 'month') {
      dateFilter = new Date();
      dateFilter.setUTCMonth(dateFilter.getUTCMonth() - 1);
    }

    const conditions: Prisma.Sql[] = [];
    if (dateFilter) {
      conditions.push(Prisma.sql`tr."createdAt" >= ${dateFilter}`);
    }
    if (gameId) {
      conditions.push(Prisma.sql`g."gameId" = ${gameId}`);
    }

    const whereClause =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.empty;

    const rawScores: { userId: string; reviewCount: bigint }[] = await this
      .prisma.$queryRaw`
        SELECT tr."targetUserId" AS "userId", COUNT(*) AS "reviewCount"
        FROM "TeammateReview" tr
        INNER JOIN "Group" g ON g.id = tr."groupId"
        ${whereClause}
        GROUP BY tr."targetUserId"
        ORDER BY "reviewCount" DESC
        LIMIT 50
      `;

    const userIds = rawScores.map((r) => r.userId);
    const scoreMap = new Map(
      rawScores.map((r) => [r.userId, Number(r.reviewCount)]),
    );

    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds }, status: 'ACTIVE' },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
      },
    });

    const ranked = users
      .map((u) => ({
        rank: 0,
        userId: u.id,
        username: u.username,
        avatarUrl: u.avatarUrl,
        reputationScore: scoreMap.get(u.id) ?? 0,
      }))
      .sort((a, b) => b.reputationScore - a.reputationScore)
      .map((u, idx) => ({ ...u, rank: idx + 1 }));

    return {
      period,
      gameId: gameId ?? null,
      data: ranked,
    };
  }
}
