import {
  AppealStatus,
  ContactMethodType,
  FriendStatus,
  GroupMemberRole,
  ModerationAction,
  NotificationType,
  Platform,
  PrismaClient,
  ReportSeverity,
  ReportStatus,
  ReportTargetType,
  UserRole,
  UserStatus,
  ZoneInviteStatus,
  ZoneStatus,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { applyLeaderboardReviews, applyRankRoleData } from './seed-rank-role';

const prisma = new PrismaClient();

const DEMO_PASSWORD = 'User123456';
const now = new Date();

/**
 * Create a UTC timestamp `daysAgo` days before `now` at the given UTC hour/minute.
 * Clamps `daysAgo === 0` timestamps so they never land in the future relative to `now`.
 */
const atUtc = (daysAgo: number, utcHour = 13, minute = 0): Date => {
  const date = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - daysAgo,
      utcHour,
      minute,
      0,
      0,
    ),
  );
  if (daysAgo <= 0 && date.getTime() > now.getTime()) {
    return new Date(now.getTime() - (15 + minute) * 60 * 1000);
  }
  return date;
};

const futureDays = (daysAhead: number, utcHour = 16): Date =>
  new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + daysAhead,
      utcHour,
      0,
      0,
      0,
    ),
  );

const avatar = (seed: string) =>
  `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(seed)}&backgroundType=gradientLinear`;

type DemoUser = {
  email: string;
  username: string;
  bio: string;
  playStyle: string;
  createdDaysAgo: number;
  lastActiveDaysAgo: number;
  role?: UserRole;
  status?: UserStatus;
  warnCount?: number;
  tempBannedUntil?: Date;
  contactInfo?: string;
};

type DemoZone = {
  key: string;
  owner: string;
  game: string;
  title: string;
  description: string;
  requiredPlayers: number;
  createdDaysAgo: number;
  createdHour?: number;
  status?: ZoneStatus;
  autoApprove?: boolean;
  tags: string[];
  contacts: Array<{ type: ContactMethodType; value: string }>;
};

async function main() {
  console.log('Starting TeamZoneVN rich demo seed...');

  // Preserve real Google OAuth users (e.g. owner / testers signed in via Google)
  const preservedGoogleUsers = await prisma.user.findMany({
    where: { authProvider: 'GOOGLE' },
    select: { id: true, email: true, username: true },
  });
  const preservedIds = preservedGoogleUsers.map((u) => u.id);

  // Clean demo tables in dependency order
  await prisma.teammateReview.deleteMany();
  await prisma.message.deleteMany();
  await prisma.groupMember.deleteMany();
  await prisma.group.deleteMany();
  await prisma.zoneJoinRequest.deleteMany();
  await prisma.zoneContactMethod.deleteMany();
  await prisma.zoneTagRelation.deleteMany();
  await prisma.zoneInvite.deleteMany();
  await prisma.zone.deleteMany();
  await prisma.zoneTag.deleteMany();
  await prisma.quickMatchQueue.deleteMany();
  await prisma.userGameProfile.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.appeal.deleteMany();
  await prisma.moderationLog.deleteMany();
  await prisma.report.deleteMany();
  await prisma.friendship.deleteMany();
  await prisma.userLike.deleteMany();
  await prisma.userBlock.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.userProfile.deleteMany({
    where: preservedIds.length ? { userId: { notIn: preservedIds } } : {},
  });
  await prisma.user.deleteMany({
    where: preservedIds.length ? { id: { notIn: preservedIds } } : {},
  });
  await prisma.game.deleteMany();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const users: Record<string, { id: string; username: string }> = {};

  const userData: DemoUser[] = [
    // Demo & Admin accounts (shown on LandingPage & Dashboard Login)
    { email: 'test-demo@teamzonevn.com', username: 'TestUser_Seed', bio: 'Tài khoản demo để trải nghiệm toàn bộ luồng TeamZoneVN.', playStyle: 'Linh hoạt', createdDaysAgo: 1, lastActiveDaysAgo: 0, contactInfo: 'Discord: teamzone_demo' },
    { email: 'admin@teamzonevn.com', username: 'Admin_Master', bio: 'Quản trị viên TeamZoneVN, phụ trách chất lượng cộng đồng.', playStyle: 'Quản trị', createdDaysAgo: 29, lastActiveDaysAgo: 0, role: 'ADMIN', contactInfo: 'admin@teamzonevn.com' },
    { email: 'mod.huyhoang@teamzonevn.com', username: 'Mod_HuyHoang', bio: 'Điều phối viên cộng đồng, hỗ trợ xử lý báo cáo vi phạm.', playStyle: 'Quản trị', createdDaysAgo: 25, lastActiveDaysAgo: 0, role: 'ADMIN', contactInfo: 'Discord: huyhoang_mod' },

    // Users across the last 7 days (daysAgo: 0..6) for strong weekly growth chart
    { email: 'vy.nguyen@example.com', username: 'VyValorant', bio: 'Controller main, thích đánh kiểm soát map và call nhẹ nhàng.', playStyle: 'Strategic', createdDaysAgo: 0, lastActiveDaysAgo: 0, contactInfo: 'Discord: vyval#102' },
    { email: 'hieu.pham@example.com', username: 'HieuTFTMaster', bio: 'Cờ nhân phẩm mỗi tối, thích thử nghiệm đội hình mới.', playStyle: 'Strategic', createdDaysAgo: 0, lastActiveDaysAgo: 0, contactInfo: 'Discord: hieutft' },
    { email: 'dat.bui@example.com', username: 'DatAOVCarry', bio: 'Main xạ thủ Liên Quân, tìm sp đánh chắc kèo rank Tinh Anh.', playStyle: 'Competitive', createdDaysAgo: 0, lastActiveDaysAgo: 0, contactInfo: 'In-game: DatCarryVN' },
    { email: 'trinh.le@example.com', username: 'TrinhGenshin', bio: 'Chuyên đi La Hoàn và giúp newbie farm nguyên liệu.', playStyle: 'Supportive', createdDaysAgo: 1, lastActiveDaysAgo: 0, contactInfo: 'UID: 834561290' },
    { email: 'khoa.vo@example.com', username: 'KhoaCS2AWP', bio: 'AWPer thích chơi Mirage/Inferno, ưu tiên giao tiếp rõ ràng.', playStyle: 'Competitive', createdDaysAgo: 1, lastActiveDaysAgo: 0, contactInfo: 'Discord: khoaaWP' },
    { email: 'nhi.tran@example.com', username: 'NhiWildRift', bio: 'Support/Mid Tốc Chiến, online đều từ 20h đến 23h.', playStyle: 'Supportive', createdDaysAgo: 2, lastActiveDaysAgo: 0, contactInfo: 'In-game: NhiWR#VN' },
    { email: 'son.dang@example.com', username: 'SonPUBGPro', bio: 'IGL squad PUBG Mobile, thích nhảy hotdrop và phối hợp tốt.', playStyle: 'Aggressive', createdDaysAgo: 2, lastActiveDaysAgo: 1, contactInfo: 'Discord: sonpubg' },
    { email: 'khanh.ho@example.com', username: 'KhanhLoLTop', bio: 'Main Top đấu sĩ, tìm team Clash và Flex buổi tối.', playStyle: 'Competitive', createdDaysAgo: 3, lastActiveDaysAgo: 0, contactInfo: 'Discord: khanhlol' },
    { email: 'ha.vu@example.com', username: 'HaFreeFire', bio: 'Chơi sinh tồn vui vẻ cùng hội bạn mỗi tối cuối tuần.', playStyle: 'Casual', createdDaysAgo: 3, lastActiveDaysAgo: 1, contactInfo: 'In-game: HaFF_88' },
    { email: 'lam.ngo@example.com', username: 'LamFCOnline', bio: 'Fan đội hình Real Madrid, đá 2v2 và giải nội bộ cuối tuần.', playStyle: 'Competitive', createdDaysAgo: 3, lastActiveDaysAgo: 0, contactInfo: 'Discord: lamfo4' },
    { email: 'bao.dang@example.com', username: 'BaoValorant', bio: 'Sentinel player, thích xếp hạng nhưng tôn trọng đồng đội.', playStyle: 'Competitive', createdDaysAgo: 4, lastActiveDaysAgo: 0, contactInfo: 'Discord: baoval' },
    { email: 'quynh.dao@example.com', username: 'QuynhCoop', bio: 'Co-op Genshin và Wild Rift, chơi nhẹ nhàng.', playStyle: 'Casual', createdDaysAgo: 4, lastActiveDaysAgo: 0, contactInfo: 'Discord: quynhcoop' },
    { email: 'long.vu@example.com', username: 'LongNightOwl', bio: 'Thường online khuya, thích các trận rank sau 23h.', playStyle: 'Night owl', createdDaysAgo: 5, lastActiveDaysAgo: 0, contactInfo: 'Discord: longnight' },
    { email: 'nhat.pham@example.com', username: 'NhatClash', bio: 'Đánh được nhiều lane, đang tìm team Clash ổn định.', playStyle: 'Flexible', createdDaysAgo: 5, lastActiveDaysAgo: 1, contactInfo: 'Discord: nhatclash' },
    { email: 'yen.ngo@example.com', username: 'YenWildRift', bio: 'ADC main, online đều sau 20:30.', playStyle: 'Competitive', createdDaysAgo: 6, lastActiveDaysAgo: 0, contactInfo: 'Discord: yenwr' },
    { email: 'duc.le@example.com', username: 'DucCS2', bio: 'Ưa thích Premier và luyện smoke theo đội hình.', playStyle: 'Hardcore', createdDaysAgo: 6, lastActiveDaysAgo: 0, contactInfo: 'Discord: duccs2' },
    { email: 'tu.phan@example.com', username: 'TuApexVal', bio: 'Duelist/Entry fragger, tìm team leo Kim Cương.', playStyle: 'Aggressive', createdDaysAgo: 6, lastActiveDaysAgo: 1, contactInfo: 'Discord: tuentry' },

    // Older users (daysAgo: 7..29) for rich 30-day User Growth chart
    { email: 'an.tran@example.com', username: 'AnFreeFire', bio: 'Squad sinh tồn, call vui vẻ, ưu tiên người mới.', playStyle: 'Casual', createdDaysAgo: 8, lastActiveDaysAgo: 0, contactInfo: 'Discord: anfreefire' },
    { email: 'phuc.nguyen@example.com', username: 'PhucFCOnline', bio: 'FC Online mỗi tối, thích đá giao hữu và giải phong trào.', playStyle: 'Competitive', createdDaysAgo: 10, lastActiveDaysAgo: 1, contactInfo: 'Discord: phucfo4' },
    { email: 'thao.bui@example.com', username: 'ThaoAOV', bio: 'Main rừng Liên Quân, tìm squad leo rank cuối tuần.', playStyle: 'Aggressive', createdDaysAgo: 11, lastActiveDaysAgo: 1, contactInfo: 'Discord: thaoaov' },
    { email: 'nam.vo@example.com', username: 'NamTFT', bio: 'Đam mê cờ nhân phẩm, thích bàn chiến thuật sau mỗi trận.', playStyle: 'Strategic', createdDaysAgo: 13, lastActiveDaysAgo: 0, contactInfo: 'Discord: namtft' },
    { email: 'mai.pham@example.com', username: 'MaiChillPlay', bio: 'Chơi game để thư giãn, ưu tiên team không toxic.', playStyle: 'Casual', createdDaysAgo: 14, lastActiveDaysAgo: 0, contactInfo: 'Discord: maichill' },
    { email: 'khang.do@example.com', username: 'KhangJungle', bio: 'Jungle main, chơi tối các ngày trong tuần.', playStyle: 'Competitive', createdDaysAgo: 16, lastActiveDaysAgo: 2, contactInfo: 'Discord: khangjungle' },
    { email: 'huong.le@example.com', username: 'HuongSupport', bio: 'Main support, vui vẻ và luôn sẵn sàng kết nối đồng đội.', playStyle: 'Supportive', createdDaysAgo: 18, lastActiveDaysAgo: 0, contactInfo: 'Discord: huongsp' },
    { email: 'tuan.tran@example.com', username: 'TuanFpsGod', bio: 'FPS player, ưu tiên teamwork và call ngắn gọn.', playStyle: 'Competitive', createdDaysAgo: 20, lastActiveDaysAgo: 1, warnCount: 1, contactInfo: 'Discord: tuanfps' },
    { email: 'linh.nguyen@example.com', username: 'LinhGenshin', bio: 'Thích khám phá Teyvat, farm boss và giúp người chơi mới.', playStyle: 'Casual', createdDaysAgo: 22, lastActiveDaysAgo: 0, contactInfo: 'UID: 812345678' },
    { email: 'minh.hoang@example.com', username: 'MinhMidLane', bio: 'Main Mid, thích leo rank nghiêm túc và giao tiếp rõ ràng.', playStyle: 'Competitive', createdDaysAgo: 24, lastActiveDaysAgo: 0, contactInfo: 'Discord: minhmid' },
    { email: 'giang.le@example.com', username: 'GiangCoach', bio: 'Hay phân tích replay LoL và Valorant cho team phong trào.', playStyle: 'Strategic', createdDaysAgo: 27, lastActiveDaysAgo: 2, contactInfo: 'Discord: giangcoach' },
    { email: 'phong.tran@example.com', username: 'PhongPUBG', bio: 'Chơi PUBG Mobile giải trí sau giờ làm việc.', playStyle: 'Casual', createdDaysAgo: 28, lastActiveDaysAgo: 3, contactInfo: 'In-game: PhongVN' },

    // Moderation demo users (Temp-banned & Banned)
    { email: 'duy.nguyen@example.com', username: 'DuySoloTop', bio: 'Đang tạm nghỉ để nhìn lại cách giao tiếp trong game.', playStyle: 'Hardcore', createdDaysAgo: 19, lastActiveDaysAgo: 4, warnCount: 3, tempBannedUntil: futureDays(5), contactInfo: 'Discord: duytop' },
    { email: 'quang.le@example.com', username: 'QuangAFK', bio: 'Tài khoản bị cảnh cáo nhiều lần do thoát trận giữa chừng.', playStyle: 'Aggressive', createdDaysAgo: 15, lastActiveDaysAgo: 3, warnCount: 2, tempBannedUntil: futureDays(3), contactInfo: 'Discord: quangafk' },
    { email: 'toxic.player@example.com', username: 'ToxicYasuo', bio: 'Tài khoản mẫu ở trạng thái bị cấm để demo moderation.', playStyle: 'Aggressive', createdDaysAgo: 23, lastActiveDaysAgo: 10, status: 'BANNED', warnCount: 5 },
    { email: 'spambot.99@example.com', username: 'SpamBot_99', bio: 'Tài khoản vi phạm quy định spam quảng cáo.', playStyle: 'Aggressive', createdDaysAgo: 17, lastActiveDaysAgo: 6, status: 'BANNED', warnCount: 4 },
    { email: 'afk.kicker@example.com', username: 'AFK_Kicker', bio: 'Tài khoản bị khóa vĩnh viễn do phá hoại nhóm.', playStyle: 'Hardcore', createdDaysAgo: 21, lastActiveDaysAgo: 7, status: 'BANNED', warnCount: 5 },
  ];

  for (const user of userData) {
    const createdAt = atUtc(user.createdDaysAgo, 7 + (user.createdDaysAgo % 10), 15);
    const record = await prisma.user.create({
      data: {
        email: user.email,
        username: user.username,
        passwordHash,
        avatarUrl: avatar(user.username),
        role: user.role ?? 'USER',
        status: user.status ?? 'ACTIVE',
        warnCount: user.warnCount ?? 0,
        tempBannedUntil: user.tempBannedUntil ?? null,
        createdAt,
        profile: {
          create: {
            bio: user.bio,
            playStyle: user.playStyle,
            contactInfo: user.contactInfo ?? null,
            timezone: 'Asia/Ho_Chi_Minh',
            lastActiveAt: atUtc(user.lastActiveDaysAgo, 12 + (user.createdDaysAgo % 5), 10),
          },
        },
      },
    });
    users[user.username] = record;
  }

  console.log(
    `Created ${Object.keys(users).length} demo users (preserved ${preservedGoogleUsers.length} Google accounts).`,
  );

  // Keep this game catalogue, image slugs and number of games unchanged.
  const gameData = [
    { name: 'Valorant', slug: 'valorant', platforms: [Platform.PC] },
    { name: 'League of Legends', slug: 'lienminh', platforms: [Platform.PC] },
    { name: 'Genshin Impact', slug: 'genshin', platforms: [Platform.PC, Platform.MOBILE] },
    { name: 'Wild Rift', slug: 'tocchien', platforms: [Platform.MOBILE] },
    { name: 'PUBG Mobile', slug: 'pubg-mobile', platforms: [Platform.MOBILE] },
    { name: 'CS2', slug: 'cs2', platforms: [Platform.PC] },
    { name: 'FC ONLINE 4', slug: 'fconline', platforms: [Platform.PC, Platform.CONSOLE] },
    { name: 'Teamfight Tactics', slug: 'dautruongchanli', platforms: [Platform.PC, Platform.MOBILE] },
    { name: 'Free Fire', slug: 'freefire', platforms: [Platform.MOBILE] },
    { name: 'Arena of Valor', slug: 'lienquan', platforms: [Platform.MOBILE] },
  ];

  const games: Record<string, { id: string }> = {};
  for (const game of gameData) {
    games[game.name] = await prisma.game.create({
      data: {
        name: game.name,
        isActive: true,
        platforms: game.platforms,
        iconUrl: `icons/${game.slug}.png`,
        bannerUrl: `banners/${game.slug}-banner.jpg`,
        createdAt: atUtc(30, 3),
      },
    });
  }

  // Rich UserGameProfile mappings across all 10 games for Top Games chart
  const profiles: Array<[string, string]> = [
    // Valorant (13)
    ['TestUser_Seed', 'Valorant'], ['MinhMidLane', 'Valorant'], ['TuanFpsGod', 'Valorant'],
    ['DucCS2', 'Valorant'], ['BaoValorant', 'Valorant'], ['VyValorant', 'Valorant'],
    ['TuApexVal', 'Valorant'], ['KhoaCS2AWP', 'Valorant'], ['GiangCoach', 'Valorant'],
    ['KhangJungle', 'Valorant'], ['LongNightOwl', 'Valorant'], ['QuynhCoop', 'Valorant'],
    ['NhatClash', 'Valorant'],
    // League of Legends (11)
    ['TestUser_Seed', 'League of Legends'], ['MinhMidLane', 'League of Legends'], ['KhangJungle', 'League of Legends'],
    ['NhatClash', 'League of Legends'], ['KhanhLoLTop', 'League of Legends'], ['GiangCoach', 'League of Legends'],
    ['HuongSupport', 'League of Legends'], ['NamTFT', 'League of Legends'], ['BaoValorant', 'League of Legends'],
    ['DuySoloTop', 'League of Legends'], ['VyValorant', 'League of Legends'],
    // Arena of Valor (9)
    ['HuongSupport', 'Arena of Valor'], ['ThaoAOV', 'Arena of Valor'], ['DatAOVCarry', 'Arena of Valor'],
    ['NhiWildRift', 'Arena of Valor'], ['YenWildRift', 'Arena of Valor'], ['AnFreeFire', 'Arena of Valor'],
    ['HaFreeFire', 'Arena of Valor'], ['TestUser_Seed', 'Arena of Valor'], ['MaiChillPlay', 'Arena of Valor'],
    // Genshin Impact (8)
    ['TestUser_Seed', 'Genshin Impact'], ['LinhGenshin', 'Genshin Impact'], ['MaiChillPlay', 'Genshin Impact'],
    ['QuynhCoop', 'Genshin Impact'], ['TrinhGenshin', 'Genshin Impact'], ['NhiWildRift', 'Genshin Impact'],
    ['VyValorant', 'Genshin Impact'], ['HuongSupport', 'Genshin Impact'],
    // Wild Rift (8)
    ['HuongSupport', 'Wild Rift'], ['YenWildRift', 'Wild Rift'], ['QuynhCoop', 'Wild Rift'],
    ['NhiWildRift', 'Wild Rift'], ['DatAOVCarry', 'Wild Rift'], ['ThaoAOV', 'Wild Rift'],
    ['TestUser_Seed', 'Wild Rift'], ['KhanhLoLTop', 'Wild Rift'],
    // CS2 (7)
    ['TuanFpsGod', 'CS2'], ['DucCS2', 'CS2'], ['KhoaCS2AWP', 'CS2'],
    ['TuApexVal', 'CS2'], ['MinhMidLane', 'CS2'], ['BaoValorant', 'CS2'], ['SonPUBGPro', 'CS2'],
    // PUBG Mobile (7)
    ['MaiChillPlay', 'PUBG Mobile'], ['LongNightOwl', 'PUBG Mobile'], ['SonPUBGPro', 'PUBG Mobile'],
    ['PhongPUBG', 'PUBG Mobile'], ['AnFreeFire', 'PUBG Mobile'], ['HaFreeFire', 'PUBG Mobile'],
    ['TuanFpsGod', 'PUBG Mobile'],
    // Teamfight Tactics (6)
    ['KhangJungle', 'Teamfight Tactics'], ['NamTFT', 'Teamfight Tactics'], ['HieuTFTMaster', 'Teamfight Tactics'],
    ['NhatClash', 'Teamfight Tactics'], ['GiangCoach', 'Teamfight Tactics'], ['LamFCOnline', 'Teamfight Tactics'],
    // Free Fire (5)
    ['AnFreeFire', 'Free Fire'], ['LongNightOwl', 'Free Fire'], ['HaFreeFire', 'Free Fire'],
    ['DatAOVCarry', 'Free Fire'], ['PhongPUBG', 'Free Fire'],
    // FC ONLINE 4 (5)
    ['PhucFCOnline', 'FC ONLINE 4'], ['LamFCOnline', 'FC ONLINE 4'], ['KhanhLoLTop', 'FC ONLINE 4'],
    ['DucCS2', 'FC ONLINE 4'], ['HieuTFTMaster', 'FC ONLINE 4'],
  ];

  await prisma.userGameProfile.createMany({
    data: profiles.map(([username, game]) => ({
      userId: users[username].id,
      gameId: games[game].id,
    })),
    skipDuplicates: true,
  });

  // 34 Zones spread across all 10 games and across days 0..6 (plus older days)
  const zoneData: DemoZone[] = [
    // Day 0 (Today) - 4 zones
    { key: 'valorant-rank', owner: 'MinhMidLane', game: 'Valorant', title: 'Leo rank Ascendant tối nay', description: 'Cần 2 bạn chơi ổn định, có mic và giao tiếp tích cực. Bắt đầu lúc 20:30.', requiredPlayers: 2, createdDaysAgo: 0, createdHour: 5, autoApprove: true, tags: ['Leo Rank', 'Có Mic', 'Tối Nay'], contacts: [{ type: 'DISCORD', value: 'minhmid' }] },
    { key: 'genshin-boss', owner: 'LinhGenshin', game: 'Genshin Impact', title: 'Co-op farm boss cuối tuần', description: 'Farm boss, nhặt tài nguyên và hỗ trợ người chơi mới. Không yêu cầu build mạnh.', requiredPlayers: 3, createdDaysAgo: 0, createdHour: 6, tags: ['Chill', 'Người Mới', 'Co-op'], contacts: [{ type: 'INGAME', value: '812345678' }] },
    { key: 'aov-tinh-anh', owner: 'DatAOVCarry', game: 'Arena of Valor', title: 'Tìm sp + rừng leo Tinh Anh', description: 'Đánh chắc tay, ưu tiên kiểm soát rồng và tà thần. Không toxic.', requiredPlayers: 2, createdDaysAgo: 0, createdHour: 7, autoApprove: true, tags: ['Leo Rank', 'Có Mic', 'Không Toxic'], contacts: [{ type: 'INGAME', value: 'DatCarryVN' }] },
    { key: 'tft-doubleup', owner: 'HieuTFTMaster', game: 'Teamfight Tactics', title: 'Double Up TFT leo Thách Đấu', description: 'Tìm bạn đánh Cặp Đôi Hoàn Hảo, biết xoay bài và giữ máu tốt.', requiredPlayers: 1, createdDaysAgo: 0, createdHour: 8, tags: ['Chiến Thuật', 'Leo Rank', 'Duo'], contacts: [{ type: 'DISCORD', value: 'hieutft' }] },

    // Day 1 - 4 zones
    { key: 'cs2-premier', owner: 'DucCS2', game: 'CS2', title: 'Premier 15k+ cần đồng đội', description: 'Tìm team hiểu map, có smoke cơ bản và ưu tiên phối hợp.', requiredPlayers: 3, createdDaysAgo: 1, createdHour: 12, tags: ['Leo Rank', 'Competitive', 'Có Mic'], contacts: [{ type: 'DISCORD', value: 'duccs2' }] },
    { key: 'wildrift-duo', owner: 'HuongSupport', game: 'Wild Rift', title: 'Duo bot lane leo rank', description: 'Main support tìm ADC đánh chắc tay, chơi đều các buổi tối.', requiredPlayers: 1, createdDaysAgo: 1, createdHour: 13, autoApprove: true, tags: ['Duo', 'Leo Rank', 'Buổi Tối'], contacts: [{ type: 'INGAME', value: 'HuongSupport#WR' }] },
    { key: 'valorant-swift', owner: 'VyValorant', game: 'Valorant', title: 'Swiftplay / Unrated làm quen', description: 'Tuyển 3 bạn bắn giải trí buổi tối, có mic nói chuyện vui vẻ.', requiredPlayers: 3, createdDaysAgo: 1, createdHour: 14, autoApprove: true, tags: ['Chill', 'Vui Vẻ', 'Có Mic'], contacts: [{ type: 'DISCORD', value: 'vyval#102' }] },
    { key: 'genshin-abyss', owner: 'TrinhGenshin', game: 'Genshin Impact', title: 'Hỗ trợ farm thánh di vật', description: 'Mở map Fontaine/Natlan, giúp các bạn AR45+ đánh bí cảnh nhanh.', requiredPlayers: 3, createdDaysAgo: 1, createdHour: 15, tags: ['Người Mới', 'Co-op', 'Chill'], contacts: [{ type: 'INGAME', value: '834561290' }] },

    // Day 2 - 4 zones
    { key: 'aov-jungle', owner: 'ThaoAOV', game: 'Arena of Valor', title: 'Cần rừng leo Cao Thủ', description: 'Squad thân thiện, cần rừng call mục tiêu tốt để leo rank cuối tuần.', requiredPlayers: 1, createdDaysAgo: 2, createdHour: 12, tags: ['Leo Rank', 'Có Mic', 'Cuối Tuần'], contacts: [{ type: 'DISCORD', value: 'thaoaov' }] },
    { key: 'lol-clash', owner: 'NhatClash', game: 'League of Legends', title: 'Tuyển team Clash cuối tuần', description: 'Cần Top, AD và Support cho đội Clash. Có lịch tập trước giải.', requiredPlayers: 3, createdDaysAgo: 2, createdHour: 13, status: 'FULL', tags: ['Tournament', 'Clash', 'Có Mic'], contacts: [{ type: 'DISCORD', value: 'nhatclash' }] },
    { key: 'pubg-hotdrop', owner: 'SonPUBGPro', game: 'PUBG Mobile', title: 'Squad bắn Erangel nghiêm túc', description: 'Cần 2 tay súng tốt đẩy rank Chí Tôn, call chiến thuật rõ ràng.', requiredPlayers: 2, createdDaysAgo: 2, createdHour: 14, tags: ['Squad', 'Competitive', 'Có Mic'], contacts: [{ type: 'DISCORD', value: 'sonpubg' }] },
    { key: 'wildrift-trio', owner: 'NhiWildRift', game: 'Wild Rift', title: 'Trio leo Cao Thủ buổi tối', description: 'Đã có Sp + Mid, cần thêm Rừng biết gank sớm.', requiredPlayers: 1, createdDaysAgo: 2, createdHour: 15, status: 'FULL', tags: ['Leo Rank', 'Buổi Tối', 'Không Toxic'], contacts: [{ type: 'INGAME', value: 'NhiWR#VN' }] },

    // Day 3 - 3 zones
    { key: 'ff-squad', owner: 'AnFreeFire', game: 'Free Fire', title: 'Squad sinh tồn 21h', description: 'Tìm đồng đội chơi vui, ưu tiên phối hợp và không bỏ trận.', requiredPlayers: 2, createdDaysAgo: 3, createdHour: 12, tags: ['Chill', 'Squad', 'Buổi Tối'], contacts: [{ type: 'INGAME', value: 'AnFreeFire' }] },
    { key: 'tft-coach', owner: 'NamTFT', game: 'Teamfight Tactics', title: 'Xem bài TFT và leo rank cùng nhau', description: 'Cùng phân tích meta, line up và chia sẻ cách xử lý từng round.', requiredPlayers: 4, createdDaysAgo: 3, createdHour: 14, tags: ['Chiến Thuật', 'Leo Rank', 'Học Hỏi'], contacts: [{ type: 'DISCORD', value: 'namtft' }] },
    { key: 'lol-ranked-duo', owner: 'KhanhLoLTop', game: 'League of Legends', title: 'Top/Jungle duo leo Kim Cương', description: 'Đánh 2-3 trận mỗi tối từ 20h, cần rừng hiểu macro.', requiredPlayers: 1, createdDaysAgo: 3, createdHour: 15, autoApprove: true, tags: ['Duo', 'Leo Rank', 'Buổi Tối'], contacts: [{ type: 'DISCORD', value: 'khanhlol' }] },

    // Day 4 - 4 zones
    { key: 'fo4-friendly', owner: 'PhucFCOnline', game: 'FC ONLINE 4', title: 'Đá giao hữu và luyện team color', description: 'Tìm bạn đá giao hữu, chia sẻ đội hình và tham gia giải nội bộ.', requiredPlayers: 2, createdDaysAgo: 4, createdHour: 13, tags: ['Giao Lưu', 'Chill', 'FC Online'], contacts: [{ type: 'DISCORD', value: 'phucfo4' }] },
    { key: 'pubg-mobile', owner: 'LongNightOwl', game: 'PUBG Mobile', title: 'Squad rank sau 23h', description: 'Dành cho cú đêm: call nhỏ, chơi chiến thuật và ưu tiên sống lâu.', requiredPlayers: 3, createdDaysAgo: 4, createdHour: 16, tags: ['Chơi Đêm', 'Squad', 'Có Mic'], contacts: [{ type: 'DISCORD', value: 'longnight' }] },
    { key: 'cs2-faceit', owner: 'KhoaCS2AWP', game: 'CS2', title: 'Faceit Lv6+ cần Rifler & Support', description: 'Chơi 3-4 trận tối, ưu tiên call tiếng Anh/Việt ngắn gọn.', requiredPlayers: 2, createdDaysAgo: 4, createdHour: 14, status: 'FULL', tags: ['Competitive', 'Có Mic', 'Leo Rank'], contacts: [{ type: 'DISCORD', value: 'khoaaWP' }] },
    { key: 'valorant-diamond', owner: 'TuApexVal', game: 'Valorant', title: '5 stack leo Kim Cương -> Ascendant', description: 'Thiếu Initiator và Controller, bắn tối thứ 4-6-CN.', requiredPlayers: 2, createdDaysAgo: 4, createdHour: 15, tags: ['Leo Rank', 'Competitive', 'Có Mic'], contacts: [{ type: 'DISCORD', value: 'tuentry' }] },

    // Day 5 - 3 zones
    { key: 'valorant-unrated', owner: 'BaoValorant', game: 'Valorant', title: 'Unrated làm quen bạn mới', description: 'Không áp lực thắng thua, phù hợp người mới muốn tập map và aim.', requiredPlayers: 4, createdDaysAgo: 5, createdHour: 12, status: 'FULL', tags: ['Người Mới', 'Vui Vẻ', 'Chill'], contacts: [{ type: 'DISCORD', value: 'baoval' }] },
    { key: 'fo4-2v2', owner: 'LamFCOnline', game: 'FC ONLINE 4', title: 'Đá 2v2 Volta & xếp hạng', description: 'Cần đồng đội phối hợp ban bật tốt, đá giải trí mỗi tối.', requiredPlayers: 1, createdDaysAgo: 5, createdHour: 13, autoApprove: true, tags: ['Giao Lưu', 'Duo', 'FC Online'], contacts: [{ type: 'DISCORD', value: 'lamfo4' }] },
    { key: 'ff-rank-rush', owner: 'HaFreeFire', game: 'Free Fire', title: 'Leo rank Tử Chiến cuối tuần', description: 'Team vui vẻ, cần 2 bạn bắn ổn định, không rời trận sớm.', requiredPlayers: 2, createdDaysAgo: 5, createdHour: 14, tags: ['Squad', 'Cuối Tuần', 'Vui Vẻ'], contacts: [{ type: 'INGAME', value: 'HaFF_88' }] },

    // Day 6 - 3 zones
    { key: 'genshin-events', owner: 'QuynhCoop', game: 'Genshin Impact', title: 'Làm event và khám phá map', description: 'Đi event mới, mở rương và hỗ trợ nhiệm vụ co-op.', requiredPlayers: 3, createdDaysAgo: 6, createdHour: 11, autoApprove: true, tags: ['Co-op', 'Khám Phá', 'Chill'], contacts: [{ type: 'INGAME', value: '823456789' }] },
    { key: 'lol-aram', owner: 'GiangCoach', game: 'League of Legends', title: 'ARAM & phân tích meta nhẹ nhàng', description: 'Chơi ARAM giải trí sau giờ làm và bàn luận chiến thuật.', requiredPlayers: 4, createdDaysAgo: 6, createdHour: 13, tags: ['Chill', 'Vui Vẻ', 'Học Hỏi'], contacts: [{ type: 'DISCORD', value: 'giangcoach' }] },
    { key: 'aov-5stack', owner: 'TestUser_Seed', game: 'Arena of Valor', title: 'Team 5 người đánh giải phong trào', description: 'Tuyển đủ 5 vị trí tập luyện 3 buổi/tuần, thân thiện và đúng giờ.', requiredPlayers: 4, createdDaysAgo: 6, createdHour: 14, tags: ['Tournament', 'Squad', 'Có Mic'], contacts: [{ type: 'DISCORD', value: 'teamzone_demo' }] },

    // Days 7..18 - 9 zones (30d depth)
    { key: 'lol-flex', owner: 'KhangJungle', game: 'League of Legends', title: 'Flex 5 người tối thứ Sáu', description: 'Tuyển các lane còn thiếu để đánh Flex, ưu tiên giao tiếp văn minh.', requiredPlayers: 3, createdDaysAgo: 7, createdHour: 13, tags: ['Flex', 'Có Mic', 'Buổi Tối'], contacts: [{ type: 'DISCORD', value: 'khangjungle' }] },
    { key: 'wildrift-casual', owner: 'YenWildRift', game: 'Wild Rift', title: 'Rank Vàng - Bạch Kim chơi vui', description: 'Tìm duo hoặc trio không toxic, hỗ trợ nhau lên hạng.', requiredPlayers: 2, createdDaysAgo: 8, createdHour: 13, tags: ['Duo', 'Vui Vẻ', 'Không Toxic'], contacts: [{ type: 'INGAME', value: 'YenWR#VN' }] },
    { key: 'valorant-custom', owner: 'TuanFpsGod', game: 'Valorant', title: 'Custom 5v5 giao lưu cuối tuần', description: 'Phòng custom cân kèo cho anh em luyện tập và làm quen.', requiredPlayers: 5, createdDaysAgo: 9, createdHour: 13, status: 'FULL', tags: ['Giao Lưu', 'Custom', 'Có Mic'], contacts: [{ type: 'DISCORD', value: 'tuanfps' }] },
    { key: 'pubg-newbie', owner: 'MaiChillPlay', game: 'PUBG Mobile', title: 'PUBG Mobile cho người mới', description: 'Hướng dẫn cơ bản, chơi TPP vui vẻ, không cần KD cao.', requiredPlayers: 3, createdDaysAgo: 10, createdHour: 12, tags: ['Người Mới', 'Chill', 'Co-op'], contacts: [{ type: 'DISCORD', value: 'maichill' }] },
    { key: 'cs2-training', owner: 'TuanFpsGod', game: 'CS2', title: 'Luyện aim và smoke CS2', description: 'Hẹn 2-3 bạn cùng luyện aim routine và smoke các map cơ bản.', requiredPlayers: 3, createdDaysAgo: 12, createdHour: 14, tags: ['Luyện Tập', 'Competitive', 'Có Mic'], contacts: [{ type: 'DISCORD', value: 'tuanfps' }] },
    { key: 'genshin-domains', owner: 'LinhGenshin', game: 'Genshin Impact', title: 'Chạy bí cảnh cuối tuần', description: 'Hỗ trợ các bạn mới farm set thánh di vật và nguyên liệu thiên phú.', requiredPlayers: 3, createdDaysAgo: 13, createdHour: 12, status: 'FULL', tags: ['Co-op', 'Người Mới', 'Chill'], contacts: [{ type: 'INGAME', value: '812345678' }] },
    { key: 'aov-full', owner: 'HuongSupport', game: 'Arena of Valor', title: 'Team Liên Quân đã đủ squad', description: 'Zone mẫu đã đủ thành viên để hiển thị trạng thái FULL trên app.', requiredPlayers: 2, createdDaysAgo: 14, createdHour: 13, status: 'FULL', tags: ['Leo Rank', 'Squad', 'Có Mic'], contacts: [{ type: 'INGAME', value: 'HuongSupport' }] },
    { key: 'lol-clash-old', owner: 'GiangCoach', game: 'League of Legends', title: 'Team Clash tháng trước', description: 'Đội hình tập luyện Clash kỳ trước đã hoàn thành giải.', requiredPlayers: 4, createdDaysAgo: 16, createdHour: 13, status: 'FULL', tags: ['Tournament', 'Clash'], contacts: [{ type: 'DISCORD', value: 'giangcoach' }] },
    { key: 'fo4-weekend', owner: 'PhucFCOnline', game: 'FC ONLINE 4', title: 'Giải mini FC Online Chủ nhật', description: 'Tổ chức giải nội bộ 8 người, đăng ký trước tối thứ Bảy.', requiredPlayers: 6, createdDaysAgo: 18, createdHour: 13, tags: ['Tournament', 'Giao Lưu', 'Cuối Tuần'], contacts: [{ type: 'DISCORD', value: 'phucfo4' }] },
  ];

  const zones: Record<string, { id: string }> = {};
  for (const zone of zoneData) {
    zones[zone.key] = await prisma.zone.create({
      data: {
        ownerId: users[zone.owner].id,
        gameId: games[zone.game].id,
        title: zone.title,
        description: zone.description,
        requiredPlayers: zone.requiredPlayers,
        status: zone.status ?? 'OPEN',
        autoApprove: zone.autoApprove ?? false,
        createdAt: atUtc(zone.createdDaysAgo, zone.createdHour ?? 12, 20),
        tags: {
          create: zone.tags.map((name) => ({
            tag: { connectOrCreate: { where: { name }, create: { name } } },
          })),
        },
        contacts: { create: zone.contacts },
      },
    });
  }

  // 12 Groups: 9 active + 3 dissolved across days 0..6 and older
  const groupDefinitions = [
    { zone: 'valorant-rank', game: 'Valorant', leader: 'MinhMidLane', members: ['BaoValorant', 'VyValorant', 'TestUser_Seed'], daysAgo: 0, isActive: true },
    { zone: 'genshin-boss', game: 'Genshin Impact', leader: 'LinhGenshin', members: ['QuynhCoop', 'MaiChillPlay', 'TrinhGenshin'], daysAgo: 0, isActive: true },
    { zone: 'cs2-premier', game: 'CS2', leader: 'DucCS2', members: ['TuanFpsGod', 'KhoaCS2AWP', 'MinhMidLane'], daysAgo: 1, isActive: true },
    { zone: 'wildrift-trio', game: 'Wild Rift', leader: 'NhiWildRift', members: ['YenWildRift', 'HuongSupport'], daysAgo: 2, isActive: true },
    { zone: 'lol-clash', game: 'League of Legends', leader: 'NhatClash', members: ['KhangJungle', 'KhanhLoLTop', 'HuongSupport', 'TestUser_Seed'], daysAgo: 2, isActive: true },
    { zone: 'pubg-hotdrop', game: 'PUBG Mobile', leader: 'SonPUBGPro', members: ['LongNightOwl', 'PhongPUBG'], daysAgo: 3, isActive: true },
    { zone: 'valorant-diamond', game: 'Valorant', leader: 'TuApexVal', members: ['VyValorant', 'BaoValorant'], daysAgo: 4, isActive: true },
    { zone: 'cs2-faceit', game: 'CS2', leader: 'KhoaCS2AWP', members: ['DucCS2', 'TuanFpsGod'], daysAgo: 4, isActive: true },
    { zone: 'valorant-unrated', game: 'Valorant', leader: 'BaoValorant', members: ['TestUser_Seed', 'QuynhCoop'], daysAgo: 5, isActive: true },
    { zone: 'aov-full', game: 'Arena of Valor', leader: 'HuongSupport', members: ['ThaoAOV', 'DatAOVCarry'], daysAgo: 6, isActive: false },
    { zone: 'valorant-custom', game: 'Valorant', leader: 'TuanFpsGod', members: ['MinhMidLane', 'TuApexVal'], daysAgo: 9, isActive: false },
    { zone: 'lol-clash-old', game: 'League of Legends', leader: 'GiangCoach', members: ['NhatClash', 'KhanhLoLTop'], daysAgo: 16, isActive: false },
  ];

  const groups: Record<string, { id: string }> = {};
  for (const def of groupDefinitions) {
    groups[def.zone] = await prisma.group.create({
      data: {
        zoneId: zones[def.zone].id,
        leaderId: users[def.leader].id,
        gameId: games[def.game].id,
        isActive: def.isActive,
        createdAt: atUtc(def.daysAgo, def.daysAgo === 0 ? 4 : 13, 30),
        members: {
          create: [
            {
              userId: users[def.leader].id,
              role: GroupMemberRole.LEADER,
              joinedAt: atUtc(def.daysAgo, def.daysAgo === 0 ? 4 : 13, 30),
            },
            ...def.members.map((username, index) => ({
              userId: users[username].id,
              role: GroupMemberRole.MEMBER,
              joinedAt: atUtc(def.daysAgo, def.daysAgo === 0 ? 4 : 13, 35 + index * 3),
            })),
          ],
        },
      },
    });
  }

  // Rich Chat Messages within last 6 days on ACTIVE groups (safe from 30d & dissolved cleanup crons)
  // Spread across all 24 UTC hours with peak in VN evening (12..16 UTC = 19..23 VN)
  const chatEntries: Array<{
    zone: string;
    sender: string;
    content: string;
    daysAgo: number;
    utcHour: number;
    minute: number;
  }> = [
    // Today (daysAgo: 0)
    { zone: 'valorant-rank', sender: 'MinhMidLane', content: 'Chào mọi người, hôm nay mình push Ascendant nha!', daysAgo: 0, utcHour: 1, minute: 10 },
    { zone: 'valorant-rank', sender: 'VyValorant', content: 'Mình pick Omen hoặc Viper tùy map nhé.', daysAgo: 0, utcHour: 2, minute: 15 },
    { zone: 'valorant-rank', sender: 'BaoValorant', content: 'Mình giữ Sentinel Cypher/Killjoy ổn nha.', daysAgo: 0, utcHour: 3, minute: 20 },
    { zone: 'valorant-rank', sender: 'TestUser_Seed', content: 'Ok để mình lấy Initiator flash cho team vào site.', daysAgo: 0, utcHour: 4, minute: 5 },
    { zone: 'genshin-boss', sender: 'LinhGenshin', content: 'Ai cần đánh Con Rối hay Raiden tuần này không?', daysAgo: 0, utcHour: 5, minute: 12 },
    { zone: 'genshin-boss', sender: 'TrinhGenshin', content: 'Mình vào world bạn hỗ trợ luôn nè.', daysAgo: 0, utcHour: 6, minute: 30 },
    { zone: 'genshin-boss', sender: 'QuynhCoop', content: 'Mình mang Kokomi heal cho cả team nha.', daysAgo: 0, utcHour: 7, minute: 18 },
    { zone: 'genshin-boss', sender: 'MaiChillPlay', content: 'Tuyệt vời, UID mình gửi ở trên rồi nhé.', daysAgo: 0, utcHour: 8, minute: 25 },

    // Day 1 across peak + daytime hours
    { zone: 'cs2-premier', sender: 'DucCS2', content: 'Tối nay queue Mirage với Inferno nhé anh em.', daysAgo: 1, utcHour: 9, minute: 10 },
    { zone: 'cs2-premier', sender: 'KhoaCS2AWP', content: 'Ok, mình tập trung AWP mid control.', daysAgo: 1, utcHour: 10, minute: 22 },
    { zone: 'cs2-premier', sender: 'TuanFpsGod', content: 'Ai nhớ line-up smoke window Mirage không?', daysAgo: 1, utcHour: 11, minute: 40 },
    { zone: 'cs2-premier', sender: 'DucCS2', content: 'Có nhé, để mình ném window còn bạn flash connector.', daysAgo: 1, utcHour: 12, minute: 5 },
    { zone: 'cs2-premier', sender: 'MinhMidLane', content: 'Vào lobby Discord rồi đó mọi người.', daysAgo: 1, utcHour: 12, minute: 25 },
    { zone: 'cs2-premier', sender: 'KhoaCS2AWP', content: 'Bắn warm-up deathmatch 10 phút rồi tìm trận.', daysAgo: 1, utcHour: 12, minute: 45 },
    { zone: 'cs2-premier', sender: 'TuanFpsGod', content: 'Ván vừa rồi comeback 13-11 căng thật sự!', daysAgo: 1, utcHour: 13, minute: 15 },
    { zone: 'cs2-premier', sender: 'DucCS2', content: 'GG anh em, phối hợp rất mượt.', daysAgo: 1, utcHour: 13, minute: 50 },
    { zone: 'valorant-rank', sender: 'MinhMidLane', content: 'Ai rảnh đánh sớm hơn 20h không?', daysAgo: 1, utcHour: 14, minute: 10 },
    { zone: 'valorant-rank', sender: 'BaoValorant', content: 'Mình vừa ăn tối xong, 15 phút nữa onl.', daysAgo: 1, utcHour: 14, minute: 35 },
    { zone: 'valorant-rank', sender: 'TestUser_Seed', content: 'Mình đang trong game sẵn rồi nè.', daysAgo: 1, utcHour: 15, minute: 5 },
    { zone: 'valorant-rank', sender: 'VyValorant', content: 'Lên xe thôi mọi người!', daysAgo: 1, utcHour: 15, minute: 30 },

    // Day 2 across afternoon/evening/late night
    { zone: 'wildrift-trio', sender: 'NhiWildRift', content: 'Hôm nay leo chuỗi lên Đại Cao Thủ nha.', daysAgo: 2, utcHour: 12, minute: 10 },
    { zone: 'wildrift-trio', sender: 'YenWildRift', content: 'Mình pick KaiSa hoặc Xayah nhé.', daysAgo: 2, utcHour: 12, minute: 30 },
    { zone: 'wildrift-trio', sender: 'HuongSupport', content: 'Ok để mình lấy Nautilus mở giao tranh.', daysAgo: 2, utcHour: 13, minute: 0 },
    { zone: 'wildrift-trio', sender: 'NhiWildRift', content: 'Mid mình roam xuống bot liên tục nha.', daysAgo: 2, utcHour: 13, minute: 40 },
    { zone: 'lol-clash', sender: 'NhatClash', content: 'Anh em chốt đội hình Clash tối thứ Bảy nhé.', daysAgo: 2, utcHour: 14, minute: 0 },
    { zone: 'lol-clash', sender: 'KhanhLoLTop', content: 'Mình đánh được Aatrox, Camille, Ornn.', daysAgo: 2, utcHour: 14, minute: 20 },
    { zone: 'lol-clash', sender: 'KhangJungle', content: 'Mình cầm Viego hoặc Maokai kiểm soát mục tiêu.', daysAgo: 2, utcHour: 14, minute: 45 },
    { zone: 'lol-clash', sender: 'TestUser_Seed', content: 'Mình nhận Mid Orianna/Ahri nhé.', daysAgo: 2, utcHour: 15, minute: 10 },
    { zone: 'lol-clash', sender: 'HuongSupport', content: 'Mình đánh Rell/Thresh bảo kê tốt nha.', daysAgo: 2, utcHour: 15, minute: 35 },
    { zone: 'lol-clash', sender: 'NhatClash', content: 'Team mình chuẩn 5 người rồi, tối nay scrim 2 ván!', daysAgo: 2, utcHour: 16, minute: 5 },
    { zone: 'lol-clash', sender: 'KhangJungle', content: 'Đầu trận ưu tiên kiểm soát sâu hư không nha.', daysAgo: 2, utcHour: 16, minute: 40 },
    { zone: 'lol-clash', sender: 'TestUser_Seed', content: 'Ok, đẩy lính mid sớm để hỗ trợ rừng.', daysAgo: 2, utcHour: 17, minute: 15 },

    // Day 3 covering midnight/early morning + evening
    { zone: 'pubg-hotdrop', sender: 'SonPUBGPro', content: 'Đêm nay ai còn thức làm vài game Erangel không?', daysAgo: 3, utcHour: 16, minute: 20 },
    { zone: 'pubg-hotdrop', sender: 'LongNightOwl', content: 'Có mình nè, cú đêm chuyên trực!', daysAgo: 3, utcHour: 17, minute: 10 },
    { zone: 'pubg-hotdrop', sender: 'PhongPUBG', content: 'Nhảy Pochinki hay Trường Học anh em?', daysAgo: 3, utcHour: 18, minute: 5 },
    { zone: 'pubg-hotdrop', sender: 'SonPUBGPro', content: 'Pochinki luôn cho nóng tay!', daysAgo: 3, utcHour: 19, minute: 12 },
    { zone: 'pubg-hotdrop', sender: 'LongNightOwl', content: 'Top 1 rồi! Bắn cuối bo chuẩn quá.', daysAgo: 3, utcHour: 20, minute: 30 },
    { zone: 'pubg-hotdrop', sender: 'PhongPUBG', content: 'Ngủ ngon nha cả nhà, mai chiến tiếp.', daysAgo: 3, utcHour: 21, minute: 15 },

    // Day 4 covering morning hours (0..8 UTC) & evening
    { zone: 'valorant-diamond', sender: 'TuApexVal', content: 'Sáng nay ai rảnh bắn vài trận rank không?', daysAgo: 4, utcHour: 0, minute: 30 },
    { zone: 'valorant-diamond', sender: 'VyValorant', content: 'Mình bắn được 2 trận trước giờ làm.', daysAgo: 4, utcHour: 1, minute: 20 },
    { zone: 'valorant-diamond', sender: 'BaoValorant', content: 'Tối nay đủ 5 người mình review lại map Ascent nha.', daysAgo: 4, utcHour: 12, minute: 50 },
    { zone: 'valorant-diamond', sender: 'TuApexVal', content: 'Mình mới học line-up Jett entry A site rất mượt.', daysAgo: 4, utcHour: 13, minute: 25 },
    { zone: 'valorant-diamond', sender: 'VyValorant', content: 'Để mình smoke Heaven và Door cho bạn dash.', daysAgo: 4, utcHour: 14, minute: 15 },
    { zone: 'cs2-faceit', sender: 'KhoaCS2AWP', content: 'Faceit tối nay ping Singapore ổn định lắm.', daysAgo: 4, utcHour: 14, minute: 50 },
    { zone: 'cs2-faceit', sender: 'DucCS2', content: 'Mình 45ms mượt như lụa.', daysAgo: 4, utcHour: 15, minute: 20 },
    { zone: 'cs2-faceit', sender: 'TuanFpsGod', content: 'Win 3 trận liên tiếp rồi anh em ơi!', daysAgo: 4, utcHour: 16, minute: 10 },

    // Day 5 covering remaining hours (22, 23, 2, 3, 4, 6, 8, 11, 13, 15)
    { zone: 'valorant-unrated', sender: 'BaoValorant', content: 'Phòng Unrated cho anh em mới chơi, thoải mái nha.', daysAgo: 5, utcHour: 2, minute: 40 },
    { zone: 'valorant-unrated', sender: 'TestUser_Seed', content: 'Cảm ơn bạn, mình mới chuyển từ CS sang.', daysAgo: 5, utcHour: 4, minute: 15 },
    { zone: 'valorant-unrated', sender: 'QuynhCoop', content: 'Mình chơi Sage heal cho mọi người yên tâm bắn.', daysAgo: 5, utcHour: 6, minute: 50 },
    { zone: 'valorant-unrated', sender: 'BaoValorant', content: 'Có câu hỏi gì về agent cứ hỏi tụi mình nhé.', daysAgo: 5, utcHour: 8, minute: 30 },
    { zone: 'valorant-unrated', sender: 'TestUser_Seed', content: 'Chơi rất vui, không bị toxic như solo queue!', daysAgo: 5, utcHour: 11, minute: 20 },
    { zone: 'valorant-unrated', sender: 'QuynhCoop', content: 'Hẹn tối mai bắn tiếp nha.', daysAgo: 5, utcHour: 22, minute: 10 },
    { zone: 'valorant-unrated', sender: 'BaoValorant', content: 'Ok hẹn mọi người 20h tối mai!', daysAgo: 5, utcHour: 23, minute: 5 },
    { zone: 'genshin-boss', sender: 'LinhGenshin', content: 'Chúc mọi người cuối tuần săn đồ nổ vàng rực rỡ!', daysAgo: 5, utcHour: 13, minute: 45 },
    { zone: 'lol-clash', sender: 'NhatClash', content: 'Nhớ kiểm tra lịch Clash trong client nhé mọi người.', daysAgo: 5, utcHour: 15, minute: 55 },
  ];

  await prisma.message.createMany({
    data: chatEntries.map((m) => ({
      groupId: groups[m.zone].id,
      senderId: users[m.sender].id,
      content: m.content,
      createdAt: atUtc(m.daysAgo, m.utcHour, m.minute),
    })),
  });

  // Rich Friendships across days 0..6 and earlier
  const friendships: Array<[string, string, FriendStatus, number]> = [
    ['TestUser_Seed', 'MinhMidLane', 'ACCEPTED', 0],
    ['TestUser_Seed', 'BaoValorant', 'ACCEPTED', 0],
    ['VyValorant', 'TuApexVal', 'ACCEPTED', 0],
    ['HieuTFTMaster', 'NamTFT', 'ACCEPTED', 1],
    ['TrinhGenshin', 'LinhGenshin', 'ACCEPTED', 1],
    ['KhoaCS2AWP', 'DucCS2', 'ACCEPTED', 1],
    ['NhiWildRift', 'YenWildRift', 'ACCEPTED', 2],
    ['DatAOVCarry', 'ThaoAOV', 'ACCEPTED', 2],
    ['KhanhLoLTop', 'NhatClash', 'ACCEPTED', 3],
    ['SonPUBGPro', 'LongNightOwl', 'ACCEPTED', 3],
    ['LamFCOnline', 'PhucFCOnline', 'ACCEPTED', 4],
    ['HaFreeFire', 'AnFreeFire', 'ACCEPTED', 4],
    ['VyValorant', 'BaoValorant', 'ACCEPTED', 5],
    ['TestUser_Seed', 'LinhGenshin', 'ACCEPTED', 5],
    ['MinhMidLane', 'GiangCoach', 'ACCEPTED', 6],
    ['HuongSupport', 'NhiWildRift', 'ACCEPTED', 6],
    ['MinhMidLane', 'TuanFpsGod', 'ACCEPTED', 9],
    ['MinhMidLane', 'BaoValorant', 'ACCEPTED', 10],
    ['LinhGenshin', 'QuynhCoop', 'ACCEPTED', 11],
    ['LinhGenshin', 'MaiChillPlay', 'ACCEPTED', 12],
    ['HuongSupport', 'YenWildRift', 'ACCEPTED', 13],
    ['KhangJungle', 'NhatClash', 'ACCEPTED', 14],
    ['ThaoAOV', 'HuongSupport', 'ACCEPTED', 15],
    ['PhucFCOnline', 'AnFreeFire', 'ACCEPTED', 16],
    ['DucCS2', 'TuanFpsGod', 'ACCEPTED', 17],
    ['QuynhCoop', 'TrinhGenshin', 'ACCEPTED', 18],
    ['LongNightOwl', 'PhongPUBG', 'ACCEPTED', 20],
    ['LongNightOwl', 'AnFreeFire', 'PENDING', 0],
    ['BaoValorant', 'DucCS2', 'PENDING', 1],
    ['TestUser_Seed', 'VyValorant', 'PENDING', 0],
    ['DatAOVCarry', 'HuongSupport', 'PENDING', 2],
    ['KhoaCS2AWP', 'TuanFpsGod', 'PENDING', 3],
    ['PhongPUBG', 'SonPUBGPro', 'REJECTED', 5],
  ];

  await prisma.friendship.createMany({
    data: friendships.map(([sender, receiver, status, daysAgo]) => ({
      senderId: users[sender].id,
      receiverId: users[receiver].id,
      status,
      createdAt: atUtc(daysAgo, 10 + (daysAgo % 5), 15),
    })),
    skipDuplicates: true,
  });

  // Rich UserLikes across 14 users (so Top 10 Leaderboard is completely populated!)
  // Also distributed across days 0..6 for the Social Engagement 7-day chart
  const likeMatrix: Array<[string, string[], number[]]> = [
    // #1 MinhMidLane: 13 likes
    ['MinhMidLane', ['TestUser_Seed', 'TuanFpsGod', 'BaoValorant', 'NhatClash', 'HuongSupport', 'VyValorant', 'DucCS2', 'KhangJungle', 'GiangCoach', 'TuApexVal', 'KhoaCS2AWP', 'KhanhLoLTop', 'LinhGenshin'], [0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 8, 10, 12]],
    // #2 LinhGenshin: 11 likes
    ['LinhGenshin', ['TestUser_Seed', 'QuynhCoop', 'MaiChillPlay', 'TrinhGenshin', 'HuongSupport', 'NhiWildRift', 'VyValorant', 'MinhMidLane', 'AnFreeFire', 'HaFreeFire', 'YenWildRift'], [0, 1, 1, 2, 3, 4, 5, 6, 7, 9, 11]],
    // #3 HuongSupport: 10 likes
    ['HuongSupport', ['YenWildRift', 'NhiWildRift', 'ThaoAOV', 'DatAOVCarry', 'MinhMidLane', 'NhatClash', 'KhangJungle', 'TestUser_Seed', 'QuynhCoop', 'MaiChillPlay'], [0, 1, 2, 2, 3, 4, 5, 6, 8, 10]],
    // #4 BaoValorant: 9 likes
    ['BaoValorant', ['MinhMidLane', 'VyValorant', 'TuApexVal', 'TestUser_Seed', 'DucCS2', 'TuanFpsGod', 'QuynhCoop', 'KhoaCS2AWP', 'GiangCoach'], [0, 1, 2, 3, 4, 5, 6, 7, 9]],
    // #5 DucCS2: 8 likes
    ['DucCS2', ['TuanFpsGod', 'KhoaCS2AWP', 'MinhMidLane', 'BaoValorant', 'TuApexVal', 'SonPUBGPro', 'VyValorant', 'GiangCoach'], [0, 1, 2, 3, 4, 5, 6, 8]],
    // #6 NhatClash: 7 likes
    ['NhatClash', ['KhangJungle', 'KhanhLoLTop', 'HuongSupport', 'TestUser_Seed', 'MinhMidLane', 'GiangCoach', 'NamTFT'], [0, 1, 2, 3, 4, 5, 6]],
    // #7 VyValorant: 6 likes
    ['VyValorant', ['MinhMidLane', 'BaoValorant', 'TuApexVal', 'TestUser_Seed', 'TrinhGenshin', 'LinhGenshin'], [0, 1, 2, 3, 4, 5]],
    // #8 TuanFpsGod: 5 likes
    ['TuanFpsGod', ['DucCS2', 'KhoaCS2AWP', 'MinhMidLane', 'BaoValorant', 'SonPUBGPro'], [1, 2, 3, 5, 7]],
    // #9 PhucFCOnline: 4 likes
    ['PhucFCOnline', ['LamFCOnline', 'AnFreeFire', 'HieuTFTMaster', 'KhanhLoLTop'], [1, 3, 4, 8]],
    // #10 ThaoAOV: 4 likes
    ['ThaoAOV', ['DatAOVCarry', 'HuongSupport', 'YenWildRift', 'NhiWildRift'], [0, 2, 5, 9]],
    // #11 TestUser_Seed: 3 likes
    ['TestUser_Seed', ['MinhMidLane', 'BaoValorant', 'LinhGenshin'], [0, 2, 4]],
    // #12 NamTFT: 3 likes
    ['NamTFT', ['HieuTFTMaster', 'KhangJungle', 'GiangCoach'], [1, 3, 6]],
    // #13 SonPUBGPro: 2 likes
    ['SonPUBGPro', ['LongNightOwl', 'PhongPUBG'], [2, 3]],
    // #14 TrinhGenshin: 2 likes
    ['TrinhGenshin', ['LinhGenshin', 'QuynhCoop'], [0, 1]],
  ];

  const userLikeRows: Array<{ userId: string; likerId: string; createdAt: Date }> = [];
  for (const [target, likers, daysList] of likeMatrix) {
    likers.forEach((liker, idx) => {
      const d = daysList[idx] ?? idx % 7;
      userLikeRows.push({
        userId: users[target].id,
        likerId: users[liker].id,
        createdAt: atUtc(d, 11 + (idx % 6), 10 + (idx % 40)),
      });
    });
  }
  await prisma.userLike.createMany({
    data: userLikeRows,
    skipDuplicates: true,
  });

  // Zone join requests (mix of PENDING, APPROVED, REJECTED)
  await prisma.zoneJoinRequest.createMany({
    data: [
      { zoneId: zones['wildrift-duo'].id, userId: users.YenWildRift.id, status: 'PENDING', createdAt: atUtc(0, 5, 20) },
      { zoneId: zones['aov-tinh-anh'].id, userId: users.ThaoAOV.id, status: 'PENDING', createdAt: atUtc(0, 6, 40) },
      { zoneId: zones['valorant-rank'].id, userId: users.TuApexVal.id, status: 'PENDING', createdAt: atUtc(0, 7, 10) },
      { zoneId: zones['ff-squad'].id, userId: users.LongNightOwl.id, status: 'PENDING', createdAt: atUtc(1, 14, 10) },
      { zoneId: zones['cs2-premier'].id, userId: users.TuApexVal.id, status: 'PENDING', createdAt: atUtc(1, 15, 30) },
      { zoneId: zones['genshin-abyss'].id, userId: users.MaiChillPlay.id, status: 'PENDING', createdAt: atUtc(1, 16, 0) },
      { zoneId: zones['tft-coach'].id, userId: users.KhangJungle.id, status: 'APPROVED', createdAt: atUtc(2, 13, 5) },
      { zoneId: zones['tft-doubleup'].id, userId: users.NamTFT.id, status: 'APPROVED', createdAt: atUtc(0, 8, 15) },
      { zoneId: zones['valorant-swift'].id, userId: users.TestUser_Seed.id, status: 'APPROVED', createdAt: atUtc(1, 14, 30) },
      { zoneId: zones['lol-ranked-duo'].id, userId: users.KhangJungle.id, status: 'APPROVED', createdAt: atUtc(3, 15, 20) },
      { zoneId: zones['pubg-newbie'].id, userId: users.TestUser_Seed.id, status: 'APPROVED', createdAt: atUtc(6, 12, 0) },
      { zoneId: zones['fo4-friendly'].id, userId: users.LamFCOnline.id, status: 'APPROVED', createdAt: atUtc(4, 13, 30) },
      { zoneId: zones['fo4-weekend'].id, userId: users.MinhMidLane.id, status: 'REJECTED', createdAt: atUtc(8, 14, 0) },
      { zoneId: zones['cs2-training'].id, userId: users.DuySoloTop.id, status: 'REJECTED', createdAt: atUtc(7, 15, 0) },
    ],
    skipDuplicates: true,
  });

  // Zone invites
  await prisma.zoneInvite.createMany({
    data: [
      { zoneId: zones['valorant-rank'].id, inviterId: users.MinhMidLane.id, inviteeId: users.TuanFpsGod.id, status: ZoneInviteStatus.PENDING, createdAt: atUtc(0, 6, 45) },
      { zoneId: zones['aov-tinh-anh'].id, inviterId: users.DatAOVCarry.id, inviteeId: users.HuongSupport.id, status: ZoneInviteStatus.PENDING, createdAt: atUtc(0, 7, 30) },
      { zoneId: zones['lol-ranked-duo'].id, inviterId: users.KhanhLoLTop.id, inviteeId: users.TestUser_Seed.id, status: ZoneInviteStatus.PENDING, createdAt: atUtc(1, 13, 20) },
      { zoneId: zones['lol-flex'].id, inviterId: users.KhangJungle.id, inviteeId: users.NhatClash.id, status: ZoneInviteStatus.ACCEPTED, createdAt: atUtc(2, 14, 15) },
      { zoneId: zones['genshin-events'].id, inviterId: users.QuynhCoop.id, inviteeId: users.LinhGenshin.id, status: ZoneInviteStatus.ACCEPTED, createdAt: atUtc(5, 13, 30) },
      { zoneId: zones['pubg-mobile'].id, inviterId: users.LongNightOwl.id, inviteeId: users.AnFreeFire.id, status: ZoneInviteStatus.DECLINED, createdAt: atUtc(3, 16, 20) },
      { zoneId: zones['valorant-diamond'].id, inviterId: users.TuApexVal.id, inviteeId: users.BaoValorant.id, status: ZoneInviteStatus.ACCEPTED, createdAt: atUtc(4, 14, 0) },
    ],
    skipDuplicates: true,
  });

  // User blocks
  await prisma.userBlock.createMany({
    data: [
      { blockerId: users.MaiChillPlay.id, blockedId: users.ToxicYasuo.id, createdAt: atUtc(10, 10) },
      { blockerId: users.HuongSupport.id, blockedId: users.SpamBot_99.id, createdAt: atUtc(6, 12) },
      { blockerId: users.BaoValorant.id, blockedId: users.AFK_Kicker.id, createdAt: atUtc(5, 15) },
    ],
    skipDuplicates: true,
  });

  // QuickMatchQueue (6 active players waiting across popular games)
  await prisma.quickMatchQueue.createMany({
    data: [
      { userId: users.BaoValorant.id, gameId: games.Valorant.id, requiredPlayers: 2, createdAt: atUtc(0, 7, 15) },
      { userId: users.YenWildRift.id, gameId: games['Wild Rift'].id, requiredPlayers: 1, createdAt: atUtc(0, 7, 40) },
      { userId: users.KhanhLoLTop.id, gameId: games['League of Legends'].id, requiredPlayers: 3, createdAt: atUtc(0, 8, 5) },
      { userId: users.DatAOVCarry.id, gameId: games['Arena of Valor'].id, requiredPlayers: 2, createdAt: atUtc(0, 8, 20) },
      { userId: users.KhoaCS2AWP.id, gameId: games.CS2.id, requiredPlayers: 2, createdAt: atUtc(0, 8, 35) },
      { userId: users.SonPUBGPro.id, gameId: games['PUBG Mobile'].id, requiredPlayers: 3, createdAt: atUtc(0, 8, 50) },
    ],
    skipDuplicates: true,
  });

  // Notifications
  await prisma.notification.createMany({
    data: [
      { userId: users.HuongSupport.id, type: NotificationType.JOIN_REQUEST, title: 'YenWildRift muốn tham gia Duo bot lane leo rank', data: { zoneId: zones['wildrift-duo'].id, requester: 'YenWildRift' }, isRead: false, createdAt: atUtc(0, 5, 20) },
      { userId: users.DatAOVCarry.id, type: NotificationType.JOIN_REQUEST, title: 'ThaoAOV muốn tham gia Tìm sp + rừng leo Tinh Anh', data: { zoneId: zones['aov-tinh-anh'].id, requester: 'ThaoAOV' }, isRead: false, createdAt: atUtc(0, 6, 40) },
      { userId: users.TuanFpsGod.id, type: NotificationType.ZONE_INVITE, title: 'MinhMidLane đã mời bạn vào Leo rank Ascendant tối nay', data: { zoneId: zones['valorant-rank'].id }, isRead: false, createdAt: atUtc(0, 6, 45) },
      { userId: users.TestUser_Seed.id, type: NotificationType.GROUP_FORMED, title: 'Bạn đã tham gia nhóm Valorant', data: { groupId: groups['valorant-rank'].id }, isRead: false, createdAt: atUtc(0, 4, 40) },
      { userId: users.TestUser_Seed.id, type: NotificationType.FRIEND_ACCEPTED, title: 'MinhMidLane đã chấp nhận lời mời kết bạn', data: { userId: users.MinhMidLane.id }, isRead: true, createdAt: atUtc(0, 5, 15) },
      { userId: users.TestUser_Seed.id, type: NotificationType.ZONE_INVITE, title: 'KhanhLoLTop mời bạn đánh Top/Jungle duo', data: { zoneId: zones['lol-ranked-duo'].id }, isRead: false, createdAt: atUtc(1, 13, 20) },
      { userId: users.LinhGenshin.id, type: NotificationType.NEW_MESSAGE, title: 'Tin nhắn mới trong nhóm Genshin Impact', data: { groupId: groups['genshin-boss'].id }, isRead: false, createdAt: atUtc(0, 8, 25) },
      { userId: users.NhatClash.id, type: NotificationType.FRIEND_ACCEPTED, title: 'KhanhLoLTop đã chấp nhận lời mời kết bạn', data: { userId: users.KhanhLoLTop.id }, isRead: true, createdAt: atUtc(3, 14, 15) },
      { userId: users.DuySoloTop.id, type: NotificationType.ACCOUNT_WARNED, title: 'Tài khoản bị tạm khóa 7 ngày do vi phạm quy tắc', data: { expiresAt: futureDays(5).toISOString() }, isRead: false, createdAt: atUtc(2, 9, 0) },
      { userId: users.ToxicYasuo.id, type: NotificationType.ACCOUNT_BANNED, title: 'Tài khoản đã bị khóa vĩnh viễn', data: { reason: 'Ngôn từ công kích nghiêm trọng' }, isRead: false, createdAt: atUtc(10, 10, 0) },
    ],
  });

  // Rich Reports (15 reports across days 0..6 and older, all severities & statuses)
  const reportSpecs: Array<{
    key: string;
    reporter: string;
    targetType: ReportTargetType;
    targetId: string;
    reason: string;
    severity: ReportSeverity;
    status: ReportStatus;
    action?: ModerationAction;
    resolutionNote?: string;
    resolver?: string;
    createdDaysAgo: number;
    resolvedDaysAgo?: number;
  }> = [
    // OPEN reports (6)
    { key: 'open-1', reporter: 'MinhMidLane', targetType: 'ZONE', targetId: zones['cs2-training'].id, reason: 'Nội dung Zone có ngôn ngữ chưa phù hợp, cần admin kiểm tra.', severity: 'MEDIUM', status: 'OPEN', createdDaysAgo: 0 },
    { key: 'open-2', reporter: 'VyValorant', targetType: 'USER', targetId: users.QuangAFK.id, reason: 'Thoát trận giữa chừng và gây mất tinh thần đồng đội trong rank.', severity: 'HIGH', status: 'OPEN', createdDaysAgo: 0 },
    { key: 'open-3', reporter: 'DatAOVCarry', targetType: 'USER', targetId: users.DuySoloTop.id, reason: 'Thái độ thiếu tôn trọng khi góp ý đội hình.', severity: 'MEDIUM', status: 'OPEN', createdDaysAgo: 1 },
    { key: 'open-4', reporter: 'DucCS2', targetType: 'GROUP', targetId: groups['cs2-faceit'].id, reason: 'Phát hiện thành viên chia sẻ link lạ nghi ngờ lừa đảo skin.', severity: 'CRITICAL', status: 'OPEN', createdDaysAgo: 2 },
    { key: 'open-5', reporter: 'LinhGenshin', targetType: 'ZONE', targetId: zones['ff-rank-rush'].id, reason: 'Tiêu đề Zone gây hiểu nhầm với nội dung mô tả.', severity: 'LOW', status: 'OPEN', createdDaysAgo: 4 },
    { key: 'open-6', reporter: 'TestUser_Seed', targetType: 'USER', targetId: users.TuanFpsGod.id, reason: 'Spam mời vào nhóm liên tục dù đã từ chối.', severity: 'LOW', status: 'OPEN', createdDaysAgo: 5 },

    // RESOLVED reports (9)
    { key: 'res-1', reporter: 'MaiChillPlay', targetType: 'USER', targetId: users.ToxicYasuo.id, reason: 'Ngôn từ công kích và hành vi gây khó chịu trong quá trình ghép đội.', severity: 'HIGH', status: 'RESOLVED', action: 'BANNED', resolutionNote: 'Đã xác minh log chat và khóa vĩnh viễn tài khoản.', resolver: 'Admin_Master', createdDaysAgo: 11, resolvedDaysAgo: 10 },
    { key: 'res-2', reporter: 'HuongSupport', targetType: 'USER', targetId: users.SpamBot_99.id, reason: 'Tài khoản spam quảng cáo dịch vụ cày thuê trong nhiều Zone.', severity: 'CRITICAL', status: 'RESOLVED', action: 'BANNED', resolutionNote: 'Khóa vĩnh viễn tài khoản spam.', resolver: 'Admin_Master', createdDaysAgo: 6, resolvedDaysAgo: 6 },
    { key: 'res-3', reporter: 'BaoValorant', targetType: 'USER', targetId: users.AFK_Kicker.id, reason: 'Cố tình kích thành viên vô cớ sau khi nhận đủ slot.', severity: 'HIGH', status: 'RESOLVED', action: 'BANNED', resolutionNote: 'Xác nhận phá hoại nhóm nhiều lần.', resolver: 'Mod_HuyHoang', createdDaysAgo: 7, resolvedDaysAgo: 7 },
    { key: 'res-4', reporter: 'KhangJungle', targetType: 'USER', targetId: users.DuySoloTop.id, reason: 'Lăng mạ đồng đội khi thua kèo đường trên.', severity: 'HIGH', status: 'RESOLVED', action: 'TEMP_BANNED', resolutionNote: 'Tạm khóa 7 ngày để nhắc nhở.', resolver: 'Admin_Master', createdDaysAgo: 3, resolvedDaysAgo: 2 },
    { key: 'res-5', reporter: 'SonPUBGPro', targetType: 'USER', targetId: users.QuangAFK.id, reason: 'AFK liên tục 3 trận liên tiếp làm mất điểm rank team.', severity: 'MEDIUM', status: 'RESOLVED', action: 'TEMP_BANNED', resolutionNote: 'Tạm khóa 5 ngày và ghi nhận cảnh báo.', resolver: 'Mod_HuyHoang', createdDaysAgo: 3, resolvedDaysAgo: 2 },
    { key: 'res-6', reporter: 'NhatClash', targetType: 'USER', targetId: users.TuanFpsGod.id, reason: 'Cãi nhau trong phòng voice khi call sai vị trí.', severity: 'MEDIUM', status: 'RESOLVED', action: 'WARNED', resolutionNote: 'Đã gửi cảnh báo nhắc nhở lần 1.', resolver: 'Mod_HuyHoang', createdDaysAgo: 4, resolvedDaysAgo: 4 },
    { key: 'res-7', reporter: 'NhiWildRift', targetType: 'ZONE', targetId: zones['wildrift-casual'].id, reason: 'Nghi ngờ quảng cáo nhóm chat ngoài nền tảng.', severity: 'LOW', status: 'RESOLVED', action: 'DISMISSED', resolutionNote: 'Kiểm tra là link Discord cá nhân hợp lệ của chủ phòng.', resolver: 'Admin_Master', createdDaysAgo: 5, resolvedDaysAgo: 5 },
    { key: 'res-8', reporter: 'PhucFCOnline', targetType: 'GROUP', targetId: groups['aov-full'].id, reason: 'Báo cáo nhầm do hiểu lầm về quy định chia đội.', severity: 'LOW', status: 'RESOLVED', action: 'DISMISSED', resolutionNote: 'Hai bên đã tự hòa giải, đóng báo cáo.', resolver: 'Mod_HuyHoang', createdDaysAgo: 1, resolvedDaysAgo: 1 },
    { key: 'res-9', reporter: 'YenWildRift', targetType: 'USER', targetId: users.ToxicYasuo.id, reason: 'Dùng từ ngữ thô tục trong tin nhắn nhóm.', severity: 'HIGH', status: 'RESOLVED', action: 'BANNED', resolutionNote: 'Gộp xử lý với vụ việc trước đó.', resolver: 'Admin_Master', createdDaysAgo: 12, resolvedDaysAgo: 11 },
  ];

  const createdReports: Record<string, { id: string }> = {};
  for (const r of reportSpecs) {
    createdReports[r.key] = await prisma.report.create({
      data: {
        reporterId: users[r.reporter].id,
        targetType: r.targetType,
        targetId: r.targetId,
        reason: r.reason,
        severity: r.severity,
        status: r.status,
        action: r.action ?? null,
        resolutionNote: r.resolutionNote ?? null,
        resolvedById: r.resolver ? users[r.resolver].id : null,
        createdAt: atUtc(r.createdDaysAgo, 11 + (r.createdDaysAgo % 4), 10),
        resolvedAt: r.resolvedDaysAgo !== undefined ? atUtc(r.resolvedDaysAgo, 15, 30) : null,
      },
    });
  }

  // Moderation Logs & Appeals
  const tempBanLog = await prisma.moderationLog.create({
    data: {
      adminId: users.Admin_Master.id,
      targetUserId: users.DuySoloTop.id,
      reportId: createdReports['res-4'].id,
      action: ModerationAction.TEMP_BANNED,
      reason: 'Vi phạm quy tắc giao tiếp sau nhiều lần cảnh báo.',
      tempBanDays: 7,
      expiresAt: futureDays(5),
      createdAt: atUtc(2, 15, 30),
    },
  });

  const afkBanLog = await prisma.moderationLog.create({
    data: {
      adminId: users.Mod_HuyHoang.id,
      targetUserId: users.QuangAFK.id,
      reportId: createdReports['res-5'].id,
      action: ModerationAction.TEMP_BANNED,
      reason: 'AFK nhiều trận liên tiếp gây ảnh hưởng đồng đội.',
      tempBanDays: 5,
      expiresAt: futureDays(3),
      createdAt: atUtc(2, 16, 0),
    },
  });

  const banLog = await prisma.moderationLog.create({
    data: {
      adminId: users.Admin_Master.id,
      targetUserId: users.ToxicYasuo.id,
      reportId: createdReports['res-1'].id,
      action: ModerationAction.BANNED,
      reason: 'Hành vi vi phạm nghiêm trọng đã được xác minh.',
      createdAt: atUtc(10, 10, 0),
    },
  });

  const warnLog = await prisma.moderationLog.create({
    data: {
      adminId: users.Mod_HuyHoang.id,
      targetUserId: users.TuanFpsGod.id,
      reportId: createdReports['res-6'].id,
      action: ModerationAction.WARNED,
      reason: 'Nhắc nhở thái độ giao tiếp trong phòng voice.',
      createdAt: atUtc(4, 15, 30),
    },
  });

  await prisma.moderationLog.create({
    data: {
      adminId: users.Admin_Master.id,
      targetUserId: users.SpamBot_99.id,
      reportId: createdReports['res-2'].id,
      action: ModerationAction.BANNED,
      reason: 'Spam quảng cáo trái phép trong hệ thống.',
      createdAt: atUtc(6, 15, 30),
    },
  });

  await prisma.appeal.createMany({
    data: [
      {
        userId: users.DuySoloTop.id,
        moderationLogId: tempBanLog.id,
        reason: 'Mình mong được xem xét giảm thời gian khóa và cam kết tuân thủ quy định cộng đồng.',
        status: AppealStatus.PENDING,
        createdAt: atUtc(1, 14, 0),
      },
      {
        userId: users.QuangAFK.id,
        moderationLogId: afkBanLog.id,
        reason: 'Hôm đó mạng nhà mình bị mất kết nối đột ngột, mong admin xem xét.',
        status: AppealStatus.PENDING,
        createdAt: atUtc(1, 16, 30),
      },
      {
        userId: users.ToxicYasuo.id,
        moderationLogId: banLog.id,
        reason: 'Xin được kiểm tra lại kết quả xử lý tài khoản.',
        status: AppealStatus.REJECTED,
        adminNote: 'Bằng chứng log chat đã được đối chiếu đầy đủ, từ chối mở khóa.',
        createdAt: atUtc(9, 15, 0),
        resolvedAt: atUtc(8, 11, 0),
        resolvedById: users.Admin_Master.id,
      },
      {
        userId: users.TuanFpsGod.id,
        moderationLogId: warnLog.id,
        reason: 'Mình đã xin lỗi đồng đội và rút kinh nghiệm.',
        status: AppealStatus.APPROVED,
        adminNote: 'Ghi nhận thiện chí, giữ mức nhắc nhở lưu hồ sơ.',
        createdAt: atUtc(3, 12, 0),
        resolvedAt: atUtc(2, 10, 0),
        resolvedById: users.Mod_HuyHoang.id,
      },
    ],
  });

  console.log(
    `Seeded ${Object.keys(users).length} users, ${gameData.length} games, ${zoneData.length} zones, ${groupDefinitions.length} groups, ${chatEntries.length} messages, ${userLikeRows.length} likes, ${friendships.length} friendships, ${reportSpecs.length} reports.`,
  );
  await applyRankRoleData(prisma);
  await applyLeaderboardReviews(prisma);
  console.log('Seeding completed successfully.');
  console.log(`Demo password: ${DEMO_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
