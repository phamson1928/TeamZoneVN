import {
  IsOptional,
  IsString,
  IsEnum,
  IsInt,
  Min,
  IsUUID,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Platform, ZoneStatus } from '@prisma/client';

export enum ZoneSortBy {
  NEWEST = 'newest',
  OLDEST = 'oldest',
  PLAYERS_ASC = 'players_asc',
  PLAYERS_DESC = 'players_desc',
}

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export class SearchZonesDto {
  @ApiPropertyOptional({
    description: 'Tìm theo tiêu đề, mô tả, game hoặc rank',
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  q?: string;

  @ApiPropertyOptional({ enum: Platform, description: 'Lọc theo nền tảng' })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsEnum(Platform)
  platform?: Platform;

  @ApiPropertyOptional({ description: 'Lọc theo ID Game (UUID)' })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID()
  gameId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo mức Rank mục tiêu' })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  targetRank?: string;

  @ApiPropertyOptional({ description: 'Lọc theo vị trí (Role) đang cần' })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  role?: string;

  @ApiPropertyOptional({
    enum: ZoneStatus,
    description: 'Lọc theo trạng thái phòng (OPEN / FULL)',
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsEnum(ZoneStatus)
  status?: ZoneStatus;

  @ApiPropertyOptional({
    enum: ZoneSortBy,
    default: ZoneSortBy.NEWEST,
    description: 'Sắp xếp',
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsEnum(ZoneSortBy)
  sortBy?: ZoneSortBy = ZoneSortBy.NEWEST;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;
}
