import { secureShipmentImage, shipmentItemImage, shipmentImageCandidates } from './shipment-images';

describe('shipment images', () => {
  const item = { pictures: [
    { id: 'first', secure_url: 'https://http2.mlstatic.com/general.jpg' },
    { id: 'red', secure_url: 'https://http2.mlstatic.com/red.jpg' },
  ], variations: [{ id: 12, picture_ids: ['red'] }] };

  it('prefiere la imagen de la variante exacta a una miniatura genérica', () => {
    expect(shipmentItemImage(item, { itemId: 'MLA1', variationId: '12', imageUrl: 'https://http2.mlstatic.com/thumb.jpg' }))
      .toBe('https://http2.mlstatic.com/red.jpg');
  });
  it('recupera una imagen de la publicación si no hay foto guardada', () => {
    expect(shipmentItemImage(item, { itemId: 'MLA1', variationId: null, imageUrl: null }))
      .toBe('https://http2.mlstatic.com/general.jpg');
  });
  it('devuelve candidatos de la variante primero y sin duplicados', () => {
    expect(shipmentImageCandidates({ ...item, thumbnail: 'http://http2.mlstatic.com/general.jpg' }, '12'))
      .toEqual(['https://http2.mlstatic.com/red.jpg', 'https://http2.mlstatic.com/general.jpg']);
  });
  it('normaliza enlaces antiguos y no inventa una imagen', () => {
    expect(secureShipmentImage('http://http2.mlstatic.com/p.jpg')).toBe('https://http2.mlstatic.com/p.jpg');
    expect(shipmentItemImage({}, { itemId: 'MLA1', variationId: null, imageUrl: null })).toBeNull();
  });
});
