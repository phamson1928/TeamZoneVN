import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GroupsService } from '../groups/groups.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ChatGateway } from '../chat/chat.gateway';
import { NotificationType } from '@prisma/client';

@Injectable()
export class JoinRequestsService {
  constructor(
    private prisma: PrismaService,
    private groupsService: GroupsService,
    private notificationsService: NotificationsService,
    private chatGateway: ChatGateway,
  ) {}

  async sendJoinRequest(userId: string, zoneId: string) {
    const checkZone = await this.prisma.zone.findUnique({
      where: { id: zoneId },
      include: {
        group: {
          select: {
            members: {
              select: { userId: true },
            },
          },
        },
        joinRequests: {
          where: { status: 'APPROVED' },
          select: { id: true },
        },
      },
    });
    if (!checkZone) {
      throw new NotFoundException('Zone không tồn tại');
    }
    const maxPlayers = checkZone.requiredPlayers + 1;
    const currentPlayers = checkZone.group
      ? checkZone.group.members.length
      : checkZone.joinRequests.length + 1;

    if (currentPlayers >= maxPlayers) {
      if (checkZone.status === 'OPEN') {
        await this.prisma.zone.update({
          where: { id: zoneId },
          data: { status: 'FULL' },
        });
      }
      throw new BadRequestException(
        'Zone đã đầy, không thể gửi yêu cầu tham gia',
      );
    }

    if (checkZone.status !== 'OPEN') {
      throw new BadRequestException('Zone không còn mở để nhận yêu cầu');
    }
    if (checkZone.ownerId === userId) {
      throw new BadRequestException(
        'Bạn không thể gửi yêu cầu tham gia zone của chính mình',
      );
    }

    // Kiểm tra chặn (Blocking)
    const block = await this.prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: checkZone.ownerId, blockedId: userId },
          { blockerId: userId, blockedId: checkZone.ownerId },
        ],
      },
    });
    if (block) {
      throw new BadRequestException(
        'Không thể gửi yêu cầu tham gia do bị chặn',
      );
    }

    const existingRequest = await this.prisma.zoneJoinRequest.findFirst({
      where: {
        userId,
        zoneId,
      },
    });
    if (existingRequest) {
      throw new BadRequestException('Bạn đã gửi yêu cầu tham gia trước đó');
    }

    // Auto-approve: tự động chấp nhận + trigger tạo group nếu đủ người
    if (checkZone.autoApprove) {
      const request = await this.prisma.zoneJoinRequest.create({
        data: {
          userId,
          zoneId,
          status: 'APPROVED',
        },
      });

      const group = await this.groupsService.syncGroupFromZone(zoneId);

      // Gửi notification cho user biết họ được chấp nhận tự động
      await this.notificationsService.create(userId, {
        type: NotificationType.REQUEST_APPROVED,
        title: 'Yêu cầu tham gia đã được chấp nhận tự động',
        data: { zoneId, requestId: request.id, groupId: group?.id },
      });

      this.chatGateway.emitZonesChanged({ action: 'join_changed', zoneId });
      return { message: 'Bạn đã được tự động chấp nhận vào zone' };
    }

    const request = await this.prisma.zoneJoinRequest.create({
      data: {
        userId,
        zoneId,
        status: 'PENDING',
      },
    });
    await this.notificationsService.create(checkZone.ownerId, {
      type: NotificationType.JOIN_REQUEST,
      title: 'Có request mới',
      data: { zoneId, requestId: request.id },
    });
    this.chatGateway.emitZoneRequestsChanged(checkZone.ownerId, { zoneId });
    return { message: 'Yêu cầu tham gia đã được gửi' };
  }

  async getJoinRequests(ownerId: string, zoneId: string) {
    const zone = await this.prisma.zone.findFirst({
      where: { id: zoneId, ownerId },
    });
    if (!zone) {
      throw new NotFoundException(
        'Zone không tồn tại hoặc bạn không có quyền xem',
      );
    }
    const requests = await this.prisma.zoneJoinRequest.findMany({
      where: { zoneId, status: 'PENDING' },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
      },
    });
    return requests;
  }

  async handleJoinRequest(
    ownerId: string,
    zoneId: string,
    requestId: string,
    action: 'APPROVED' | 'REJECTED',
  ) {
    const request = await this.prisma.zoneJoinRequest.findUnique({
      where: { id: requestId },
      include: {
        zone: true,
      },
    });
    if (!request) {
      throw new NotFoundException('Yêu cầu tham gia không tồn tại');
    }

    if (request.zoneId !== zoneId) {
      throw new BadRequestException('Yêu cầu không thuộc về zone này');
    }

    if (request.zone.ownerId !== ownerId) {
      throw new ForbiddenException('Bạn không có quyền xử lý yêu cầu này');
    }
    if (request.status !== 'PENDING') {
      throw new BadRequestException('Yêu cầu đã được xử lý trước đó');
    }
    await this.prisma.zoneJoinRequest.update({
      where: { id: requestId },
      data: { status: action },
    });

    let groupId: string | undefined;
    if (action === 'APPROVED') {
      const group = await this.groupsService.syncGroupFromZone(request.zoneId);
      groupId = group?.id;
    }

    await this.notificationsService.create(request.userId, {
      type:
        action === 'APPROVED'
          ? NotificationType.REQUEST_APPROVED
          : NotificationType.REQUEST_REJECTED,
      title:
        action === 'APPROVED'
          ? 'Request đã được chấp nhận'
          : 'Request đã bị từ chối',
      data: { zoneId: request.zoneId, requestId, groupId, status: action },
    });

    this.chatGateway.emitZoneRequestsChanged(ownerId, {
      zoneId: request.zoneId,
    });
    if (action === 'APPROVED') {
      this.chatGateway.emitZonesChanged({
        action: 'join_changed',
        zoneId: request.zoneId,
      });
    }

    return {
      message: `Yêu cầu đã được ${action === 'APPROVED' ? 'phê duyệt' : 'từ chối'}`,
    };
  }

  async cancelJoinRequest(userId: string, zoneId: string) {
    const request = await this.prisma.zoneJoinRequest.findFirst({
      where: {
        userId,
        zoneId,
        status: 'PENDING',
      },
      include: {
        zone: { select: { ownerId: true } },
      },
    });
    if (!request) {
      throw new NotFoundException(
        'Không tìm thấy yêu cầu tham gia đang chờ xử lý',
      );
    }
    await this.prisma.zoneJoinRequest.delete({
      where: { id: request.id },
    });
    this.chatGateway.emitZoneRequestsChanged(request.zone.ownerId, { zoneId });
    return { message: 'Yêu cầu tham gia đã được hủy' };
  }

  async getUserJoinRequests(userId: string) {
    const requests = await this.prisma.zoneJoinRequest.findMany({
      where: { userId },
      include: {
        zone: true,
      },
    });
    return requests;
  }

  async getJoinRequestForUser(userId: string, zoneId: string) {
    const request = await this.prisma.zoneJoinRequest.findMany({
      where: { userId, zoneId },
    });
    return request;
  }
}
