import { ApiProperty } from '@nestjs/swagger';
import { ReputationTag } from '@prisma/client';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsUUID,
} from 'class-validator';

export class CreateTeammateReviewDto {
  @ApiProperty({ example: 'target-user-uuid' })
  @IsUUID()
  targetUserId!: string;

  @ApiProperty({
    enum: ReputationTag,
    isArray: true,
    example: [ReputationTag.PUNCTUAL, ReputationTag.FRIENDLY],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @IsEnum(ReputationTag, { each: true })
  tags!: ReputationTag[];
}
