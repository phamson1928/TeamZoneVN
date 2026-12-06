import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsOptional,
  IsBoolean,
  IsArray,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Platform } from '@prisma/client';

export class CreateGameDto {
  @IsString()
  @IsNotEmpty()
  name: string = '';

  @IsOptional()
  @IsString()
  iconUrl?: string;

  @IsOptional()
  @IsString()
  bannerUrl?: string;

  @IsOptional()
  @IsArray()
  @IsEnum(Platform, { each: true })
  platforms?: Platform[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    type: [String],
    example: ['Sắt', 'Đồng', 'Bạc', 'Vàng', 'Bạch Kim', 'Kim Cương', 'Cao Thủ'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  availableRanks?: string[];

  @ApiPropertyOptional({
    type: [String],
    example: ['Top', 'Rừng', 'Mid', 'AD', 'Support'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  availableRoles?: string[];
}
