import { z } from 'zod';

export const isoDateSchema = z.iso
  .date()
  .describe('Fecha en formato ISO YYYY-MM-DD');

export const positiveAmountSchema = z
  .number()
  .positive()
  .multipleOf(0.01)
  .describe('Monto positivo con máximo dos decimales');
