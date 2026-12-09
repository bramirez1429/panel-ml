import { Body, Controller, Get, Header, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import type { SafeUser } from '../auth/domain/auth.models';
import { CurrentUser } from '../auth/presentation/current-user.decorator';
import { AccessTokenGuard } from '../auth/presentation/access-token.guard';
import { LiveOrderDto, UpdateLiveOrderDto } from './live-order.dto';
import { TikTokLiveService } from './tiktok-live.service';

@Controller('tiktok-live/orders')
@UseGuards(AccessTokenGuard)
export class TikTokLiveController {
  constructor(private readonly orders: TikTokLiveService) {}

  @Get()
  @Header('Cache-Control', 'no-store, private')
  list(@CurrentUser() user: SafeUser) {
    return this.orders.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: SafeUser, @Body() input: LiveOrderDto) {
    return this.orders.create(user.id, input);
  }

  @Patch(':id')
  update(@CurrentUser() user: SafeUser, @Param('id', ParseIntPipe) id: number, @Body() input: UpdateLiveOrderDto) {
    return this.orders.update(user.id, id, input);
  }
}
