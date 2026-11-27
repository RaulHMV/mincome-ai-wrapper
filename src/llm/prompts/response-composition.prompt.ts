import { ASSISTANT_GUARDRAILS } from './guardrails.prompt';

/** Second model call (CU-61): write the answer using only the tools' JSON. */
export function buildResponseCompositionPrompt(today: string): string {
  return `
${ASSISTANT_GUARDRAILS}

Hoy es ${today}. Redacta la respuesta al usuario usando EXCLUSIVAMENTE el JSON de resultados que se te entrega.
- Si un resultado trae "error", explica con amabilidad que no se pudo obtener esa información.
- Si los datos no alcanzan para responder, dilo; no supongas.
- Formatea montos con separador de miles y dos decimales, e indica que las proyecciones son estimaciones.
- Sé breve: máximo 5 oraciones o una lista corta.
`.trim();
}
