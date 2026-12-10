import { isoDateSchema } from './shared-schemas';
import { defineTool } from './tool.types';

export const getBalanceTool = defineTool({
  name: 'get_balance',
  description:
    'Obtiene el saldo libre (efectivo y débito), el crédito utilizado, el dinero en apartados, el patrimonio neto y el saldo de cada cuenta. Con una fecha pasada regresa solo los totales de ese día.',
  inputSchema: {
    date: isoDateSchema
      .optional()
      .describe('Fecha del saldo en formato YYYY-MM-DD; hoy si se omite'),
  },
  execute: async ({ financeApi, accessToken }, { date }) => {
    if (date) {
      return {
        data: {
          summary: await financeApi.getBalanceSummary(accessToken, date),
        },
      };
    }
    // The balance of each account is always today's.
    const [summary, accounts] = await Promise.all([
      financeApi.getBalanceSummary(accessToken),
      financeApi.listAccounts(accessToken),
    ]);
    return {
      data: {
        summary,
        accounts: accounts.map(({ name, type, balance }) => ({
          name,
          type,
          balance,
        })),
      },
      block:
        accounts.length > 0 ? { type: 'accounts', data: accounts } : undefined,
    };
  },
});
