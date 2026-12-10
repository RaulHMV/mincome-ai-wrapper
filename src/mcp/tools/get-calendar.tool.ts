import { isoMonthSchema } from './shared-schemas';
import { defineTool } from './tool.types';

export const getCalendarTool = defineTool({
  name: 'get_calendar',
  description:
    'Pagos e ingresos programados de un mes: recurrentes (renta, nómina, suscripciones), cortes y fechas límite de pago de tarjetas. Un monto null todavía no se conoce.',
  inputSchema: {
    month: isoMonthSchema
      .optional()
      .describe('Mes en formato YYYY-MM; el mes actual si se omite'),
  },
  execute: async ({ financeApi, accessToken }, { month }) => {
    const calendar = await financeApi.getCalendar(accessToken, month);
    return {
      data: {
        month: calendar.month,
        events: calendar.events.map(
          ({ date, type, title, amount, source }) => ({
            date,
            type,
            title,
            amount,
            source: source.type,
          }),
        ),
      },
      block:
        calendar.events.length > 0
          ? { type: 'calendarEvents', data: calendar.events }
          : undefined,
    };
  },
});
