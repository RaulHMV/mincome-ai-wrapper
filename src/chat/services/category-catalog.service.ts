import { Injectable, Logger } from '@nestjs/common';
import { UnauthenticatedError } from '../../common/errors/api-error';
import { BackendRequestError } from '../../common/errors/backend-request.error';
import { getErrorMessage } from '../../common/utils/error.utils';
import { FinanceApi } from '../../finance/finance.api';
import type { CategoryDto } from '../../finance/finance.types';

/** The user's categories, so the model can filter by id without guessing it. */
@Injectable()
export class CategoryCatalogService {
  private readonly logger = new Logger(CategoryCatalogService.name);

  constructor(private readonly financeApi: FinanceApi) {}

  /** Without the catalog the model can still search by text, so a failure does not end the turn. */
  async load(accessToken: string): Promise<CategoryDto[]> {
    try {
      return await this.financeApi.listCategories(accessToken);
    } catch (error) {
      if (error instanceof BackendRequestError && error.status === 401) {
        throw new UnauthenticatedError();
      }
      this.logger.warn(`Could not load categories: ${getErrorMessage(error)}`);
      return [];
    }
  }
}
