import { isoDateSchema } from './shared-schemas';
import { defineTool } from './tool.types';

export const recommendCardTool = defineTool({
  name: 'recommend_card',
  description:
    'Recomienda qué tarjeta conviene usar para una compra según sus fechas de corte y de pago.',
  inputSchema: {
    purchaseDate: isoDateSchema
      .optional()
      .describe('Fecha de la compra; hoy si se omite'),
  },
  execute: ({ financeApi, accessToken }, { purchaseDate }) =>
    financeApi.getCardRecommendation(accessToken, purchaseDate),
});
