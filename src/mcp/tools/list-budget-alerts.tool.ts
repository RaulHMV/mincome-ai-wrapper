import type { AlertDto } from '../../finance/finance.types';
import { defineTool } from './tool.types';

export const listBudgetAlertsTool = defineTool({
  name: 'list_budget_alerts',
  description:
    'Lista las alertas vigentes, de la más urgente a la menos: pagos de tarjeta por vencer, presupuestos del mes en riesgo o excedidos y apartados con fecha meta cercana.',
  inputSchema: {},
  execute: async ({ financeApi, accessToken }) => {
    const alerts = await financeApi.listAlerts(accessToken);
    return {
      data: alerts.map(toCompactAlert),
      block: alerts.length > 0 ? { type: 'alerts', data: alerts } : undefined,
    };
  },
});

function toCompactAlert(alert: AlertDto) {
  switch (alert.type) {
    case 'budget':
      return {
        type: alert.type,
        category: alert.category.name,
        alertLevel: alert.alertLevel,
        percentage: alert.percentage,
      };
    case 'cardPayment':
      return {
        type: alert.type,
        card: alert.card.alias,
        dueDate: alert.dueDate,
        daysLeft: alert.daysLeft,
        amount: alert.amount,
      };
    case 'pocketGoal':
      return {
        type: alert.type,
        pocket: alert.pocket.name,
        targetDate: alert.targetDate,
        daysLeft: alert.daysLeft,
        progress: alert.progress,
      };
  }
}
