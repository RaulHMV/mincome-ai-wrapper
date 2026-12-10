import { recommendCard } from '../../finance/card-recommendation';
import { positiveAmountSchema } from './shared-schemas';
import { defineTool } from './tool.types';

export const recommendCardTool = defineTool({
  name: 'recommend_card',
  description:
    'Recomienda qué tarjeta de crédito activa conviene usar hoy para una compra: la que da más días hasta su fecha límite de pago y tiene crédito disponible suficiente.',
  inputSchema: {
    amount: positiveAmountSchema
      .optional()
      .describe('Monto de la compra, si el usuario lo menciona'),
  },
  execute: async ({ financeApi, accessToken, today }, { amount }) => ({
    data: recommendCard(await financeApi.listCards(accessToken), {
      amount,
      today,
    }),
  }),
});
