import { Body, Controller, Get, Header, Param, ParseIntPipe, Patch, UseGuards } from '@nestjs/common';
import { IsInt, IsNumber, Max, Min } from 'class-validator';
import type { SafeUser } from '../auth/domain/auth.models';
import { CurrentUser } from '../auth/presentation/current-user.decorator';
import { AccessTokenGuard } from '../auth/presentation/access-token.guard';
import { FlexShippingPricesService } from './flex-shipping-prices.service';

export class UpdateFlexPriceDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(999999999)
  amount!: number;
  @IsInt() @Min(0) @Max(2147483646)
  revision!: number;
}

@Controller('tiktok-live/shipping-prices')
@UseGuards(AccessTokenGuard)
export class FlexShippingPricesController {
  constructor(private readonly prices: FlexShippingPricesService) {}

  @Get()
  @Header('Cache-Control', 'no-store, private')
  list(@CurrentUser() user: SafeUser) {
    return this.prices.list(user.id);
  }

  @Patch(':position')
  update(@CurrentUser() user: SafeUser, @Param('position', ParseIntPipe) position: number, @Body() input: UpdateFlexPriceDto) {
    return this.prices.update(user.id, position, input.amount, input.revision);
  }
}
