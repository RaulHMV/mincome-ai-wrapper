import { defineTool } from './tool.types';

export const listCardsTool = defineTool({
  name: 'list_cards',
  description:
    'Lista las tarjetas de crédito y débito activas con su próxima fecha de corte, fecha límite de pago, crédito usado y disponible, y el pago para no generar intereses.',
  inputSchema: {},
  execute: async ({ financeApi, accessToken }) => {
    const cards = (await financeApi.listCards(accessToken)).filter(
      ({ isActive }) => isActive,
    );
    return {
      data: cards.map((card) =>
        card.type === 'debit'
          ? {
              alias: card.alias,
              bank: card.bank,
              last4: card.last4,
              type: card.type,
              balance: card.balance,
            }
          : {
              alias: card.alias,
              bank: card.bank,
              last4: card.last4,
              type: card.type,
              creditLimit: card.creditLimit,
              usedCredit: card.usedCredit,
              availableCredit: card.availableCredit,
              nextCutoffDate: card.nextCutoffDate,
              nextDueDate: card.nextDueDate,
              paymentToAvoidInterest: card.paymentToAvoidInterest,
            },
      ),
      block: cards.length > 0 ? { type: 'cards', data: cards } : undefined,
    };
  },
});
