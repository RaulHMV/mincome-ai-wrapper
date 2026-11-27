import { z } from 'zod';
import { isoDateSchema, positiveAmountSchema } from './shared-schemas';
import { defineTool } from './tool.types';

export const listTransactionsTool = defineTool({
  name: 'list_transactions',
  description:
    'Busca y filtra los ingresos y gastos registrados del usuario (20 por página). Úsala para preguntas sobre movimientos, gastos en un comercio o categoría, o historial.',
  inputSchema: {
    search: z
      .string()
      .max(100)
      .optional()
      .describe('Texto a buscar en concepto, notas o comercio'),
    startDate: isoDateSchema.optional(),
    endDate: isoDateSchema.optional(),
    flowType: z.enum(['income', 'expense']).optional(),
    minAmount: positiveAmountSchema.optional(),
    maxAmount: positiveAmountSchema.optional(),
    page: z.number().int().min(1).default(1),
  },
  execute: ({ financeApi, accessToken }, filters) =>
    financeApi.listTransactions(accessToken, filters),
});
