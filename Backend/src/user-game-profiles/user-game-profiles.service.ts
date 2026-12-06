import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CreateUserGameProfileDto } from './dto/create-user-game-profile.dto.js';
import { UpdateUserGameProfileDto } from './dto/update-user-game-profile.dto.js';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UserGameProfilesService {
  private readonly storageBaseUrl: string;

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
    this.storageBaseUrl = `${supabaseUrl}/storage/v1/object/public/game-assets`;
  }

  private transformGameUrls<
    T extends { iconUrl?: string | null; bannerUrl?: string | null },
  >(game: T | null) {
    if (!game) return game;

    const transform = (path: string | null | undefined) => {
      if (!path) return path ?? null;
      if (path.startsWith('http')) return path;
      return `${this.storageBaseUrl}/${path}`;
    };

    return {
      ...game,
      iconUrl: transform(game.iconUrl),
      ...(game.bannerUrl !== undefined
        ? { bannerUrl: transform(game.bannerUrl) }
        : {}),
    };
  }

  private normalizeRoles(roles?: string[]): string[] | undefined {
    if (roles === undefined) return undefined;
    const seen = new Set<string>();
    const result: string[] = [];
    for (const raw of roles) {
      const cleaned = raw.trim();
      if (cleaned && !seen.has(cleaned)) {
        seen.add(cleaned);
        result.push(cleaned);
      }
    }
    return result;
  }

  private validateRankAndRoles(
    _game: { name: string; availableRanks: string[]; availableRoles: string[] },
    _rank?: string,
    _roles?: string[],
  ) {
    // Allow free-text ranks and roles per game while keeping game presets as UI suggestions
    void _game;
    void _rank;
    void _roles;
  }

  async create(userId: string, dto: CreateUserGameProfileDto) {
    const game = await this.prisma.game.findUnique({
      where: { id: dto.gameId },
      select: {
        id: true,
        name: true,
        iconUrl: true,
        availableRanks: true,
        availableRoles: true,
      },
    });
    if (!game) {
      throw new NotFoundException('Game not found');
    }

    const existing = await this.prisma.userGameProfile.findUnique({
      where: { userId_gameId: { userId, gameId: dto.gameId } },
    });
    if (existing) {
      throw new ConflictException('You already have a profile for this game');
    }

    const cleanedRank = dto.rank?.trim() || null;
    const cleanedRoles = this.normalizeRoles(dto.roles) ?? [];
    const cleanedProof = dto.proofImageUrl?.trim() || null;

    this.validateRankAndRoles(game, cleanedRank ?? undefined, cleanedRoles);

    const profile = await this.prisma.userGameProfile.create({
      data: {
        userId,
        gameId: dto.gameId,
        ingameName: dto.ingameName?.trim() || null,
        rank: cleanedRank,
        roles: cleanedRoles,
        proofImageUrl: cleanedProof,
      },
      include: {
        game: {
          select: {
            id: true,
            name: true,
            iconUrl: true,
            bannerUrl: true,
            availableRanks: true,
            availableRoles: true,
          },
        },
      },
    });

    return {
      ...profile,
      game: this.transformGameUrls(profile.game),
    };
  }

  async update(userId: string, id: string, dto: UpdateUserGameProfileDto) {
    const existing = await this.prisma.userGameProfile.findUnique({
      where: { id },
      include: {
        game: {
          select: {
            id: true,
            name: true,
            iconUrl: true,
            bannerUrl: true,
            availableRanks: true,
            availableRoles: true,
          },
        },
      },
    });
    if (!existing) {
      throw new NotFoundException('User game profile not found');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException('You can only update your own profile');
    }

    const cleanedRank =
      dto.rank !== undefined ? dto.rank.trim() || null : undefined;
    const cleanedRoles = this.normalizeRoles(dto.roles);
    const cleanedProof =
      dto.proofImageUrl !== undefined
        ? dto.proofImageUrl.trim() || null
        : undefined;

    this.validateRankAndRoles(
      existing.game,
      cleanedRank ?? undefined,
      cleanedRoles,
    );

    const updated = await this.prisma.userGameProfile.update({
      where: { id },
      data: {
        ...(dto.ingameName !== undefined
          ? { ingameName: dto.ingameName.trim() || null }
          : {}),
        ...(cleanedRank !== undefined ? { rank: cleanedRank } : {}),
        ...(cleanedRoles !== undefined ? { roles: cleanedRoles } : {}),
        ...(cleanedProof !== undefined ? { proofImageUrl: cleanedProof } : {}),
      },
      include: {
        game: {
          select: {
            id: true,
            name: true,
            iconUrl: true,
            bannerUrl: true,
            availableRanks: true,
            availableRoles: true,
          },
        },
      },
    });

    return {
      ...updated,
      game: this.transformGameUrls(updated.game),
    };
  }

  async findAllByMe(userId: string) {
    const profiles = await this.prisma.userGameProfile.findMany({
      where: { userId },
      include: {
        game: {
          select: {
            id: true,
            name: true,
            iconUrl: true,
            bannerUrl: true,
            availableRanks: true,
            availableRoles: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return profiles.map((p) => ({
      ...p,
      game: this.transformGameUrls(p.game),
    }));
  }

  async findByUser(userId: string) {
    const profiles = await this.prisma.userGameProfile.findMany({
      where: { userId },
      select: {
        id: true,
        userId: true,
        gameId: true,
        ingameName: true,
        rank: true,
        roles: true,
        proofImageUrl: true,
        updatedAt: true,
        game: {
          select: {
            id: true,
            name: true,
            iconUrl: true,
            bannerUrl: true,
            availableRanks: true,
            availableRoles: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return profiles.map((p) => ({
      ...p,
      game: this.transformGameUrls(p.game),
    }));
  }

  async findOne(id: string) {
    const profile = await this.prisma.userGameProfile.findUnique({
      where: { id },
      include: {
        game: {
          select: {
            id: true,
            name: true,
            iconUrl: true,
            bannerUrl: true,
            availableRanks: true,
            availableRoles: true,
          },
        },
      },
    });
    if (!profile) {
      throw new NotFoundException('User game profile not found');
    }
    return {
      ...profile,
      game: this.transformGameUrls(profile.game),
    };
  }

  async remove(userId: string, id: string) {
    const profile = await this.findOne(id);

    if (profile.userId !== userId) {
      throw new ForbiddenException('You can only delete your own profile');
    }

    return this.prisma.userGameProfile.delete({
      where: { id },
    });
  }
}
