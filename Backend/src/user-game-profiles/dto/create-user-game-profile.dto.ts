import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CreateUserGameProfileDto {
  @ApiProperty({ example: 'game-uuid-here', description: 'ID của game' })
  @IsUUID()
  @IsNotEmpty()
  gameId!: string;

  @ApiPropertyOptional({ example: 'ProGamer#VN1', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  ingameName?: string;

  @ApiPropertyOptional({ example: 'Kim Cương', maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  rank?: string;

  @ApiPropertyOptional({ type: [String], example: ['Rừng', 'Mid'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  roles?: string[];

  @ApiPropertyOptional({
    example:
      'https://example.supabase.co/storage/v1/object/public/game-assets/rank-proofs/abc.png',
    description: 'URL ảnh chụp màn hình hồ sơ game để xác thực Rank',
  })
  @IsOptional()
  @IsUrl({ require_tld: false })
  proofImageUrl?: string;
}
