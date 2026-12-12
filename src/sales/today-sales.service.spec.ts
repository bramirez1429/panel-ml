import { parseTodaySale } from './today-sales.service';

describe('ventas reales de hoy', () => {
  const order = { id: '123', status: 'paid', date_created: '2026-12-11T12:00:00Z',
    date_closed: '2026-12-12T03:00:00Z', order_items: [{ quantity: 2, item: { title: 'Remera' } }] };
  it('usa la confirmación del pedido y no su creación', () => {
    expect(parseTodaySale(order, '2026-12-12')).toMatchObject({ orderId: '123', quantity: 2 });
    expect(parseTodaySale(order, '2026-12-11')).toBeNull();
  });
  it('excluye cancelaciones y respeta la medianoche argentina', () => {
    expect(parseTodaySale({ ...order, status: 'cancelled' }, '2026-12-12')).toBeNull();
    expect(parseTodaySale({ ...order, date_closed: '2026-12-12T02:59:59Z' }, '2026-12-12')).toBeNull();
  });
});
