import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString } from 'class-validator';

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export class LeaderboardQueryDto {
  @ApiPropertyOptional({
    description: 'Khoảng thời gian: week (tuần) | month (tháng) | all (tất cả)',
    enum: ['week', 'month', 'all'],
    default: 'all',
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  period?: 'week' | 'month' | 'all' = 'all';

  @ApiPropertyOptional({ description: 'Lọc theo game ID' })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  gameId?: string;
}
