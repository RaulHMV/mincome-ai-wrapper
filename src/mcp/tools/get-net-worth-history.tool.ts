import { defineTool } from './tool.types';

export const getNetWorthHistoryTool = defineTool({
  name: 'get_net_worth_history',
  description:
    'Patrimonio al cierre de cada uno de los últimos meses (hasta 12). Úsala para "¿cómo ha crecido mi patrimonio?" o "¿voy mejor que antes?".',
  inputSchema: {},
  execute: async ({ financeApi, accessToken }) => {
    const { netWorthHistory } = await financeApi.getDashboard(accessToken);
    return {
      data: netWorthHistory,
      block:
        netWorthHistory.length > 1
          ? { type: 'netWorthHistory', data: netWorthHistory }
          : undefined,
    };
  },
});
