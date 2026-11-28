import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  Injectable,
  HttpException,
  Logger,
} from '@nestjs/common';

import { MercadolibreTokenService } from '../../auth/mercadolibre-token.service';
import { MercadolibreApiService } from '../../shared/mercadolibre-api.service';

import { ItemsService } from '../items/items.service';
import { PublicationsSearchService } from '../publications/publications-search.service';
import { FamiliesMapper } from './families.mapper';

import { MlItem } from '../items/items.types';
import { MlFamilyResponse } from './families-ml.types';

@Injectable()
export class FamiliesService {
  private readonly logger = new Logger(FamiliesService.name);
  constructor(
    private readonly tokenService: MercadolibreTokenService,
    private readonly apiService: MercadolibreApiService,
    private readonly searchService: PublicationsSearchService,
    private readonly itemsService: ItemsService,
  ) {}

  /** Devuelve una familia agrupada para el listado. */
  async getSummary(userId: string, familyId: string) {
    const { family, items } = await this.loadFamily(userId, familyId);

    return FamiliesMapper.toSummary(family, items);
  }

  /** Devuelve sólo agregados para el listado de Publicaciones. */
  async getListingSummary(userId: string, familyId: string) {
    const { family, items } = await this.loadFamily(userId, familyId);

    return FamiliesMapper.toListingSummary(family, items);
  }

  /** Devuelve familia + todos sus MLA para otros servicios. */
  async getFamilyItems(userId: string, familyId: string) {
    return this.loadFamily(userId, familyId);
  }

  /** Resuelve family_id → MLAU → MLA. */
  private async loadFamily(
    userId: string,
    familyId: string,
  ): Promise<{
    family: MlFamilyResponse;
    items: MlItem[];
    itemIds: string[];
    accessToken: string;
  }> {
    this.validateFamilyId(familyId);

    return this.tokenService.executeWithValidAccessToken(
      userId,
      async ({ connection, accessToken }) => {
        // 1. family_id → MLAU.
        const family = await this.fetchFamily(familyId, connection.seller_id, accessToken);

        this.validateSeller(family, connection.seller_id);

        // 2. MLAU → MLA.
        const itemIds = await this.step('seller_items_search', () => this.searchService.searchByUserProductIds(
          connection.seller_id, family.user_products_ids, accessToken,
        ));

        // 3. Obtenemos todos los MLA completos.
        const items = await this.step('items_multiget', () => this.itemsService.getMany(itemIds, accessToken));
        if (items.some(item => String(item.seller_id) !== String(connection.seller_id))) {
          throw new ForbiddenException('Una publicación no pertenece al seller conectado');
        }

        return {
          family,
          items,
          itemIds,
          accessToken,
        };
      },
    );
  }

  /** Ambas rutas están documentadas. El fallback nunca omite la propiedad del vendedor. */
  private async fetchFamily(familyId: string, sellerId: string | number, accessToken: string): Promise<MlFamilyResponse> {
    let family: MlFamilyResponse;
    try {
      family = await this.step('family_site', () => this.apiService.get<MlFamilyResponse>(
        `/sites/MLA/user-products-families/${familyId}`, accessToken,
      ));
    } catch (error) {
      if (!(error instanceof ForbiddenException)) throw error;
      const metadata = await this.step('family_metadata', () => this.apiService.get<{
        family_id: string | number; user_id: string | number; domain_id: string;
      }>(`/user-products-families/${familyId}`, accessToken));
      if (!metadata || String(metadata.family_id) !== familyId ||
          typeof metadata.domain_id !== 'string' || !metadata.domain_id.startsWith('MLA-')) {
        throw new BadGatewayException('Respuesta de familia inválida');
      }
      if (String(metadata.user_id) !== String(sellerId)) {
        throw new ForbiddenException('La familia no pertenece al seller conectado');
      }
      const variants = await this.step('family_variants', () => this.apiService.get<{
        family_id: string | number; user_products_ids: string[];
      }>(`/user-products-families/${familyId}/user-products`, accessToken));
      if (!variants || String(variants.family_id) !== familyId) {
        throw new BadGatewayException('Respuesta de variantes de familia inválida');
      }
      family = { family_id: metadata.family_id, site_id: 'MLA',
        user_id: metadata.user_id, user_products_ids: variants.user_products_ids };
    }
    if (!family || String(family.family_id) !== familyId || family.site_id !== 'MLA' ||
        !Array.isArray(family.user_products_ids) ||
        family.user_products_ids.some(id => typeof id !== 'string' || !/^MLAU\d+$/.test(id))) {
      throw new BadGatewayException('Respuesta de familia inválida');
    }
    return { ...family, user_products_ids: [...new Set(family.user_products_ids)] };
  }

  private async step<T>(stage: string, operation: () => Promise<T>): Promise<T> {
    try { return await operation(); }
    catch (error) {
      const status = error instanceof HttpException ? error.getStatus() : 'unknown';
      this.logger.warn(`family_lookup stage=${stage} status=${status}`);
      throw error;
    }
  }

  private validateFamilyId(familyId: string): void {
    if (!/^\d+$/.test(familyId)) {
      throw new BadRequestException('familyId inválido');
    }
  }

  private validateSeller(
    family: MlFamilyResponse,
    sellerId: string | number,
  ): void {
    if (String(family.user_id) !== String(sellerId)) {
      throw new ForbiddenException(
        'La familia no pertenece al seller conectado',
      );
    }
  }
}
