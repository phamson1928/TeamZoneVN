import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { FilesService } from './files.service';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard, RolesGuard, Roles } from '../common/index.js';

@ApiTags('Files')
@Controller('files')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('upload/game-icon')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Tải lên biểu tượng game' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  async uploadGameIcon(@UploadedFile() file: Express.Multer.File) {
    return this.filesService.uploadFile(file, 'game-assets', 'icons');
  }

  @Post('upload/game-banner')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Tải lên banner game' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  async uploadGameBanner(@UploadedFile() file: Express.Multer.File) {
    return this.filesService.uploadFile(file, 'game-assets', 'banners');
  }

  @Post('upload/avatar')
  @ApiOperation({ summary: 'Tải lên ảnh đại diện' })
  @Roles('USER', 'ADMIN')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  async uploadAvatar(@UploadedFile() file: Express.Multer.File) {
    return this.filesService.uploadFile(file, 'game-assets', 'avatars');
  }

  @Post('upload/rank-proof')
  @ApiOperation({ summary: 'Tải lên ảnh chụp hồ sơ game để xác thực Rank' })
  @Roles('USER', 'ADMIN')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    }),
  )
  async uploadRankProof(@UploadedFile() file: Express.Multer.File) {
    return this.filesService.uploadFile(file, 'game-assets', 'rank-proofs');
  }
}
