import { z } from 'zod';
import { defineTool } from './tool.types';

export const getBalanceTool = defineTool({
  name: 'get_balance',
  description:
    'Obtiene el saldo total, el saldo libre, el dinero en apartados y los ingresos y gastos del periodo indicado.',
  inputSchema: {
    period: z
      .enum(['week', 'month', 'quarter', 'year'])
      .default('month')
      .describe('Periodo del resumen'),
  },
  execute: ({ financeApi, accessToken }, { period }) =>
    financeApi.getBalanceSummary(accessToken, period),
});
