import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { MercadolibreApiService } from '../../shared/mercadolibre-api.service';
import { ItemsService } from './items.service';

describe('ItemsService bulk', () => {
  const make = () => {
    const api = { get: jest.fn() };
    return { api, service: new ItemsService(api as unknown as MercadolibreApiService) };
  };
  it('usa el nuevo recurso y conserva el orden por ID, no por posición', async () => {
    const { api, service } = make();
    api.get.mockResolvedValue([
      { id: 'MLA2', status_code: 200, body: { id: 'MLA2', seller_id: 42, price: 20 } },
      { id: 'MLA1', status_code: 200, body: { id: 'MLA1', seller_id: 42, price: 10 } },
    ]);
    expect(await service.getMany(['MLA1','MLA2','MLA1'], 'token')).toEqual([
      { id: 'MLA1', seller_id: 42, price: 10 }, { id: 'MLA2', seller_id: 42, price: 20 },
    ]);
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith('/items/bulk?ids=MLA1%2CMLA2','token');
  });
  it('recupera una entrada sin datos válidos por su ID exacto', async () => {
    const { api, service } = make();
    api.get.mockResolvedValueOnce([{ id: 'MLA1', status_code: 200, body: null }])
      .mockResolvedValueOnce({ id: 'MLA1', seller_id: 42, attributes: [] });
    expect(await service.getMany(['MLA1'], 'token')).toHaveLength(1);
    expect(api.get).toHaveBeenLastCalledWith('/items/MLA1', 'token', 'itemLookup', undefined);
  });
  it.each([[401, UnauthorizedException], [403, ForbiddenException]] as const)('no oculta el error %s como resultado vacío', async (status, exception) => {
    const { api, service } = make();
    api.get.mockResolvedValue([{ id: 'MLA1', status_code: status, body: {} }]);
    await expect(service.getMany(['MLA1'], 'token')).rejects.toThrow(exception);
    expect(api.get).toHaveBeenCalledTimes(1);
  });
  it('omite publicaciones que ya no existen y conserva las válidas', async () => {
    const { api, service } = make();
    api.get.mockResolvedValue([{ id: 'MLA1', status_code: 404, body: {} },
      { id: 'MLA2', status_code: 200, body: { id: 'MLA2', seller_id: 42 } }]);
    expect(await service.getMany(['MLA1','MLA2'], 'token')).toEqual([{ id: 'MLA2', seller_id: 42 }]);
  });
});