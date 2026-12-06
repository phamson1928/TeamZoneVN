import 'dotenv/config';
import { PrismaClient, ReputationTag } from '@prisma/client';
import Redis from 'ioredis';

/**
 * Dữ liệu Rank/Role mẫu cho từng game. Không xóa dữ liệu hiện có:
 * - Game.availableRanks / availableRoles (gợi ý nhanh, người dùng vẫn nhập tự do)
 * - Zone.targetRank / neededRoles (theo tiêu đề zone mẫu hoặc suy ra theo game)
 * - UserGameProfile.rank / roles (chỉ điền khi đang trống)
 *
 * Chạy độc lập:  npx ts-node prisma/seed-rank-role.ts
 */
export const GAME_PRESETS: Record<
  string,
  { ranks: string[]; roles: string[] }
> = {
  Valorant: {
    ranks: ['Iron', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Ascendant', 'Immortal', 'Radiant'],
    roles: ['Duelist', 'Initiator', 'Controller', 'Sentinel', 'Flex'],
  },
  'League of Legends': {
    ranks: ['Sắt', 'Đồng', 'Bạc', 'Vàng', 'Bạch Kim', 'Kim Cương', 'Cao Thủ', 'Đại Cao Thủ', 'Thách Đấu'],
    roles: ['Top', 'Jungle', 'Mid', 'ADC', 'Support'],
  },
  'Arena of Valor': {
    ranks: ['Đồng', 'Bạc', 'Vàng', 'Bạch Kim', 'Kim Cương', 'Tinh Anh', 'Cao Thủ', 'Chiến Tướng', 'Thách Đấu'],
    roles: ['Đường Caesar', 'Rừng', 'Đường giữa', 'Xạ thủ', 'Hỗ trợ'],
  },
  'Genshin Impact': {
    ranks: ['AR 1-20', 'AR 21-35', 'AR 36-45', 'AR 46-55', 'AR 56-60'],
    roles: ['Main DPS', 'Sub DPS', 'Healer', 'Support'],
  },
  'Wild Rift': {
    ranks: ['Sắt', 'Đồng', 'Bạc', 'Vàng', 'Bạch Kim', 'Kim Cương', 'Cao Thủ', 'Thách Đấu'],
    roles: ['Top', 'Rừng', 'Mid', 'ADC', 'Support'],
  },
  'PUBG Mobile': {
    ranks: ['Đồng', 'Bạc', 'Vàng', 'Bạch Kim', 'Kim Cương', 'Vương Miện', 'Ace', 'Chí Tôn'],
    roles: ['IGL', 'Fragger', 'Support', 'Scout'],
  },
  CS2: {
    ranks: ['Silver', 'Gold Nova', 'Master Guardian', 'Legendary Eagle', 'Supreme', 'Global Elite', 'Premier 10k+', 'Premier 15k+'],
    roles: ['Entry', 'AWPer', 'Rifler', 'Support', 'IGL', 'Lurker'],
  },
  'FC ONLINE 4': {
    ranks: ['Hạng 10', 'Hạng 5', 'Hạng 3', 'Hạng 1', 'Siêu Sao', 'Huyền Thoại'],
    roles: ['Tấn công', 'Tiền vệ', 'Phòng ngự', 'Thủ môn'],
  },
  'Teamfight Tactics': {
    ranks: ['Sắt', 'Đồng', 'Bạc', 'Vàng', 'Bạch Kim', 'Kim Cương', 'Cao Thủ', 'Thách Đấu'],
    roles: ['Reroll', 'Fast 8', 'Flex', 'Double Up'],
  },
  'Free Fire': {
    ranks: ['Đồng', 'Bạc', 'Vàng', 'Bạch Kim', 'Kim Cương', 'Tinh Anh', 'Cao Thủ', 'Tử Chiến'],
    roles: ['Rusher', 'Sniper', 'Support', 'Chỉ huy'],
  },
};

/** Rank/Role cụ thể cho các zone mẫu trong seed.ts (khớp theo tiêu đề). */
const ZONE_OVERRIDES: Record<string, { rank: string | null; roles: string[] }> = {
  'Leo rank Ascendant tối nay': { rank: 'Ascendant', roles: ['Controller', 'Sentinel'] },
  'Co-op farm boss cuối tuần': { rank: null, roles: ['Healer', 'Support'] },
  'Tìm sp + rừng leo Tinh Anh': { rank: 'Tinh Anh', roles: ['Hỗ trợ', 'Rừng'] },
  'Double Up TFT leo Thách Đấu': { rank: 'Thách Đấu', roles: ['Double Up'] },
  'Premier 15k+ cần đồng đội': { rank: 'Premier 15k+', roles: ['Entry', 'Support'] },
  'Duo bot lane leo rank': { rank: 'Kim Cương', roles: ['ADC'] },
  'Cần rừng leo Cao Thủ': { rank: 'Cao Thủ', roles: ['Rừng'] },
  'Squad bắn Erangel nghiêm túc': { rank: 'Chí Tôn', roles: ['Fragger', 'Support'] },
  'Top/Jungle duo leo Kim Cương': { rank: 'Kim Cương', roles: ['Jungle'] },
  '5 stack leo Kim Cương -> Ascendant': { rank: 'Kim Cương', roles: ['Initiator', 'Controller'] },
  'Faceit Lv6+ cần Rifler & Support': { rank: 'Global Elite', roles: ['Rifler', 'Support'] },
  'Tuyển team Clash cuối tuần': { rank: 'Vàng', roles: ['Top', 'ADC', 'Support'] },
};

export async function applyRankRoleData(prisma: PrismaClient) {
  const games = await prisma.game.findMany({
    select: { id: true, name: true },
  });

  for (const game of games) {
    const preset = GAME_PRESETS[game.name];
    if (!preset) continue;
    await prisma.game.update({
      where: { id: game.id },
      data: { availableRanks: preset.ranks, availableRoles: preset.roles },
    });
  }
  const gameById = new Map(games.map((g) => [g.id, g.name]));

  // Zones: ghi đè theo tiêu đề mẫu; còn lại suy ra theo game (chỉ khi đang trống)
  const zones = await prisma.zone.findMany({
    select: { id: true, title: true, gameId: true, targetRank: true, neededRoles: true },
  });
  let zoneCount = 0;
  for (const [i, zone] of zones.entries()) {
    const override = ZONE_OVERRIDES[zone.title];
    const preset = GAME_PRESETS[gameById.get(zone.gameId) ?? ''];
    const data: { targetRank?: string | null; neededRoles?: string[] } = {};
    if (override) {
      data.targetRank = override.rank;
      data.neededRoles = override.roles;
    } else if (preset) {
      if (!zone.targetRank) {
        const mid = Math.max(2, Math.min(preset.ranks.length - 1, 3 + (i % 4)));
        data.targetRank = preset.ranks[mid];
      }
      if (zone.neededRoles.length === 0) {
        data.neededRoles = [
          preset.roles[i % preset.roles.length],
          preset.roles[(i + 2) % preset.roles.length],
        ].filter((v, idx, arr) => arr.indexOf(v) === idx);
      }
    }
    if (Object.keys(data).length) {
      await prisma.zone.update({ where: { id: zone.id }, data });
      zoneCount++;
    }
  }

  // Hồ sơ game của người dùng: chỉ điền khi trống
  const profiles = await prisma.userGameProfile.findMany({
    select: { id: true, gameId: true, rank: true, roles: true },
  });
  let profileCount = 0;
  for (const [i, p] of profiles.entries()) {
    const preset = GAME_PRESETS[gameById.get(p.gameId) ?? ''];
    if (!preset) continue;
    const data: { rank?: string; roles?: string[] } = {};
    if (!p.rank) data.rank = preset.ranks[2 + (i % (preset.ranks.length - 2))];
    if (p.roles.length === 0) data.roles = [preset.roles[i % preset.roles.length]];
    if (Object.keys(data).length) {
      await prisma.userGameProfile.update({ where: { id: p.id }, data });
      profileCount++;
    }
  }

  console.log(
    `Rank/Role: ${games.length} games, ${zoneCount} zones, ${profileCount} profiles updated.`,
  );
}

const TARGET_REVIEW_QUOTA: Record<string, number> = {
  MinhMidLane: 8,
  HuongSupport: 7,
  TestUser_Seed: 6,
  BaoValorant: 6,
  TuanFpsGod: 5,
  NhatClash: 5,
  DucCS2: 4,
  VyValorant: 4,
  KhanhLoLTop: 4,
  LinhGenshin: 3,
  KhoaCS2AWP: 3,
  QuynhCoop: 3,
  TuApexVal: 3,
  KhangJungle: 3,
  ThaoAOV: 2,
  DatAOVCarry: 2,
  NhiWildRift: 2,
  SonPUBGPro: 2,
  GiangCoach: 2,
  MaiChillPlay: 2,
};

const TAG_SETS: ReputationTag[][] = [
  [ReputationTag.ACCURATE_RANK, ReputationTag.GOOD_COMMUNICATION, ReputationTag.FRIENDLY],
  [ReputationTag.GOOD_COMMUNICATION, ReputationTag.PUNCTUAL],
  [ReputationTag.ACCURATE_RANK, ReputationTag.CARRY, ReputationTag.FRIENDLY],
  [ReputationTag.PUNCTUAL, ReputationTag.FRIENDLY],
  [ReputationTag.ACCURATE_RANK, ReputationTag.GOOD_COMMUNICATION, ReputationTag.CARRY],
];

async function syncLeaderboardRedis(prisma: PrismaClient) {
  const host = process.env.REDIS_HOST || 'localhost';
  const port = Number(process.env.REDIS_PORT || 6379);
  const password = process.env.REDIS_PASSWORD || undefined;

  const redis = new Redis({
    host,
    port,
    password,
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    connectTimeout: 2000,
    retryStrategy: () => null,
  });

  try {
    await redis.connect();
    const [repCounts, likeCounts] = await Promise.all([
      prisma.teammateReview.groupBy({
        by: ['targetUserId'],
        _count: { _all: true },
      }),
      prisma.userLike.groupBy({
        by: ['userId'],
        _count: { _all: true },
      }),
    ]);

    const pipeline = redis.pipeline();
    pipeline.del('lb:rep:all', 'lb:all');
    for (const row of repCounts) {
      pipeline.zadd('lb:rep:all', row._count._all, row.targetUserId);
    }
    for (const row of likeCounts) {
      pipeline.zadd('lb:all', row._count._all, row.userId);
    }
    await pipeline.exec();
    console.log(
      `Redis leaderboard synced (${repCounts.length} reputation, ${likeCounts.length} likes).`,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.log(`Skipped Redis leaderboard sync (${msg}).`);
  } finally {
    redis.disconnect();
  }
}

export async function applyLeaderboardReviews(prisma: PrismaClient) {
  const groups = await prisma.group.findMany({
    select: {
      id: true,
      createdAt: true,
      members: {
        select: {
          userId: true,
          user: { select: { username: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const existingCounts = await prisma.teammateReview.groupBy({
    by: ['targetUserId'],
    _count: { _all: true },
  });
  const countByUser = new Map<string, number>(
    existingCounts.map((r) => [r.targetUserId, r._count._all]),
  );

  const nowMs = Date.now();
  const rows: Array<{
    groupId: string;
    reviewerId: string;
    targetUserId: string;
    tags: ReputationTag[];
    createdAt: Date;
  }> = [];

  for (const [gIdx, group] of groups.entries()) {
    const members = group.members;
    for (const [tIdx, target] of members.entries()) {
      const targetQuota = TARGET_REVIEW_QUOTA[target.user.username] ?? 1;
      for (const [rIdx, reviewer] of members.entries()) {
        if (reviewer.userId === target.userId) continue;
        const currentCount = countByUser.get(target.userId) ?? 0;
        if (currentCount >= targetQuota) break;

        const offsetMs = (15 + ((gIdx * 7 + tIdx * 3 + rIdx) % 90)) * 60_000;
        const createdAt = new Date(
          Math.min(nowMs - 60_000, group.createdAt.getTime() + offsetMs),
        );

        rows.push({
          groupId: group.id,
          reviewerId: reviewer.userId,
          targetUserId: target.userId,
          tags: TAG_SETS[(gIdx + tIdx + rIdx) % TAG_SETS.length],
          createdAt,
        });
        countByUser.set(target.userId, currentCount + 1);
      }
    }
  }

  let inserted = 0;
  if (rows.length > 0) {
    const res = await prisma.teammateReview.createMany({
      data: rows,
      skipDuplicates: true,
    });
    inserted = res.count;
  }

  await syncLeaderboardRedis(prisma);
  console.log(`Leaderboard: added ${inserted} teammate reviews.`);
}

if (require.main === module) {
  const prisma = new PrismaClient();
  (async () => {
    await applyRankRoleData(prisma);
    await applyLeaderboardReviews(prisma);
  })()
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
