import { Module } from '@nestjs/common';
import { QuickMatchController } from './quick-match.controller';
import { QuickMatchService } from './quick-match.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { ChatModule } from '../chat/chat.module';

@Module({
  imports: [NotificationsModule, ChatModule],
  controllers: [QuickMatchController],
  providers: [QuickMatchService],
  exports: [QuickMatchService],
})
export class QuickMatchModule {}
