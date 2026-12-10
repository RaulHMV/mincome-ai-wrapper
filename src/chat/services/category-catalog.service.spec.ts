import { UnauthenticatedError } from '../../common/errors/api-error';
import { BackendRequestError } from '../../common/errors/backend-request.error';
import type { FinanceApi } from '../../finance/finance.api';
import { CategoryCatalogService } from './category-catalog.service';

function serviceWith(listCategories: jest.Mock): CategoryCatalogService {
  return new CategoryCatalogService({
    listCategories,
  } as unknown as FinanceApi);
}

describe('CategoryCatalogService', () => {
  it('does not end the turn when the categories fail to load', async () => {
    const service = serviceWith(
      jest.fn().mockRejectedValue(new BackendRequestError(503, '/categories')),
    );

    expect(await service.load('token')).toEqual([]);
  });

  it('ends the turn when the token no longer works', async () => {
    const service = serviceWith(
      jest.fn().mockRejectedValue(new BackendRequestError(401, '/categories')),
    );

    await expect(service.load('token')).rejects.toThrow(UnauthenticatedError);
  });
});
