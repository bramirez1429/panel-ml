import {
  Body,
  Controller,
  Patch,
  Get,
  Header,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';

import type { SafeUser } from '../../auth/domain/auth.models';
import { AccessTokenGuard } from '../../auth/presentation/access-token.guard';
import { CurrentUser } from '../../auth/presentation/current-user.decorator';
import type {
  TiendanubeProductByMercadolibreResponse,
  TiendanubeProductsCatalogResponse,
  TiendanubeProductResponse,
} from './tiendanube-product.types';
import { TiendanubeProductsCatalogQueryDto } from './tiendanube-products-catalog-query.dto';
import { TiendanubeProductsService } from './tiendanube-products.service';

@Controller('tiendanube/products')
@UseGuards(AccessTokenGuard)
export class TiendanubeProductsController {
  constructor(private readonly productsService: TiendanubeProductsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(
    @CurrentUser() user: SafeUser,
  ): Promise<readonly TiendanubeProductResponse[]> {
    return this.productsService.listByUserId(user.id);
  }

  @Get('catalog')
  @Header('Cache-Control', 'no-store')
  catalog(
    @CurrentUser() user: SafeUser,
    @Query() query: TiendanubeProductsCatalogQueryDto,
  ): Promise<TiendanubeProductsCatalogResponse> {
    return this.productsService.listCatalogByUserId(user.id, query);
  }

  @Get('catalog/:productId')
  @Header('Cache-Control', 'no-store')
  product(@CurrentUser() user: SafeUser, @Param('productId') productId: string) {
    return this.productsService.catalogProduct(user.id, productId);
  }

  @Patch(':productId/variants/:variantId/sku')
  updateSku(
    @CurrentUser() user: SafeUser,
    @Param('productId') productId: string,
    @Param('variantId') variantId: string,
    @Body() body: unknown,
  ) {
    return this.productsService.updateVariantSku(user.id, productId, variantId, body);
  }

  @Get('by-ml/:itemId')
  @Header('Cache-Control', 'no-store')
  byMercadolibreItem(
    @CurrentUser() user: SafeUser,
    @Param('itemId') itemId: string,
    @Query('mlVariationId') mlVariationId?: string,
  ): Promise<TiendanubeProductByMercadolibreResponse> {
    return this.productsService.getByMercadolibreItem(
      user.id,
      itemId,
      mlVariationId,
    );
  }
}
