import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SupabaseService } from '../database/supabase.service';
import { WorkspaceModule } from '../workspaces/workspace.module';
import { TikTokLiveController } from './tiktok-live.controller';
import { TikTokLiveService } from './tiktok-live.service';

@Module({
  imports: [AuthModule, WorkspaceModule],
  controllers: [TikTokLiveController],
  providers: [SupabaseService, TikTokLiveService],
})
export class TikTokLiveModule {}
