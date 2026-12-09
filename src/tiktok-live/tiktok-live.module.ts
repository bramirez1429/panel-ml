import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SupabaseService } from '../database/supabase.service';
import { WorkspaceModule } from '../workspaces/workspace.module';
import { TikTokLiveController } from './tiktok-live.controller';
import { FlexShippingPricesController } from './flex-shipping-prices.controller';
import { FlexShippingPricesService } from './flex-shipping-prices.service';
import { TikTokLiveService } from './tiktok-live.service';

@Module({
  imports: [AuthModule, WorkspaceModule],
  controllers: [TikTokLiveController, FlexShippingPricesController],
  providers: [SupabaseService, TikTokLiveService, FlexShippingPricesService],
})
export class TikTokLiveModule {}
