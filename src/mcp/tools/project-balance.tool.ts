import { z } from 'zod';
import { projectBalance } from '../../finance/balance-projection';
import { isoDateSchema, positiveAmountSchema } from './shared-schemas';
import { defineTool } from './tool.types';

const MAX_HYPOTHETICAL_ITEMS = 20;

export const projectBalanceTool = defineTool({
  name: 'project_balance',
  description:
    'Proyecta el saldo a una fecha futura aplicando los ingresos y gastos recurrentes activos y, opcionalmente, partidas hipotéticas ("¿qué pasa si gano, gasto o ahorro X?"). Es una estimación; no modifica datos reales.',
  inputSchema: {
    targetDate: isoDateSchema.describe('Fecha futura a proyectar'),
    hypotheticalItems: z
      .array(
        z.object({
          type: z.enum(['income', 'expense', 'saving']),
          amount: positiveAmountSchema,
          date: isoDateSchema
            .optional()
            .describe('Fecha de la partida; mañana si se omite'),
          description: z.string().max(120).optional(),
        }),
      )
      .max(MAX_HYPOTHETICAL_ITEMS)
      .default([]),
  },
  execute: async (
    { financeApi, accessToken, today },
    { targetDate, hypotheticalItems },
  ) => {
    const [summary, recurring] = await Promise.all([
      financeApi.getBalanceSummary(accessToken, today),
      financeApi.listRecurringTransactions(accessToken),
    ]);
    return projectBalance({
      summary,
      recurring,
      today,
      targetDate,
      hypotheticalItems,
    });
  },
});
