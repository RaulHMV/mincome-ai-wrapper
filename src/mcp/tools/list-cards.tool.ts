import { defineTool } from './tool.types';

export const listCardsTool = defineTool({
  name: 'list_cards',
  description:
    'Lista las tarjetas de crédito y débito con su próxima fecha de corte, fecha límite de pago, crédito usado y disponible, y el pago para no generar intereses.',
  inputSchema: {},
  execute: ({ financeApi, accessToken }) => financeApi.listCards(accessToken),
});
