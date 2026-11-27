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
`.trim();
}
