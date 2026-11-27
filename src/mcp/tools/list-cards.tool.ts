import { defineTool } from './tool.types';

export const listCardsTool = defineTool({
  name: 'list_cards',
  description:
    'Lista las tarjetas registradas con su día de corte, día límite de pago y los días restantes para cada uno.',
  inputSchema: {},
  execute: ({ financeApi, accessToken }) => financeApi.listCards(accessToken),
});
