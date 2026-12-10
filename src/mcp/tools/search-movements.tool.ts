import { z } from 'zod';
import { MOVEMENT_KINDS, type MovementDto } from '../../finance/finance.types';
import { isoDateSchema, nonNegativeAmountSchema } from './shared-schemas';
import { defineTool } from './tool.types';

export const MOVEMENTS_PAGE_SIZE = 10;

export const searchMovementsTool = defineTool({
  name: 'search_movements',
  description:
    'Busca movimientos (ingresos, gastos, abonos y retiros de apartados, traspasos y pagos de tarjeta), del más reciente al más antiguo. `summary` trae los totales de todo lo que cumple los filtros e `items` solo una página. Úsala para cuánto se gastó o ingresó en una categoría, comercio, cuenta o tarjeta, o para ver movimientos.',
  inputSchema: {
    kind: z
      .array(z.enum(MOVEMENT_KINDS))
      .min(1)
      .optional()
      .describe('Tipos de movimiento; todos si se omite'),
    from: isoDateSchema.optional().describe('Fecha inicial, inclusive'),
    to: isoDateSchema.optional().describe('Fecha final, inclusive'),
    categoryId: z
      .number()
      .int()
      .positive()
      .optional()
      .describe('Id de una categoría del usuario; nunca lo inventes'),
    q: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional()
      .describe('Texto a buscar: comercio, concepto, nota, cuenta o tarjeta'),
    accountType: z.enum(['cash', 'debit', 'credit']).optional(),
    minAmount: nonNegativeAmountSchema.optional(),
    maxAmount: nonNegativeAmountSchema.optional(),
    page: z.number().int().min(1).default(1),
  },
  execute: async ({ financeApi, accessToken }, filters) => {
    const { items, page, total, summary } = await financeApi.searchMovements(
      accessToken,
      { ...filters, pageSize: MOVEMENTS_PAGE_SIZE },
    );
    return {
      data: {
        summary,
        movementsFound: total,
        page,
        items: items.map(toCompactMovement),
      },
      block:
        items.length > 0
          ? { type: 'movements', data: { items, summary, total } }
          : undefined,
    };
  },
});

/** Only what the model needs to answer: no ids, icons or empty fields. */
function toCompactMovement(movement: MovementDto) {
  return {
    date: movement.date,
    kind: movement.kind,
    title: movement.title,
    amount: movement.amount,
    account: movement.account.name,
    ...(movement.category && { category: movement.category.name }),
    ...(movement.card && { card: movement.card.alias }),
    ...(movement.pocket && { pocket: movement.pocket.name }),
    ...(movement.destinationAccount && {
      destinationAccount: movement.destinationAccount.name,
    }),
  };
}
