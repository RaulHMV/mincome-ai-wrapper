import { subtractMoney } from '../../common/utils/money.utils';
import { isoMonthSchema } from './shared-schemas';
import { defineTool } from './tool.types';

export const getMonthSummaryTool = defineTool({
  name: 'get_month_summary',
  description:
    'Resumen de un mes: total de ingresos y de gastos, lo que queda (monthBalance), patrimonio, saldo libre, apartados y crédito usado contra su límite. Úsala para "¿cómo voy este mes?", "¿cuánto llevo gastado?" o "¿cuánto puedo ahorrar?".',
  inputSchema: {
    month: isoMonthSchema
      .optional()
      .describe('Mes en formato YYYY-MM; el mes actual si se omite'),
  },
  execute: async ({ financeApi, accessToken }, { month }) => {
    const dashboard = await financeApi.getDashboard(accessToken, month);
    const { summary, credit } = dashboard;
    return {
      data: {
        month: dashboard.month,
        summary: {
          ...summary,
          // Worked out here so the model does not have to subtract.
          monthBalance: subtractMoney(
            summary.monthIncome,
            summary.monthExpense,
          ),
        },
        credit,
      },
      block: {
        type: 'monthSummary',
        data: { month: dashboard.month, summary, credit },
      },
    };
  },
});
