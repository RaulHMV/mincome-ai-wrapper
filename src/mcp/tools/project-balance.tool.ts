import { isoDateSchema, nonNegativeAmountSchema } from './shared-schemas';
import { defineTool } from './tool.types';

export const projectBalanceTool = defineTool({
  name: 'project_balance',
  description:
    'Proyecta el saldo libre a una fecha (de hoy a un año) con los ingresos y pagos programados, incluidos los de tarjeta, y opcionalmente dinero extra, un gasto o un ahorro diario hipotéticos. Úsala para "¿me alcanza para…?" y "¿qué pasa si…?". Da el mismo número que el simulador; es una estimación y no modifica datos.',
  inputSchema: {
    date: isoDateSchema.describe('Fecha a proyectar'),
    extraIncome: nonNegativeAmountSchema
      .optional()
      .describe('Dinero extra que recibiría'),
    extraExpense: nonNegativeAmountSchema
      .optional()
      .describe('Gasto o compra que haría una sola vez'),
    dailySaving: nonNegativeAmountSchema
      .optional()
      .describe('Ahorro por día desde hoy hasta la fecha'),
  },
  execute: async ({ financeApi, accessToken }, query) => {
    const projection = await financeApi.projectBalance(accessToken, query);
    return {
      data: projection,
      block: { type: 'balanceProjection', data: projection },
    };
  },
});
