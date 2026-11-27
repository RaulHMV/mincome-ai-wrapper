# mincome-ai-wrapper

Microservicio de IA de Mincome. Expone el **asistente conversacional** (RF7, plan premium) construido con **LangChain** y un **servidor MCP** que da a la IA acceso de solo lectura a los datos financieros del usuario, siempre a través de la API de `mincome-backend` (RNF2).

## Decisión: API independiente, no Lambda

El README general propone una Lambda; este servicio se implementa como **un backend NestJS independiente** (contenedor en ECS/App Runner o similar) por estas razones:

| Tema | Lambda + API Gateway | API independiente |
| --- | --- | --- |
| Tiempo por consulta | 2 llamadas al LLM + llamadas MCP; API Gateway corta a los 29 s | Sin límite artificial; timeouts propios configurables |
| Arranque en frío | LangChain + SDK de MCP + OpenAI elevan el *cold start* | Proceso caliente; el modelo es un *singleton* real |
| Servidor MCP | Requiere otra función o empaquetado especial | Vive en el mismo proceso en `POST /mcp` |
| Streaming (SSE) a futuro | Limitado | Directo |
| Consistencia del equipo | Otro modelo de despliegue | Mismo stack, linter y convenciones que `mincome-backend` |

Si más adelante el volumen es muy bajo, el código es portable: la lógica no depende de Express salvo en `McpController`.

## Flujo de una consulta (`POST /chat`)

```
Cliente ──JWT──▶ JwtAuthGuard ─▶ PremiumGuard ─▶ ChatbotFacade.processQuery()
                                                 │
   1. QuotaService.assertCanUseAssistant()       │  CU-58 (cuotas_ia vía backend)
   2. ConversationsService.resolveConversationId │  CU-64 (crea si no viene)
   3. getRecentHistory()                         │  contexto de la conversación
   4. McpToolsClient.withTools(jwt)  ──HTTP──▶ /mcp (mismo servicio) ─▶ mincome-backend
   5. ActionSelectorService   → 1.ª llamada: el modelo elige herramienta(s) y parámetros
        └─ sin herramienta → respuesta fija, SIN 2.ª llamada (CU-63)
   6. ToolExecutorService     → ejecuta vía MCP con el JWT del usuario (CU-60)
   7. ResponseComposerService → 2.ª llamada: redacta usando SOLO el JSON devuelto (CU-61)
   8. recordUsage + appendMessages (CU-62), en paralelo y tolerante a fallos
```

Patrones: **Facade** (`ChatbotFacade`), **Singleton** (modelo `CHAT_MODEL`), **Strategy** (cada herramienta MCP es una estrategia intercambiable en `src/mcp/tools`).

## Endpoints

Todos requieren `Authorization: Bearer <access token de Cognito>` salvo `/health`.

| Método | Ruta | Descripción | Guardas |
| --- | --- | --- | --- |
| GET | `/health` | Estado del servicio | Pública |
| POST | `/chat` | Envía un mensaje al asistente | JWT + premium |
| GET | `/quota` | Cuota mensual de consultas y tokens restantes | JWT |
| GET | `/conversations?page=1` | Conversaciones anteriores (CU-65) | JWT |
| POST | `/conversations` | Crea una conversación nueva (CU-64) | JWT |
| GET | `/conversations/:conversationId/messages` | Mensajes de una conversación (CU-66) | JWT |
| POST | `/mcp` | Servidor MCP (Streamable HTTP, sin estado) | JWT |

Ejemplo:

```http
POST /chat
{ "message": "¿Cuánto gasté en restaurantes este mes?", "conversationId": "<uuid opcional>" }
```

```json
{
  "reply": "Este mes llevas $1,250 en restaurantes…",
  "toolsUsed": ["list_transactions"],
  "isFallback": false,
  "usage": { "inputTokens": 812, "outputTokens": 96 },
  "conversationId": "0b6f1f7e-…",
  "disclaimer": "El asistente es una IA y puede cometer errores…"
}
```

Errores con forma uniforme `{ statusCode, code, message }`: `401` token inválido, `403 PREMIUM_REQUIRED`, `429 QUOTA_EXHAUSTED`, `502/504` si el backend o el LLM fallan.

## Herramientas MCP

Todas son de solo lectura (`readOnlyHint`), en `snake_case` verbo + objeto, una por archivo en `src/mcp/tools`:

| Herramienta | Uso |
| --- | --- |
| `get_balance` | Saldo total, libre, apartados, ingresos y gastos del periodo |
| `list_transactions` | Buscar y filtrar movimientos |
| `list_budget_status` | Presupuestos por categoría y su avance |
| `list_cards` | Tarjetas, fechas de corte y pago |
| `recommend_card` | Qué tarjeta conviene para una compra |
| `list_pockets` | Apartados de ahorro y su avance |
| `project_balance` | Proyección de saldo con escenarios hipotéticos |

Para agregar una: crear `src/mcp/tools/<verbo>-<objeto>.tool.ts` con `defineTool(...)` y añadirla a `FINANCIAL_TOOLS` en `src/mcp/tools/index.ts`.

## Contrato esperado con `mincome-backend`

Estos endpoints **aún no existen** en el backend; definen el contrato (todas las rutas en `src/backend-client/backend-routes.ts`). El backend valida el mismo JWT y responde en camelCase.

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/users/me/ai-quota` | Plan y cuota del mes (`planes` + `cuotas_ia`) |
| POST | `/users/me/ai-quota/usage` | Suma `{ queries, inputTokens, outputTokens }` |
| GET / POST | `/conversations` | Listar / crear (`conversaciones_chat`) |
| GET / POST | `/conversations/:id/messages` | Leer / agregar (`mensajes_chat`) |
| GET | `/dashboard/summary?period=` | `get_balance` |
| GET | `/transactions` | `list_transactions` |
| GET | `/budgets/status` | `list_budget_status` |
| GET | `/cards`, `/cards/recommendation` | `list_cards`, `recommend_card` |
| GET | `/pockets` | `list_pockets` |
| POST | `/simulations/projection` | `project_balance` |

Supuestos: la API usa enums en inglés (`income`/`expense`) y el backend los traduce a los de la BD; `usuarios.plan_id` es la fuente de verdad del plan y el grupo `premium` de Cognito es un filtro rápido.

## Configuración y secretos

```bash
cp .env.example .env   # nunca subir .env
```

Variables validadas al arrancar con zod (`src/config/env.schema.ts`); el servicio no inicia si falta alguna. **Secretos** (dejados vacíos en `.env.example`):

- `OPENAI_API_KEY`
- `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID`

En producción se inyectan como variables de entorno desde **AWS Secrets Manager** (definición de tarea de ECS), nunca en el repositorio.

## Scripts

Requiere **Node ≥ 22.12** (lo exige `@langchain/openai`).

| Comando | Acción |
| --- | --- |
| `npm run start:dev` | Desarrollo con recarga |
| `npm run build` / `npm run start:prod` | Compilar / ejecutar `dist/main` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | oxlint |
| `npm test` | Pruebas unitarias e integración MCP |
| `docker build -t mincome-ai-wrapper .` | Imagen para despliegue |

## Estructura

```
src/
├── auth/            JWT de Cognito (guard global), PremiumGuard, decoradores
├── backend-client/  Cliente HTTP de mincome-backend y contrato de rutas
├── chat/            POST /chat: fachada, selección, ejecución y redacción
├── common/          Mensajes al usuario, errores, filtro global, utilidades
├── config/          Esquema y tipos de variables de entorno
├── conversations/   Historial de conversaciones
├── finance/         API de solo lectura de datos financieros
├── health/          GET /health
├── llm/             Modelo (singleton), cliente MCP de LangChain, prompts, tokens
├── mcp/             Servidor MCP y herramientas (una por archivo)
└── quota/           Cuotas mensuales por plan
```
