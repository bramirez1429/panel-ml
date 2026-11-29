import { BadGatewayException, ForbiddenException, Injectable, Logger, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import {
  MercadolibreApiService,
  type MercadolibreApiRequestOptions,
} from '../../shared/mercadolibre-api.service';
import type { MercadoLibreRequestKind } from '../../shared/mercadolibre.types';

import { MlItem } from './items.types';
import { parseMultiget } from '../../publications/sync/publication-source.helpers';

@Injectable()
export class ItemsService {
  private readonly logger = new Logger(ItemsService.name);
  constructor(private readonly apiService: MercadolibreApiService) {}

  /** Trae un MLA directamente desde Mercado Libre. */
  getOne(
    itemId: string,
    accessToken: string,
    kind?: MercadoLibreRequestKind,
    options?: MercadolibreApiRequestOptions,
  ): Promise<MlItem> {
    return this.apiService.get<MlItem>(
      `/items/${itemId}`,
      accessToken,
      kind,
      options,
    );
  }

  /** Trae un MLA incluyendo atributos internos de las variaciones. */
  getOneWithAttributes(itemId: string, accessToken: string): Promise<MlItem> {
    return this.apiService.get<MlItem>(
      `/items/${itemId}?include_attributes=all`,
      accessToken,
    );
  }

  /** Trae varios MLA en lotes de máximo 20. */
  async getMany(itemIds: string[], accessToken: string): Promise<MlItem[]> {
    const result: MlItem[] = [];

    const unique = [...new Set(itemIds)];
    for (let i = 0; i < unique.length; i += 20) {
      const batch = unique.slice(i, i + 20);

      const items = await this.getBatch(batch, accessToken);

      result.push(...items);
    }

    return result;
  }

  /** Ejecuta un Multiget de hasta 20 MLA. */
  private async getBatch(
    itemIds: string[],
    accessToken: string,
  ): Promise<MlItem[]> {
    if (!itemIds.length) {
      return [];
    }

    const query = new URLSearchParams({ ids: itemIds.join(',') });
    const response = await this.apiService.get<unknown>(
      `/items/bulk?${query.toString()}`,
      accessToken,
    );
    const parsed = parseMultiget(itemIds, response);
    this.logger.log(`direct_bulk requested=${itemIds.length} success=${parsed.publications.length} fallback=${parsed.fallbackItemIds.length} errors=${JSON.stringify(parsed.diagnostics.realHttpStatuses)}`);
    // No presentar errores de autorización o de disponibilidad como resultados vacíos.
    for (const error of parsed.errors) {
      if (error.status === 401) throw new UnauthorizedException('Mercado Libre rechazó el acceso');
      if (error.status === 403) throw new ForbiddenException('Mercado Libre rechazó el acceso a una publicación');
      if (error.status === 429) throw new ServiceUnavailableException('Mercado Libre limitó las consultas');
      if (error.status !== 404 && error.status !== 410) throw new BadGatewayException('Mercado Libre no completó la consulta de publicaciones');
    }
    const byId = new Map<string, MlItem>();
    for (const item of parsed.publications) {
      if (typeof item.id === 'string') byId.set(item.id, item as MlItem);
    }
    // Solo recuperar respuestas incompletas o no interpretables; no eludir rechazos HTTP.
    for (let i = 0; i < parsed.fallbackItemIds.length; i += 4) {
      const recovered = await Promise.all(parsed.fallbackItemIds.slice(i, i + 4).map(async itemId => {
        const item = await this.getOne(itemId, accessToken, 'itemLookup');
        if (!item || item.id !== itemId) throw new BadGatewayException('Respuesta de publicación inválida');
        return item;
      }));
      for (const item of recovered) byId.set(item.id, item);
    }
    return itemIds.flatMap(id => {
      const item = byId.get(id);
      return item ? [item] : [];
    });
  }
}
