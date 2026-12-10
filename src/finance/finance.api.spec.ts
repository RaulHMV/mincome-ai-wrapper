import type { BackendHttpClient } from '../backend-client/backend-http.client';
import { buildUrl } from '../backend-client/url.utils';
import { FinanceApi } from './finance.api';

describe('FinanceApi', () => {
  it('sends the movement kinds as one comma-separated parameter', async () => {
    const get = jest.fn().mockResolvedValue({});
    const financeApi = new FinanceApi({ get } as unknown as BackendHttpClient);

    await financeApi.searchMovements('user-token', {
      kind: ['pocketDeposit', 'pocketWithdrawal'],
      from: '2026-03-01',
      page: 1,
    });

    const [path, token, query] = get.mock.calls[0] as Parameters<
      BackendHttpClient['get']
    >;
    expect(token).toBe('user-token');
    expect(buildUrl('http://backend/api/v1', path, query).href).toBe(
      'http://backend/api/v1/movements?from=2026-03-01&page=1&kind=pocketDeposit%2CpocketWithdrawal',
    );
  });
});
