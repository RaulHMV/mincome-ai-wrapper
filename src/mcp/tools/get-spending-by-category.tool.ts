import { ToolInputError } from '../../common/errors/tool-input.error';
import { firstDayOfMonth } from '../../common/utils/date.utils';
import { groupSpendingByCategory } from '../../finance/spending-by-category';
import { isoDateSchema } from './shared-schemas';
import { defineTool } from './tool.types';

/** The backend's maximum page size. */
const PAGE_SIZE = 100;
const MAX_PAGES = 5;

export const getSpendingByCategoryTool = defineTool({
  name: 'get_spending_by_category',
  description:
    'Desglosa los gastos de un periodo por categoría, de mayor a menor, con el total y el porcentaje de cada una. Úsala para "resume mis gastos por categoría" o "¿en qué gasto más?".',
  inputSchema: {
    from: isoDateSchema
      .optional()
      .describe(
        'Fecha inicial, inclusive; el día 1 del mes de `to` si se omite',
      ),
    to: isoDateSchema
      .optional()
      .describe('Fecha final, inclusive; hoy si se omite'),
  },
  execute: async ({ financeApi, accessToken, today }, input) => {
    const to = input.to ?? today;
    const from = input.from ?? firstDayOfMonth(to);
    const fetchPage = (page: number) =>
      financeApi.searchMovements(accessToken, {
        kind: ['expense'],
        from,
        to,
        page,
        pageSize: PAGE_SIZE,
      });

    const first = await fetchPage(1);
    const pages = Math.ceil(first.total / PAGE_SIZE);
    if (pages > MAX_PAGES) {
      // A partial breakdown would pass for the whole one.
      throw new ToolInputError(
        `Hay ${first.total} gastos en ese periodo y el máximo son ${MAX_PAGES * PAGE_SIZE}; pide un periodo más corto.`,
      );
    }
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, pages - 1) }, (_, index) =>
        fetchPage(index + 2),
      ),
    );

    const total = first.summary.expense;
    const categories = groupSpendingByCategory(
      [first, ...rest].flatMap((page) => page.items),
    );
    return {
      data: {
        from,
        to,
        totalExpense: total,
        categories: categories.map(({ category, ...spending }) => ({
          category: category?.name ?? 'Sin categoría',
          ...spending,
        })),
      },
      block:
        categories.length > 0
          ? {
              type: 'spendingByCategory',
              data: { from, to, total, categories },
            }
          : undefined,
    };
  },
});
