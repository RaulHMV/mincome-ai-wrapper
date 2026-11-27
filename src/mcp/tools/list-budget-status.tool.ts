import { defineTool } from './tool.types';

export const listBudgetStatusTool = defineTool({
  name: 'list_budget_status',
  description:
    'Lista los presupuestos mensuales por categoría con lo gastado, el porcentaje usado y si llegaron al umbral preventivo o al 100 %.',
  inputSchema: {},
  execute: ({ financeApi, accessToken }) =>
    financeApi.getBudgetsStatus(accessToken),
});
