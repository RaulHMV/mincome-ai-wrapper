import { isoMonthSchema } from './shared-schemas';
import { defineTool } from './tool.types';

export const listBudgetStatusTool = defineTool({
  name: 'list_budget_status',
  description:
    'Lista los presupuestos mensuales por categoría con el límite, lo gastado, el porcentaje usado y el nivel de alerta (warning al llegar al umbral preventivo, exceeded al pasar el 100 %).',
  inputSchema: {
    month: isoMonthSchema
      .optional()
      .describe('Mes en formato YYYY-MM; el mes actual si se omite'),
  },
  execute: ({ financeApi, accessToken }, { month }) =>
    financeApi.listBudgets(accessToken, month),
});
