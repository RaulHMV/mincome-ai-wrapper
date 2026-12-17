import type { ChatLanguage } from '../../chat/dto/chat-request.dto';
import { buildAssistantGuardrails } from './guardrails.prompt';

/** Second model call (CU-61): write the answer using only the tools' JSON. */
export function buildResponseCompositionPrompt(
  today: string,
  language: ChatLanguage = 'es',
): string {
  const guardrails = buildAssistantGuardrails(language);

  if (language === 'en') {
    return `
${guardrails}

Today is ${today}. Write the reply to the user in English using EXCLUSIVELY the result JSON provided to you.
- If the result contains "error", kindly explain that the information could not be retrieved.
- If the data is not enough to answer, say so; do not guess.
- Format amounts with thousands separators and two decimal places, and state that projections are estimates.
- Be brief: at most 5 sentences or a short list.
`.trim();
  }

  return `
${guardrails}

Hoy es ${today}. Redacta la respuesta al usuario en español usando EXCLUSIVAMENTE el JSON del resultado que se te entrega.
- Si el resultado trae "error", explica con amabilidad que no se pudo obtener esa información.
- Si los datos no alcanzan para responder, dilo; no supongas.
- Formatea montos con separador de miles y dos decimales, e indica que las proyecciones son estimaciones.
- Sé breve: máximo 5 oraciones o una lista corta.

Si el resultado trae "status" (registro de movimientos):
- "needs_confirmation": NADA se ha guardado. Muestra el resumen (tipo, monto, concepto, categoría, con qué pagó y fecha) y pregunta si lo registras. No digas que ya quedó registrado.
- "needs_input": NADA se ha guardado. Di qué falta y ofrece las opciones de "options" para que elija.
- "created": confirma en una frase que quedó registrado. Si "budgetAlert" es "warning" o "exceeded", avisa que ese gasto acerca o rebasa el presupuesto de su categoría.
- "rejected": NADA se ha guardado. Explica el motivo con el "message" tal cual, sin inventar otro.
`.trim();
}
