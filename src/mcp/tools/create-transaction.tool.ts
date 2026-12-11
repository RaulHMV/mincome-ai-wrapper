import { z } from 'zod';
import { BackendRequestError } from '../../common/errors/backend-request.error';
import { resolveDraft } from '../../finance/transaction-draft';
import { isoDateSchema, positiveAmountSchema } from './shared-schemas';
import { defineTool } from './tool.types';

/** The backend answers these with a message in Spanish that the user can read. */
const REJECTED_BY_BACKEND = new Set([400, 403, 404, 409, 422]);

export const createTransactionTool = defineTool({
  name: 'create_transaction',
  readOnly: false,
  description:
    'Registra un gasto o un ingreso que el usuario cuenta ("compré tacos por 250", "me pagaron 8000"). ' +
    'Recibe NOMBRES (categoría, cuenta, tarjeta), no ids. ' +
    'SIEMPRE llámala primero con confirmed=false: no guarda nada y devuelve un resumen para que el usuario lo confirme. ' +
    'Llámala con confirmed=true SOLO cuando el usuario acaba de aceptar ese resumen ("sí", "dale", "confirmo"), repitiendo los mismos datos. ' +
    'Si el usuario no ha dicho el monto, no la llames. Si dice que no, no la llames.',
  inputSchema: {
    type: z
      .enum(['income', 'expense'])
      .default('expense')
      .describe('expense para compras y pagos; income para dinero que recibe'),
    amount: positiveAmountSchema,
    concept: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .describe('Qué fue, corto: "Tacos", "Gasolina", "Nómina"'),
    categoryName: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .describe('Nombre de la categoría: Comida, Transporte, Salud, etc.'),
    paymentMethod: z
      .enum(['cash', 'transfer', 'card'])
      .default('cash')
      .describe(
        'cash: efectivo; transfer: transferencia o cuenta de débito; card: pagó con tarjeta',
      ),
    accountName: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional()
      .describe(
        'Cuenta, solo con cash o transfer y solo si el usuario la dijo',
      ),
    cardName: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional()
      .describe(
        'Alias o últimos 4 dígitos de la tarjeta, solo con card y solo si el usuario la dijo',
      ),
    date: isoDateSchema
      .optional()
      .describe('Solo si el usuario dijo otro día; si no, hoy'),
    merchant: z.string().trim().min(1).max(80).optional(),
    notes: z.string().trim().min(1).max(1000).optional(),
    confirmed: z
      .boolean()
      .default(false)
      .describe('true solo después de que el usuario aceptó el resumen'),
  },
  execute: async (
    { financeApi, accessToken, today },
    { confirmed, date, ...fields },
  ) => {
    const [categories, accounts] = await Promise.all([
      financeApi.listCategories(accessToken, fields.type),
      financeApi.listAccounts(accessToken),
    ]);
    const resolution = resolveDraft(
      { ...fields, date: date ?? today },
      categories,
      accounts,
    );
    if (resolution.status !== 'ready') {
      return resolution;
    }
    if (!confirmed) {
      return {
        status: 'needs_confirmation',
        preview: resolution.preview,
        saved: false,
      };
    }

    try {
      const created = await financeApi.createTransaction(
        accessToken,
        resolution.body,
      );
      return {
        status: 'created',
        saved: true,
        transaction: {
          id: created.id,
          type: created.type,
          amount: created.amount,
          concept: created.concept,
          category: created.category.name,
          paymentMethod: created.paymentMethod,
          date: created.date,
          /** "warning" or "exceeded" when it pushed a budget over its limit. */
          budgetAlert: created.alertLevel,
        },
      };
    } catch (error) {
      if (
        error instanceof BackendRequestError &&
        REJECTED_BY_BACKEND.has(error.status)
      ) {
        return { status: 'rejected', saved: false, ...rejection(error) };
      }
      throw error;
    }
  },
});

/** The `{ error: { code, message, fields } }` envelope of the backend (contract §1). */
function rejection(error: BackendRequestError): {
  code: string;
  message: string;
  fields: Record<string, string> | null;
} {
  const envelope = (error.responseBody as { error?: unknown } | undefined)
    ?.error as
    { code?: unknown; message?: unknown; fields?: unknown } | undefined;
  return {
    code: typeof envelope?.code === 'string' ? envelope.code : 'rejected',
    message:
      typeof envelope?.message === 'string'
        ? envelope.message
        : 'El sistema no aceptó el movimiento.',
    fields:
      envelope?.fields && typeof envelope.fields === 'object'
        ? (envelope.fields as Record<string, string>)
        : null,
  };
}
