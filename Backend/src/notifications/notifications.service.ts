import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Platform } from '@prisma/client';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { PrismaService } from '../prisma/prisma.service';
import { ChatGateway } from '../chat/chat.gateway';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private prisma: PrismaService,
    private chatGateway: ChatGateway,
  ) {}

  async getUnreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({
      where: { userId, isRead: false },
    });
  }

  async create(userId: string, createNotificationDto: CreateNotificationDto) {
    const notification = await this.prisma.notification.create({
      data: {
        ...createNotificationDto,
        userId,
      },
    });
    const unreadCount = await this.getUnreadCount(userId);
    this.chatGateway.emitNotificationToUser(userId, {
      notification,
      unreadCount,
    });
    return notification;
  }

  async createMany(
    userIds: string[],
    createNotificationDto: CreateNotificationDto,
  ) {
    // 1 query duy nhất thay vì N queries tuần tự
    const notifications = await this.prisma.notification.createManyAndReturn({
      data: userIds.map((userId) => ({ ...createNotificationDto, userId })),
    });

    // Lấy unread count và emit WS song song cho tất cả users
    await Promise.all(
      notifications.map(async (notification) => {
        const unreadCount = await this.getUnreadCount(notification.userId);
        this.chatGateway.emitNotificationToUser(notification.userId, {
          notification,
          unreadCount,
        });
      }),
    );

    return { count: notifications.length };
  }

  async findForUser(page: number, limit: number, userId: string) {
    const skip = (page - 1) * limit;
    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({ where: { userId } }),
      this.getUnreadCount(userId),
    ]);
    return { items, total, unreadCount, meta: { page, limit } };
  }

  async markRead(userId: string, id: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!notification) {
      throw new BadRequestException('Thông báo không tồn tại');
    }
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId },
      data: { isRead: true },
    });
    return { count: result.count };
  }

  async delete(userId: string, id: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!notification) {
      throw new BadRequestException('Thông báo không tồn tại');
    }
    return this.prisma.notification.delete({
      where: { id },
    });
  }

  async registerPushToken(
    userId: string,
    token: string,
    platform: Platform = Platform.MOBILE,
  ) {
    const cleaned = token.trim();
    return this.prisma.deviceToken.upsert({
      where: { token: cleaned },
      update: { userId, platform },
      create: { userId, token: cleaned, platform },
    });
  }

  async unregisterPushToken(userId: string, token: string) {
    const result = await this.prisma.deviceToken.deleteMany({
      where: { userId, token: token.trim() },
    });
    return { deleted: result.count };
  }

  async sendPushToUsers(
    userIds: string[],
    payload: { title: string; body: string; data?: Record<string, unknown> },
  ): Promise<void> {
    if (userIds.length === 0) return;

    const deviceTokens = await this.prisma.deviceToken.findMany({
      where: { userId: { in: userIds } },
      select: { token: true },
    });

    const expoTokens = deviceTokens
      .map((t) => t.token)
      .filter(
        (t) =>
          t.startsWith('ExponentPushToken[') || t.startsWith('ExpoPushToken['),
      );

    if (expoTokens.length === 0) return;

    const messages = expoTokens.map((to) => ({
      to,
      sound: 'default',
      title: payload.title,
      body: payload.body,
      data: payload.data ?? {},
    }));

    try {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messages),
        signal: AbortSignal.timeout(5000),
      });

      if (!response.ok) {
        this.logger.warn(`Expo Push API returned HTTP ${response.status}`);
        return;
      }

      const json = (await response.json()) as {
        data?: Array<{ status?: string; details?: { error?: string } }>;
      };
      const invalidTokens: string[] = [];
      json.data?.forEach((ticket, idx) => {
        if (
          ticket.status === 'error' &&
          ticket.details?.error === 'DeviceNotRegistered' &&
          expoTokens[idx]
        ) {
          invalidTokens.push(expoTokens[idx]);
        }
      });

      if (invalidTokens.length > 0) {
        await this.prisma.deviceToken.deleteMany({
          where: { token: { in: invalidTokens } },
        });
      }
    } catch (err) {
      this.logger.warn(
        `Skipping Expo Push send due to network/timeout: ${(err as Error).message}`,
      );
    }
  }
}
