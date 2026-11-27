import { z } from 'zod';
import { isoDateSchema, positiveAmountSchema } from './shared-schemas';
import { defineTool } from './tool.types';

const MAX_HYPOTHETICAL_ITEMS = 20;

export const projectBalanceTool = defineTool({
  name: 'project_balance',
  description:
    'Proyecta el saldo a una fecha futura con los movimientos recurrentes y, opcionalmente, partidas hipotéticas ("¿qué pasa si gano o ahorro X?"). No modifica datos reales.',
  inputSchema: {
    targetDate: isoDateSchema.describe('Fecha futura a proyectar'),
    hypotheticalItems: z
      .array(
        z.object({
          date: isoDateSchema,
          type: z.enum(['income', 'expense', 'saving']),
          amount: positiveAmountSchema,
          description: z.string().max(120).optional(),
        }),
      )
      .max(MAX_HYPOTHETICAL_ITEMS)
      .default([]),
  },
  execute: ({ financeApi, accessToken }, request) =>
    financeApi.projectBalance(accessToken, request),
});
