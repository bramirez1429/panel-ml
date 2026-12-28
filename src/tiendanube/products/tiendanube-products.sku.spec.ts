import { Test } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { VariantChannelLinksRepository } from '../../sales/variant-channel-links.repository';
import { TiendanubeConnectionRepository } from '../connections/tiendanube-connection.repository';
import { TiendanubeApiService } from '../shared/tiendanube-api.service';
import { TiendanubeProductsService } from './tiendanube-products.service';

describe('SKU por variante de Tiendanube', () => {
  const api = { get: jest.fn(), put: jest.fn() };
  const variant = { product_id: 12, id: 34, sku: null };
  let service: TiendanubeProductsService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        TiendanubeProductsService,
        { provide: TiendanubeApiService, useValue: api },
        { provide: VariantChannelLinksRepository, useValue: {} },
        { provide: TiendanubeConnectionRepository, useValue: {
          findCredentialsByUserId: async () => ({ storeId: 1, accessToken: 'fixture' }),
        } },
      ],
    }).compile();
    service = module.get(TiendanubeProductsService);
  });

  it('solo envía el SKU y lo verifica mediante una segunda lectura', async () => {
    api.get.mockResolvedValueOnce(variant).mockResolvedValueOnce({ ...variant, sku: 'ROJ-XL' });
    await expect(service.updateVariantSku('u', '12', '34', {
      expectedSku: null, sku: 'ROJ-XL', stock: 0,
    })).resolves.toMatchObject({ sku: 'ROJ-XL' });
    expect(api.put).toHaveBeenCalledWith(1, '/products/12/variants/34', { sku: 'ROJ-XL' }, 'fixture');
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('no pisa una modificación concurrente', async () => {
    api.get.mockResolvedValue({ ...variant, sku: 'NUEVO' });
    await expect(service.updateVariantSku('u', '12', '34', {
      expectedSku: null, sku: 'ROJ-XL',
    })).rejects.toThrow(ConflictException);
    expect(api.put).not.toHaveBeenCalled();
  });
});
