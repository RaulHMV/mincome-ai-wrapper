import { z } from 'zod';
import { isoDateSchema } from './shared-schemas';
import { defineTool } from './tool.types';

export const MAX_TRANSACTIONS_PAGE_SIZE = 50;

export const listTransactionsTool = defineTool({
  name: 'list_transactions',
  description:
    'Busca y filtra los ingresos y gastos registrados del usuario, del más reciente al más antiguo, paginados. Úsala para preguntas sobre movimientos, gastos en un comercio o concepto, o el historial de un periodo.',
  inputSchema: {
    from: isoDateSchema.optional().describe('Fecha inicial, inclusive'),
    to: isoDateSchema.optional().describe('Fecha final, inclusive'),
    type: z.enum(['income', 'expense']).optional(),
    categoryId: z.number().int().positive().optional(),
    accountId: z.uuid().optional(),
    cardId: z.uuid().optional(),
    search: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional()
      .describe('Texto a buscar en concepto, comercio o notas'),
    page: z.number().int().min(1).default(1),
    pageSize: z
      .number()
      .int()
      .min(1)
      .max(MAX_TRANSACTIONS_PAGE_SIZE)
      .default(20),
  },
  execute: ({ financeApi, accessToken }, filters) =>
    financeApi.listTransactions(accessToken, filters),
});
