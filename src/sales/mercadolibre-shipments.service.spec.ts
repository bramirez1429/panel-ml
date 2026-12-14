import { shipmentDispatchedAt, shipmentBuyerNickname, shipmentBuyerName, shipmentRecipientName, groupLiveOrders, shipmentLogistic, shipmentStage, shouldFetchShipmentSla, terminalShipmentDate } from './mercadolibre-shipments.service';

describe('gestión de envíos', () => {
  const today = '2026-11-25';
  it('conserva el nombre informado y distingue comprador de destinatario', () => {
    expect(shipmentBuyerName({ buyer: { first_name: 'Ana', last_name: 'Pérez' } })).toBe('Ana Pérez');
    expect(shipmentBuyerName({ buyer: { nickname: 'usuario' } })).toBeNull();
    expect(shipmentBuyerName({ buyer: { first_name: 'USUARIO', nickname: 'usuario' } })).toBeNull();
    expect(shipmentBuyerNickname({ buyer: { nickname: ' usuario ' } })).toBe('usuario');
    expect(shipmentBuyerNickname({ buyer: { first_name: 'Ana' } })).toBeNull();
    expect(shipmentRecipientName({ receiver_address: { receiver_name: 'María Pérez' } })).toBe('María Pérez');
    expect(shipmentRecipientName({ destination: { receiver_name: 'Ana Pérez' } })).toBe('Ana Pérez');
    expect(shipmentRecipientName({ destination: {}, receiver_address: { receiver_name: 'María Pérez' } })).toBe('María Pérez');
    expect(shipmentRecipientName({ destination: { receiver_address: { receiver_name: 'Ana Pérez' } } })).toBe('Ana Pérez');
    expect(shipmentRecipientName({})).toBeNull();
  });
  it('clasifica por el vencimiento SLA en Argentina, no por la venta', () => {
    expect(shipmentStage('ready_to_ship', 'self_service', '2026-11-26T00:00:00Z', today)).toBe('TODAY');
    expect(shipmentStage('handling', 'drop_off', '2026-11-26T03:00:00Z', today)).toBe('UPCOMING');
    expect(shipmentStage('ready_to_ship', 'drop_off', '2026-11-25T02:59:59Z', today)).toBe('OVERDUE');
  });
  it('no inventa un vencimiento y respeta el estado oficial', () => {
    expect(shipmentStage('ready_to_ship', 'self_service', null, today)).toBe('REVIEW');
    expect(shipmentStage('shipped', 'self_service', null, today)).toBe('TRANSIT');
    expect(shipmentStage('delivered', 'drop_off', null, today)).toBe('FINISHED');
    expect(shipmentStage('handling', 'fulfillment', null, today)).toBe('MANAGED');
  });
  it('reconoce el escaneo de entrega al operador y conserva la fecha real de despacho', () => {
    for (const substatus of ['picked_up', 'authorized_by_carrier', 'in_hub', 'dropped_off']) {
      expect(shipmentStage('ready_to_ship', 'drop_off', null, today, substatus)).toBe('TRANSIT');
    }
    expect(shipmentStage('ready_to_ship', 'self_service', '2026-11-25T20:00:00Z', today, 'printed')).toBe('TODAY');
    expect(shipmentDispatchedAt({ status_history: { date_shipped: '2026-11-25T12:00:00Z' } })).toBe('2026-11-25T12:00:00.000Z');
    expect(shipmentDispatchedAt({ status_history: { date_ready_to_ship: '2026-11-25T12:00:00Z' } })).toBeNull();
  });
  it('recupera el SLA de envíos despachados y finalizados sin cambiar su etapa', () => {
    for (const status of ['pending', 'handling', 'ready_to_ship', 'shipped', 'in_transit', 'delivered', 'not_delivered', 'returned']) {
      expect(shouldFetchShipmentSla(status, 'drop_off')).toBe(true);
    }
    expect(shipmentStage('shipped', 'drop_off', '2026-11-24T20:00:00Z', today)).toBe('TRANSIT');
    expect(shipmentStage('delivered', 'drop_off', '2026-11-24T20:00:00Z', today)).toBe('FINISHED');
  });
  it('evita consultar SLA de cancelados, Full y estados desconocidos', () => {
    expect(shouldFetchShipmentSla('cancelled', 'drop_off')).toBe(false);
    expect(shouldFetchShipmentSla('delivered', 'fulfillment')).toBe(false);
    expect(shouldFetchShipmentSla(null, 'drop_off')).toBe(false);
    expect(shouldFetchShipmentSla('unknown', 'drop_off')).toBe(false);
  });
  it('agrupa dos órdenes en un solo paquete, sin duplicar registros', () => {
    const first = { orderId: '1', shipmentId: '100', soldAt: '2026-11-24T23:00:00Z', lines: [], buyerName: null, buyerNickname: null, cancelled: false, cancelledAt: null, completedAt: null };
    const second = { ...first, orderId: '2' };
    expect(groupLiveOrders([first, second, first])).toHaveLength(1);
    expect(groupLiveOrders([first, second, first])[0].orders).toHaveLength(2);
    expect(groupLiveOrders([first, {...second, shipmentId: null}])).toHaveLength(2);
    expect(groupLiveOrders([first, {...second, cancelled: true}])).toHaveLength(2);
  });
  it('obtiene fecha final del historial sin inventar fechas', () => {
    expect(terminalShipmentDate({ status_history: { date_delivered: '2026-11-25T12:00:00Z' } }, 'delivered')).toBe('2026-11-25T12:00:00.000Z');
    expect(terminalShipmentDate({}, 'cancelled')).toBeNull();
  });
  it('reconoce tanto la respuesta actual como la heredada', () => {
    expect(shipmentLogistic({ logistic: { type: 'self_service' } })).toBe('self_service');
    expect(shipmentLogistic({ logistic_type: 'drop_off' })).toBe('drop_off');
  });
});
