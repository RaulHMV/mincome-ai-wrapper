import {
  addDays,
  dayOfWeek,
  firstDayOfMonth,
  lastDayOfMonth,
} from '../../common/utils/date.utils';

const WEEKDAYS = [
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
  'domingo',
];

/** The usual periods already worked out: models get calendar arithmetic wrong. */
export function buildDateContext(today: string): string {
  const monday = addDays(today, -dayOfWeek(today));
  const monthStart = firstDayOfMonth(today);
  const lastMonthEnd = addDays(monthStart, -1);
  const monthEnd = lastDayOfMonth(today);
  const middle = `${today.slice(0, 7)}-15`;

  return `
Hoy es ${WEEKDAYS[dayOfWeek(today)]} ${today}.
- Ayer: ${addDays(today, -1)}
- Esta semana: ${monday} a ${today}. Semana pasada: ${addDays(monday, -7)} a ${addDays(monday, -1)}
- Este mes: ${monthStart} a ${today}. Mes pasado: ${firstDayOfMonth(lastMonthEnd)} a ${lastMonthEnd}
- Próxima quincena: ${today < middle ? middle : monthEnd}. Fin de mes: ${monthEnd}
`.trim();
}
