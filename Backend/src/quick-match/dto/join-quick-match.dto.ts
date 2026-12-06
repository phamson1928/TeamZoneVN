import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class JoinQuickMatchDto {
  @ApiProperty({ example: 'game-uuid-here' })
  @IsUUID()
  @IsNotEmpty()
  gameId!: string;

  @ApiProperty({
    example: 5,
    description: 'Tổng số người trong đội cần ghép (từ 2 đến 10)',
    minimum: 2,
    maximum: 10,
  })
  @IsInt()
  @Min(2)
  @Max(10)
  requiredPlayers!: number;

  @ApiPropertyOptional({ example: 'Kim Cương', maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  rank?: string;

  @ApiPropertyOptional({ example: 'Support', maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  role?: string;
}
