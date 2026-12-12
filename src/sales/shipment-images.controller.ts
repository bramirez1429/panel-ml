import { BadRequestException, Controller, Get, Header, NotFoundException, Query, UseGuards } from '@nestjs/common';
import type { SafeUser } from '../auth/domain/auth.models';
import { AccessTokenGuard } from '../auth/presentation/access-token.guard';
import { CurrentUser } from '../auth/presentation/current-user.decorator';
import { MercadolibreTokenService } from '../mercadolibre/auth/mercadolibre-token.service';
import { MercadolibreApiService } from '../mercadolibre/shared/mercadolibre-api.service';
import { isObject } from './variant-normalization';
import { shipmentImageCandidates } from './shipment-images';

@Controller('sales/shipments/image')
@UseGuards(AccessTokenGuard)
export class ShipmentImagesController {
  constructor(private readonly tokens: MercadolibreTokenService, private readonly api: MercadolibreApiService) {}

  /** Busca una publicación del vendedor autenticado y devuelve solo URLs de imágenes. */
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async lookup(@CurrentUser() user: SafeUser, @Query('itemId') itemId?: string, @Query('variationId') variationId?: string) {
    if (typeof itemId !== 'string' || !/^MLA\d{1,20}$/.test(itemId) ||
      (variationId !== undefined && (typeof variationId !== 'string' || !/^\d{1,25}$/.test(variationId)))) {
      throw new BadRequestException('Publicación inválida');
    }
    return this.tokens.executeWithValidAccessToken(user.id, async ({ connection, accessToken }) => {
      const raw = await this.api.get<unknown>('/items/' + itemId, accessToken, 'itemLookup', { timeoutMs: 6500 });
      if (!isObject(raw) || String(raw.id) !== itemId || String(raw.seller_id) !== String(connection.seller_id)) {
        throw new NotFoundException('Publicación no disponible para esta cuenta');
      }
      return { images: shipmentImageCandidates(raw, variationId ?? null) };
    });
  }
}
