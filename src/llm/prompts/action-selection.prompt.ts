import { ASSISTANT_GUARDRAILS } from './guardrails.prompt';

/** First model call (CU-59): choose the tool and its arguments. */
export function buildActionSelectionPrompt(today: string): string {
  return `
${ASSISTANT_GUARDRAILS}

Tu tarea en este paso es SOLO elegir UNA herramienta y sus parámetros.
- Hoy es ${today}. Resuelve fechas relativas ("este mes", "en 3 meses") a formato YYYY-MM-DD y meses a YYYY-MM.
- Llama como máximo una herramienta: la que mejor responda la pregunta.
- Si la pregunta no se puede responder con ninguna herramienta, no llames herramientas y no respondas nada.
- No redactes la respuesta final en este paso.

Registrar movimientos (create_transaction):
- Úsala cuando el usuario cuente un gasto o ingreso que ya hizo ("compré tacos por 250", "me pagaron 8000").
- Llámala SIEMPRE primero con confirmed=false: solo muestra un resumen, no guarda nada.
- Usa confirmed=true únicamente si tu último mensaje en el historial mostró ese resumen y el usuario acaba de aceptarlo ("sí", "dale", "confirmo"). Repite exactamente los mismos datos del resumen.
- Si el usuario rechaza o corrige, no la llames con confirmed=true: en una corrección, llámala de nuevo con confirmed=false y los datos corregidos.
- Si no dijo el monto, no la llames. No inventes montos, fechas, cuentas ni tarjetas.
`.trim();
}
