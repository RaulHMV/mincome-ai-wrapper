import { subtractMoney } from '../../common/utils/money.utils';
import { defineTool } from './tool.types';

export const listPocketsTool = defineTool({
  name: 'list_pockets',
  description:
    'Lista los apartados de ahorro del usuario con su saldo, meta, lo que falta (remaining), fecha meta y porcentaje de avance.',
  inputSchema: {},
  execute: async ({ financeApi, accessToken }) => {
    const pockets = (await financeApi.listPockets(accessToken)).filter(
      ({ isActive }) => isActive,
    );
    return {
      data: pockets.map(
        ({ name, balance, targetAmount, targetDate, progress }) => ({
          name,
          balance,
          targetAmount,
          remaining:
            targetAmount === null
              ? null
              : Math.max(0, subtractMoney(targetAmount, balance)),
          targetDate,
          progress,
        }),
      ),
      block:
        pockets.length > 0 ? { type: 'pockets', data: pockets } : undefined,
    };
  },
});
