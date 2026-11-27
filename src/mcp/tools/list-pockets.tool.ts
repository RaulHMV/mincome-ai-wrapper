import { defineTool } from './tool.types';

export const listPocketsTool = defineTool({
  name: 'list_pockets',
  description:
    'Lista los apartados de ahorro del usuario con su saldo, meta, fecha meta y porcentaje de avance.',
  inputSchema: {},
  execute: ({ financeApi, accessToken }) => financeApi.listPockets(accessToken),
});
