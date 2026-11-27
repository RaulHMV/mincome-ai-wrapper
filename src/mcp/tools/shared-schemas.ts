import { z } from 'zod';

export const isoDateSchema = z.iso
  .date()
  .describe('Fecha en formato ISO YYYY-MM-DD');

export const isoMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
  .describe('Mes en formato YYYY-MM');

export const positiveAmountSchema = z
  .number()
  .positive()
  .multipleOf(0.01)
  .describe('Monto positivo con máximo dos decimales');
