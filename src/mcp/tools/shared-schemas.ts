import { z } from 'zod';

export const isoDateSchema = z.iso
  .date()
  .describe('Fecha en formato ISO YYYY-MM-DD');

export const isoMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
  .describe('Mes en formato YYYY-MM');

// No `multipleOf(0.01)`: the tool call's JSON Schema validator checks it with
// floating point and rejects amounts such as 19.99.
export const positiveAmountSchema = z
  .number()
  .positive()
  .describe('Monto positivo con máximo dos decimales');

export const nonNegativeAmountSchema = z
  .number()
  .nonnegative()
  .describe('Monto de 0 o más con máximo dos decimales');
