import { isoDateSchema } from './shared-schemas';
import { defineTool } from './tool.types';

export const getBalanceTool = defineTool({
  name: 'get_balance',
  description:
    'Obtiene el saldo libre (efectivo y débito), el crédito utilizado en tarjetas, el dinero en apartados y el patrimonio neto a una fecha (hoy si se omite).',
  inputSchema: {
    date: isoDateSchema
      .optional()
      .describe('Fecha del saldo en formato YYYY-MM-DD; hoy si se omite'),
  },
  execute: ({ financeApi, accessToken }, { date }) =>
    financeApi.getBalanceSummary(accessToken, date),
});
