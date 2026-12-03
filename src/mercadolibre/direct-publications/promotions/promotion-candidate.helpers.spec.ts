import { describe, expect, it } from '@jest/globals';

import { promotionMatchesRequest, findConfirmedParticipation } from './promotion-candidate.helpers';

describe('promotionMatchesRequest', () => {
  const request = {
    type: 'DEAL',
    promotionId: 'P-MLA17939038',
    dealPrice: 61418.05,
  } as const;

  it('acepta un candidate DEAL con price 0', () => {
    expect(
      promotionMatchesRequest(
        {
          id: 'P-MLA17939038',
          type: 'DEAL',
          status: 'candidate',
          price: 0,
        },
        request,
        true,
      ),
    ).toBe(true);
  });

  it('acepta un candidate DEAL sin precio definido', () => {
    expect(
      promotionMatchesRequest(
        {
          id: 'P-MLA17939038',
          type: 'DEAL',
          status: 'candidate',
          price: null,
        },
        request,
        true,
      ),
    ).toBe(true);
  });

  it('acepta un precio fijo cuando coincide', () => {
    expect(
      promotionMatchesRequest(
        {
          id: 'P-MLA17939038',
          type: 'DEAL',
          status: 'candidate',
          price: 61418.05,
        },
        request,
        true,
      ),
    ).toBe(true);
  });

  it('rechaza un precio fijo diferente', () => {
    expect(
      promotionMatchesRequest(
        {
          id: 'P-MLA17939038',
          type: 'DEAL',
          status: 'candidate',
          price: 60000,
        },
        request,
        true,
      ),
    ).toBe(false);
  });
});

describe('confirmación de SMART', () => {
  const request = { type: 'SMART', promotionId: 'P-MLA1', offerId: 'CANDIDATE-MLA1-99' } as const;
  const offer = { id: 'P-MLA1', type: 'SMART', status: 'started', offer_id: 'OFFER-MLA1-123', price: 100 };
  it('reconoce una oferta creada única de la campaña solicitada', () => {
    expect(findConfirmedParticipation({ active: [offer], pending: [] }, request)).toEqual({ promotion: offer, status: 'started' });
  });
  it('no confunde otras campañas ni confirma ofertas ambiguas', () => {
    expect(findConfirmedParticipation({ active: [{ ...offer, id: 'P-MLA2' }], pending: [] }, request)).toBeNull();
    expect(findConfirmedParticipation({ active: [offer, { ...offer, offer_id: 'OFFER-MLA1-456' }], pending: [] }, request)).toBeNull();
  });
  it('no relaja la validación del candidato enviado', () => {
    expect(promotionMatchesRequest({ ...offer, status: 'candidate' }, request, true)).toBe(false);
  });
});
