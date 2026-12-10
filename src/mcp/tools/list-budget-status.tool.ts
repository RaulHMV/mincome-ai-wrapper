import { subtractMoney } from '../../common/utils/money.utils';
import { isoMonthSchema } from './shared-schemas';
import { defineTool } from './tool.types';

export const listBudgetStatusTool = defineTool({
  name: 'list_budget_status',
  description:
    'Lista los presupuestos mensuales por categoría con el límite, lo gastado, lo que queda (remaining, negativo si se pasó), el porcentaje usado y el nivel de alerta (warning al llegar al umbral preventivo, exceeded al pasar el 100 %).',
  inputSchema: {
    month: isoMonthSchema
      .optional()
      .describe('Mes en formato YYYY-MM; el mes actual si se omite'),
  },
  execute: async ({ financeApi, accessToken }, { month }) => {
    const budgets = await financeApi.listBudgets(accessToken, month);
    return {
      data: budgets.map(
        ({ category, limit, spent, percentage, alertLevel }) => ({
          category: category.name,
          limit,
          spent,
          remaining: subtractMoney(limit, spent),
          percentage,
          alertLevel,
        }),
      ),
      block:
        budgets.length > 0 ? { type: 'budgets', data: budgets } : undefined,
    };
  },
});
