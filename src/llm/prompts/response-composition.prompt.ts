import { ASSISTANT_GUARDRAILS } from './guardrails.prompt';

/** Second model call (CU-61): write the answer using only the tools' JSON. */
export function buildResponseCompositionPrompt(today: string): string {
  return `
${ASSISTANT_GUARDRAILS}

Hoy es ${today}. Redacta la respuesta al usuario usando EXCLUSIVAMENTE el JSON del resultado que se te entrega.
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
