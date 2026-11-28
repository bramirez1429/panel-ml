import { ForbiddenException, NotFoundException } from '@nestjs/common';

import type {
  MercadolibreTokenService,
  MercadoLibreOperationContext,
} from '../../auth/mercadolibre-token.service';
import type { MercadolibreApiService } from '../../shared/mercadolibre-api.service';
import type { ItemsService } from '../items/items.service';
import type { PublicationsSearchService } from '../publications/publications-search.service';
import { FamiliesService } from './families.service';

const USER_ID = '11111111-1111-4111-8111-111111111111';

describe('FamiliesService', () => {
  it('resuelve todos los MLA de la familia con un token y un multiget', async () => {
    const context = createService();
    context.api.get.mockResolvedValue({
      family_id: '123456789',
      site_id: 'MLA',
      user_id: 42,
      user_products_ids: ['MLAU1', 'MLAU2'],
    });
    context.search.searchByUserProductIds.mockResolvedValue([
      'MLA1',
      'MLA2',
      'MLA3',
    ]);
    context.items.getMany.mockResolvedValue([
      { id: 'MLA1', seller_id: 42 },
      { id: 'MLA2', seller_id: 42 },
      { id: 'MLA3', seller_id: 42 },
    ]);

    const result = await context.service.getFamilyItems(USER_ID, '123456789');

    expect(result.itemIds).toEqual(['MLA1', 'MLA2', 'MLA3']);
    expect(result.items.map(({ id }) => id)).toEqual(['MLA1', 'MLA2', 'MLA3']);
    expect(context.token.executeWithValidAccessToken).toHaveBeenCalledWith(
      USER_ID,
      expect.any(Function),
    );
    expect(context.token.getSharedStoredConnection).not.toHaveBeenCalled();
    expect(context.token.getSharedValidAccessToken).not.toHaveBeenCalled();
    expect(context.api.get).toHaveBeenCalledWith(
      '/sites/MLA/user-products-families/123456789',
      'token',
    );
    expect(context.search.searchByUserProductIds).toHaveBeenCalledWith(
      42,
      ['MLAU1', 'MLAU2'],
      'token',
    );
    expect(context.items.getMany).toHaveBeenCalledTimes(1);
    expect(context.items.getMany).toHaveBeenCalledWith(
      ['MLA1', 'MLA2', 'MLA3'],
      'token',
    );
  });

  it('usa los recursos alternativos oficiales si el recurso por sitio devuelve 403', async () => {
    const context = createService();
    context.api.get.mockRejectedValueOnce(new ForbiddenException())
      .mockResolvedValueOnce({ family_id: 123456789, domain_id: 'MLA-SHIRTS', user_id: 42 })
      .mockResolvedValueOnce({ family_id: 123456789, user_products_ids: ['MLAU1'] });
    context.search.searchByUserProductIds.mockResolvedValue(['MLA1']);
    context.items.getMany.mockResolvedValue([{ id: 'MLA1', seller_id: 42 }]);
    const result = await context.service.getFamilyItems(USER_ID, '123456789');
    expect(result.itemIds).toEqual(['MLA1']);
    expect(context.api.get).toHaveBeenNthCalledWith(2, '/user-products-families/123456789', 'token');
    expect(context.api.get).toHaveBeenNthCalledWith(3, '/user-products-families/123456789/user-products', 'token');
  });

  it('rechaza el fallback si el propietario no es el seller conectado', async () => {
    const context = createService();
    context.api.get.mockRejectedValueOnce(new ForbiddenException())
      .mockResolvedValueOnce({ family_id: 123456789, domain_id: 'MLA-SHIRTS', user_id: 999 });
    await expect(context.service.getFamilyItems(USER_ID, '123456789')).rejects.toThrow(ForbiddenException);
    expect(context.api.get).toHaveBeenCalledTimes(2);
    expect(context.search.searchByUserProductIds).not.toHaveBeenCalled();
  });

  it('rechaza ítems de otro vendedor aunque aparezcan en el multiget', async () => {
    const context = createService();
    context.api.get.mockResolvedValue({ family_id: 123456789, site_id: 'MLA', user_id: 42, user_products_ids: ['MLAU1'] });
    context.search.searchByUserProductIds.mockResolvedValue(['MLA1']);
    context.items.getMany.mockResolvedValue([{ id: 'MLA1', seller_id: 999 }]);
    await expect(context.service.getFamilyItems(USER_ID, '123456789')).rejects.toThrow(ForbiddenException);
  });

  it('propaga family inexistente sin buscar MLA ni items', async () => {
    const context = createService();
    context.api.get.mockRejectedValue(new NotFoundException());

    await expect(
      context.service.getFamilyItems(USER_ID, '999999'),
    ).rejects.toThrow(NotFoundException);
    expect(context.search.searchByUserProductIds).not.toHaveBeenCalled();
    expect(context.items.getMany).not.toHaveBeenCalled();
  });

  it('mantiene Forbidden cuando la familia pertenece a otro seller', async () => {
    const context = createService();
    context.api.get.mockResolvedValue({
      family_id: '123456789',
      site_id: 'MLA',
      user_id: 999,
      user_products_ids: ['MLAU1'],
    });

    await expect(
      context.service.getFamilyItems('another-panel-user', '123456789'),
    ).rejects.toThrow(ForbiddenException);
    expect(context.search.searchByUserProductIds).not.toHaveBeenCalled();
  });
});

function createService() {
  const connection = {
    user_id: USER_ID,
    seller_id: 42,
    nickname: 'SELLER',
    access_token: 'token',
    refresh_token: 'refresh-token',
    expires_at: '2030-01-01T00:00:00.000Z',
    updated_at: '2029-12-31T00:00:00.000Z',
  };
  const token = {
    executeWithValidAccessToken: jest.fn(
      (
        _userId: string,
        operation: (context: MercadoLibreOperationContext) => Promise<unknown>,
      ) => operation({ connection, accessToken: 'token' }),
    ),
    getSharedStoredConnection: jest.fn(),
    getSharedValidAccessToken: jest.fn(),
  };
  const api = { get: jest.fn() };
  const search = { searchByUserProductIds: jest.fn() };
  const items = { getMany: jest.fn() };
  return {
    token,
    api,
    search,
    items,
    service: new FamiliesService(
      token as unknown as MercadolibreTokenService,
      api as unknown as MercadolibreApiService,
      search as unknown as PublicationsSearchService,
      items as unknown as ItemsService,
    ),
  };
}
