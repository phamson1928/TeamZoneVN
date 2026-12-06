import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class UpdateUserGameProfileDto {
  @ApiPropertyOptional({ example: 'ProGamer#VN1', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  ingameName?: string;

  @ApiPropertyOptional({ example: 'Tinh Anh', maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  rank?: string;

  @ApiPropertyOptional({ type: [String], example: ['AD', 'SP'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  roles?: string[];

  @ApiPropertyOptional({
    example:
      'https://example.supabase.co/storage/v1/object/public/game-assets/rank-proofs/abc.png',
  })
  @IsOptional()
  @ValidateIf((_o, value) => value !== null && value !== '')
  @IsUrl({ require_tld: false })
  proofImageUrl?: string;
}
