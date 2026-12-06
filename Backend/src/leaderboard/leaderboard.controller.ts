import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { LeaderboardService } from './leaderboard.service';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Public } from 'src/common/decorators/public.decorator';
import { LeaderboardQueryDto } from './dto/leaderboard-query.dto';
import { CreateTeammateReviewDto } from './dto/create-teammate-review.dto';

@ApiTags('Leaderboard & Reputation')
@ApiBearerAuth('access-token')
@Controller()
export class LeaderboardController {
  constructor(private readonly leaderboardService: LeaderboardService) {}

  @ApiOperation({ summary: 'Like một user' })
  @ApiParam({ name: 'id', description: 'ID người dùng' })
  @ApiResponse({ status: 200, description: 'Đã thích người dùng' })
  @Post('users/:id/like')
  likeUser(@CurrentUser('sub') likerId: string, @Param('id') userId: string) {
    return this.leaderboardService.likeUser(likerId, userId);
  }

  @ApiOperation({ summary: 'Bỏ like một user' })
  @ApiParam({ name: 'id', description: 'ID người dùng' })
  @ApiResponse({ status: 200, description: 'Đã bỏ thích người dùng' })
  @Delete('users/:id/like')
  unlikeUser(@CurrentUser('sub') likerId: string, @Param('id') userId: string) {
    return this.leaderboardService.unlikeUser(likerId, userId);
  }

  @ApiOperation({ summary: 'Xem số lượt thích và trạng thái của người dùng' })
  @ApiResponse({ status: 200, description: 'Thông tin lượt thích' })
  @Get('users/:id/likes')
  getUserLikes(
    @CurrentUser('sub') requesterId: string,
    @Param('id') userId: string,
  ) {
    return this.leaderboardService.getUserLikeCount(userId, requesterId);
  }

  @Public()
  @ApiOperation({ summary: 'Bảng xếp hạng top users theo số like' })
  @ApiResponse({ status: 200, description: 'Bảng xếp hạng' })
  @Get('leaderboard/users')
  getLeaderboard(@Query() query: LeaderboardQueryDto) {
    return this.leaderboardService.getLeaderboard(query);
  }

  @ApiOperation({
    summary: 'Đánh giá uy tín đồng đội (chỉ giữa các thành viên chung Group)',
  })
  @ApiParam({ name: 'groupId', description: 'Group ID (UUID)' })
  @ApiResponse({ status: 201, description: 'Đã gửi đánh giá uy tín' })
  @Post('groups/:groupId/reviews')
  createTeammateReview(
    @CurrentUser('sub') reviewerId: string,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Body() dto: CreateTeammateReviewDto,
  ) {
    return this.leaderboardService.createTeammateReview(
      reviewerId,
      groupId,
      dto,
    );
  }

  @ApiOperation({
    summary: 'Danh sách thành viên bạn đã đánh giá trong một Group',
  })
  @ApiParam({ name: 'groupId', description: 'Group ID (UUID)' })
  @Get('groups/:groupId/reviews/me')
  getMyGroupReviews(
    @CurrentUser('sub') reviewerId: string,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ) {
    return this.leaderboardService.getMyGroupReviews(reviewerId, groupId);
  }

  @Public()
  @ApiOperation({
    summary: 'Xem thống kê uy tín từ đồng đội của một người dùng',
  })
  @ApiParam({ name: 'id', description: 'User ID (UUID)' })
  @Get('users/:id/reputation')
  getUserReputation(@Param('id', ParseUUIDPipe) userId: string) {
    return this.leaderboardService.getUserReputation(userId);
  }

  @Public()
  @ApiOperation({
    summary: 'Bảng xếp hạng uy tín dựa trên đánh giá của đồng đội cùng Group',
  })
  @Get('leaderboard/reputation')
  getReputationLeaderboard(@Query() query: LeaderboardQueryDto) {
    return this.leaderboardService.getReputationLeaderboard(query);
  }
}
