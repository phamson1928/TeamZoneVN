import { Body, Controller, Delete, Get, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, JwtAuthGuard } from '../common/index.js';
import { JoinQuickMatchDto } from './dto/join-quick-match.dto';
import { QuickMatchService } from './quick-match.service';

@ApiTags('Quick Match')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('quick-match')
export class QuickMatchController {
  constructor(private readonly quickMatchService: QuickMatchService) {}

  @Post('join')
  @ApiOperation({ summary: 'Tham gia hàng đợi ghép đội tự động (Quick Match)' })
  @ApiResponse({
    status: 201,
    description: 'Đã vào hàng đợi hoặc đã ghép xong',
  })
  joinQueue(
    @CurrentUser('sub') userId: string,
    @Body() dto: JoinQuickMatchDto,
  ) {
    return this.quickMatchService.joinQueue(userId, dto);
  }

  @Delete('leave')
  @ApiOperation({ summary: 'Rời khỏi hàng đợi Quick Match' })
  @ApiResponse({ status: 200, description: 'Đã rời hàng đợi' })
  leaveQueue(@CurrentUser('sub') userId: string) {
    return this.quickMatchService.leaveQueue(userId);
  }

  @Get('status')
  @ApiOperation({ summary: 'Kiểm tra trạng thái Quick Match hiện tại' })
  @ApiResponse({ status: 200, description: 'Trạng thái hàng đợi' })
  getStatus(@CurrentUser('sub') userId: string) {
    return this.quickMatchService.getStatus(userId);
  }
}
