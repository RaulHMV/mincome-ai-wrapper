import { buildDateContext } from './date-context';

describe('buildDateContext', () => {
  it('works out the usual periods', () => {
    expect(buildDateContext('2026-12-09')).toBe(
      [
        'Hoy es miércoles 2026-12-09.',
        '- Ayer: 2026-12-08',
        '- Esta semana: 2026-12-07 a 2026-12-09. Semana pasada: 2026-11-30 a 2026-12-06',
        '- Este mes: 2026-12-01 a 2026-12-09. Mes pasado: 2026-11-01 a 2026-11-30',
        '- Próxima quincena: 2026-12-15. Fin de mes: 2026-12-31',
      ].join('\n'),
    );
  });

  it('crosses the year and handles the end of February', () => {
    const january = buildDateContext('2027-01-01');
    expect(january).toContain('Hoy es viernes 2027-01-01.');
    expect(january).toContain('Mes pasado: 2026-12-01 a 2026-12-31');

    const leapDay = buildDateContext('2028-02-29');
    expect(leapDay).toContain(
      'Próxima quincena: 2028-02-29. Fin de mes: 2028-02-29',
    );
  });

  it('moves to the end of the month on the 15th', () => {
    expect(buildDateContext('2026-11-15')).toContain(
      'Próxima quincena: 2026-11-30',
    );
  });
});
