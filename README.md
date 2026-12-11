# mincome-ai-wrapper

Microservicio de IA de Mincome: el **asistente conversacional** (RF7, plan premium) con **LangChain** y un **servidor MCP** que da a la IA acceso de solo lectura a los datos financieros del usuario, siempre a través de la API pública de `mincome-backend` y con el JWT del usuario, nunca de la base de datos (RNF2).

Es una **API interna que consume `mincome-backend`**, no el frontend. El backend se encarga del plan premium, la cuota (`cuotas_ia`) y las conversaciones; este servicio solo resuelve un turno del asistente.

## Arquitectura

```
Frontend ──JWT──▶ mincome-backend  POST /api/v1/chat   (API Gateway + Lambda en VPC)
                    premium, cuota, conversación, historial
                    │ lambda:InvokeFunction (alias live, VPC endpoint de Lambda)
                    │ evento HTTP API v2.0, header x-user-authorization
                    ▼
                  mincome-ai-wrapper  POST /v1/chat     (Lambda fuera de la VPC, sin URL pública)
                    1. CallerGuard + UserTokenGuard (aws-jwt-verify)
                    2. 1.ª llamada a OpenAI: elige UNA herramienta MCP (o ninguna)
                    3. La herramienta llama a GET {BACKEND_API_URL}/api/v1/... con el JWT del usuario
                    4. 2.ª llamada a OpenAI: redacta solo con el JSON de la herramienta
                       (sin herramienta → mensaje fijo, sin 2.ª llamada)
                    ▼
                  mincome-backend guarda los mensajes y suma los tokens
```

- **Sin API Gateway ni ECS**: una sola función Lambda (`mincome-ai-wrapper`, nodejs24.x arm64) que solo el rol de la Lambda del backend puede invocar. `@codegenie/serverless-express` enruta el evento v2.0 a la app de Nest (`src/lambda.ts`).
- **Fuera de la VPC**: necesita internet para OpenAI, el JWKS de Cognito y la API pública del backend.
- **MCP en proceso**: `McpToolsClient` crea por petición el servidor MCP ligado al token del usuario y lo conecta a un cliente MCP con `InMemoryTransport`; `@langchain/mcp-adapters` (`loadMcpTools`) lo expone a LangChain. No hay salto HTTP.
- Patrones: **Facade** (`ChatbotFacade`), **Singleton** (`CHAT_MODEL`, verificador de Cognito), **Strategy** (una herramienta MCP por archivo en `src/mcp/tools`).

## Contrato de la API (base `/v1`)

Colección de Insomnia con producción (invocación de la Lambda con AWS IAM) y local: [`insomnia/mincome-ai-wrapper.json`](insomnia/mincome-ai-wrapper.json) ([cómo usarla](insomnia/README.md)).

### Autenticación

| Quién | Cómo |
| --- | --- |
| El llamador (backend) | En AWS: el permiso IAM `lambda:InvokeFunction`. En local: header `x-internal-api-key: <INTERNAL_API_KEY>`. Si `INTERNAL_API_KEY` está definida se exige siempre (comparación de tiempo constante); sin ella y fuera de Lambda se rechaza todo, salvo con `NODE_ENV=development`. |
| El usuario | `x-user-authorization: Bearer <access token de Cognito>`, verificado con `aws-jwt-verify` (user pool + `COGNITO_CLIENT_IDS`). La identidad nunca sale del body. |

### `POST /v1/chat` → 200

```json
{
  "message": "¿Cuánto gasté en restaurantes este mes?",
  "history": [{ "role": "user", "content": "Hola" }, { "role": "assistant", "content": "¡Hola!" }],
  "timeZone": "America/Mexico_City",
  "today": "2026-03-10"
}
```

- `message`: 1..2000 caracteres. `history`: 0..20 turnos en orden cronológico (opcional).
- `today` (opcional) gana sobre `timeZone` (opcional, IANA); si no viene ninguno se usa `APP_TIME_ZONE`.

```json
{
  "answer": "Este mes llevas $1,250.00 en restaurantes…",
  "strategy": "list_transactions",
  "toolsUsed": ["list_transactions"],
  "usage": { "inputTokens": 912, "outputTokens": 96 }
}
```

`strategy` es `none` (y `toolsUsed` vacío) cuando ninguna herramienta aplica. `usage` suma las dos llamadas al modelo.

Errores con el mismo envoltorio que el backend, `{ "error": { "code", "message", "fields" } }`:

| Estado | `code` | Cuándo |
| --- | --- | --- |
| 422 | `validation_error` | Body inválido (`fields` por campo) |
| 401 | `unauthenticated` | Llave del llamador o token del usuario inválidos, o el backend respondió 401 a la herramienta |
| 502 | `upstream_error` | Falló OpenAI o el backend (5xx o inaccesible) |
| 504 | `timeout` | El turno pasó de `CHAT_TIMEOUT_MS` (22 s; el backend espera 25 s) |

Un 4xx del backend distinto de 401 (p. ej. 404) no rompe el turno: el modelo explica que no pudo obtener ese dato.

### `GET /v1/health` → 200 `{ "status": "ok" }`

Sin autenticación.

### `POST /mcp` (solo depuración local)

Servidor MCP por Streamable HTTP sin estado (`enableJsonResponse`), con las mismas guardas que `/v1/chat`. El flujo del chat no lo usa.

## Herramientas MCP

Todas de solo lectura (`readOnlyHint`) salvo `create_transaction`; `snake_case` verbo + objeto, una por archivo en `src/mcp/tools`. Llaman a `BACKEND_API_URL` + `/api/v1` con el JWT del usuario (`src/backend-client/backend-routes.ts`):

| Herramienta | Llamada(s) al backend | Qué hace |
| --- | --- | --- |
| `get_balance` | `GET /balances/summary?date=` | Saldo libre, crédito usado, apartados y patrimonio neto |
| `list_transactions` | `GET /transactions?from&to&type&categoryId&accountId&cardId&search&page&pageSize` | Busca movimientos (máx. 50 por página) |
| `list_budget_status` | `GET /budgets?month=YYYY-MM` | Presupuestos, gastado, porcentaje y nivel de alerta |
| `list_cards` | `GET /cards` | Tarjetas, corte, pago y crédito disponible |
| `list_pockets` | `GET /pockets` | Apartados y su avance |
| `recommend_card` | `GET /cards` + cálculo (`src/finance/card-recommendation.ts`) | Tarjeta de crédito activa con crédito suficiente y más días hasta su fecha de pago |
| `create_transaction` | `GET /categories` + `GET /accounts` + `POST /transactions` | Registra un gasto o ingreso que cuenta el usuario ("compré tacos por 250"). Ver abajo |
| `project_balance` | `GET /balances/summary` + `GET /recurring-transactions` + cálculo (`src/finance/balance-projection.ts`) | Aplica los recurrentes activos y partidas hipotéticas hasta la fecha meta (estimación, máx. ~10 años) |

### Registrar movimientos por el chat

`create_transaction` es la única que escribe. Recibe **nombres** (categoría, cuenta, tarjeta) y resuelve los ids por dentro (`src/finance/transaction-draft.ts`), porque cada turno del chat llama una sola herramienta.

1. **Primera llamada, `confirmed=false`:** no guarda nada. Devuelve `needs_confirmation` con un resumen, o `needs_input` con las opciones si falta o es ambigua la categoría, la cuenta o la tarjeta. Si el usuario dijo "tacos por 250" y solo tiene una cuenta de efectivo, no pregunta nada más que si lo registra.
2. **El usuario acepta ("sí"):** el modelo la llama otra vez con `confirmed=true` y los mismos datos, y se hace `POST /transactions` como el usuario (su token, con `Idempotency-Key`). Devuelve `created` y, si rebasó un presupuesto, `budgetAlert`.
3. **El backend la rechaza** (saldo insuficiente, validación): `rejected` con su mensaje en español; no se guardó.

Reglas del backend que respeta: efectivo va a una cuenta de efectivo, transferencia a una de débito, tarjeta a la cuenta de la tarjeta, y un ingreso nunca entra con tarjeta. El subtipo siempre es `variable`; recurrentes y fijos se dan de alta en la app.

**La confirmación la pide el prompt, no el código.** El código garantiza que sin `confirmed=true` no se escribe nada, pero no puede comprobar que el usuario de verdad dijo "sí". Si eso importa más adelante, la alternativa es que el front muestre un bloque de confirmación y mande el "sí" como acción propia.

Para agregar una: crear `src/mcp/tools/<verbo>-<objeto>.tool.ts` con `defineTool(...)` y añadirla a `FINANCIAL_TOOLS`.

## Variables de entorno

Validadas con zod al arrancar (`src/config/env.schema.ts`); ver `.env.example`.

| Variable | Default | Descripción |
| --- | --- | --- |
| `BACKEND_API_URL` | — | URL base del backend, **sin** `/api/v1` |
| `COGNITO_USER_POOL_ID` | — | User pool que emite los tokens |
| `COGNITO_CLIENT_IDS` | — | App clients aceptados, separados por coma (`COGNITO_CLIENT_ID` sigue aceptándose) |
| `OPENAI_API_KEY` | — | Local. En Lambda no se define: la app la lee al arrancar del secreto `OPENAI_SECRET_ARN` (Secrets Manager) |
| `OPENAI_MODEL` | `gpt-4o-mini` | |
| `OPENAI_BASE_URL` | — | Otro proveedor compatible con OpenAI. Gratis: Gemini, `https://generativelanguage.googleapis.com/v1beta/openai/` con `OPENAI_MODEL=gemini-3.5-flash-lite`. En AWS puede ir dentro del secreto junto con `OPENAI_MODEL` |
| `INTERNAL_API_KEY` | — | Llave del llamador (mín. 32 caracteres); obligatoria fuera de Lambda salvo en desarrollo |
| `CHAT_TIMEOUT_MS` | `22000` | Presupuesto total del turno |
| `BACKEND_TIMEOUT_MS` / `OPENAI_TIMEOUT_MS` | `8000` / `10000` | Por llamada |
| `CHAT_MAX_TOOL_OUTPUT_CHARS` | `12000` | Recorta la salida de la herramienta (R6) |
| `APP_TIME_ZONE` | `America/Mexico_City` | Zona para "hoy" si la petición no la trae |
| `PORT` | `3001` | Solo en local |

## Desarrollo local

```bash
nvm use            # Node 24 (.nvmrc)
npm ci
cp .env.example .env   # llena COGNITO_*, OPENAI_API_KEY e INTERNAL_API_KEY
npm run start:dev      # http://localhost:3001/v1
```

En el backend, apunta al servicio por HTTP:

```
AI_TRANSPORT=http
AI_API_URL=http://localhost:3001
INTERNAL_API_KEY=<la misma llave>
```

Prueba directa:

```bash
curl -X POST http://localhost:3001/v1/chat \
  -H "content-type: application/json" \
  -H "x-internal-api-key: $INTERNAL_API_KEY" \
  -H "x-user-authorization: Bearer $ACCESS_TOKEN" \
  -d '{"message":"¿Cuál es mi saldo?"}'
```

El `Dockerfile` sigue disponible para correrlo en un contenedor local (`node dist/main`).

## Scripts

| Comando | Acción |
| --- | --- |
| `npm run start:dev` | Desarrollo con recarga |
| `npm run build` / `npm run start:prod` | Compilar / ejecutar `dist/main` |
| `npm run lint` / `npm run typecheck` | oxlint / `tsc --noEmit` |
| `npm test` | Pruebas unitarias y de integración MCP en memoria |
| `npm run build:lambda` | `nest build` + esbuild → `dist-lambda/lambda.js` |
| `npm run test:lambda-bundle` | Construye el paquete y lo prueba sin `node_modules` con eventos v2.0 |

## Despliegue (Terraform)

Sin CloudFormation ni SAM. La función `mincome-ai-wrapper` (Timeout 28 s, 1024 MB, alias `live`, sin VPC ni eventos), su log group, sus alarmas de `Errors` y `Throttles` y su configuración (la URL del backend, Cognito, el secreto y el modelo de OpenAI) las crea **Terraform en el repo `mincome-backend`** (`terraform/ai-wrapper.tf`, workflow *Infra*). Aquí solo se despliega el código.

El workflow `deploy.yml` (push a `main` o manual, ambiente `production`, OIDC):

1. `npm run build:lambda` y `aws lambda update-function-code --publish`: sube el paquete (solo `lambda.js`, su source map y las licencias) y publica una versión nueva.
2. Prueba esa versión con un evento v2.0 `GET /v1/health` (el mismo tipo de evento que manda el backend) y exige `statusCode` 200.
3. Solo si pasa, mueve el alias `live`, que es el que invoca el backend (`AI_FUNCTION_ARN`). Si la prueba falla, `live` no se mueve.

Antes hay que haber corrido **Infra** en `mincome-backend`, que crea la función con un código de relleno. La llave de OpenAI está en el secreto `mincome/ai-wrapper/openai` (JSON con `OPENAI_API_KEY`): la Lambda lo lee en cada cold start, así que al cambiar la llave no hay que redesplegar (las instancias nuevas la toman). Para cambiar el modelo, `OPENAI_BASE_URL` u otra variable de entorno, cambia la variable de Terraform y corre **Infra**; entra con el siguiente Deploy.

Regresar a una versión anterior: `aws lambda update-alias --function-name mincome-ai-wrapper --name live --function-version <versión>`.

### GitHub Actions

- `ci.yml` (PR y push): lint, typecheck, test, build y `test:lambda-bundle`.
- `deploy.yml`: lo de arriba.

Configuración de `production`: en [`deploy/production.env`](deploy/production.env) solo hay que llenar `AWS_ACCOUNT_ID` (los 12 dígitos de la cuenta; no es secreto). El rol de despliegue (`mincome-ai-wrapper-deploy`, que asume el workflow por OIDC) se deriva de la cuenta, y solo puede subir código, publicar versiones, invocar y mover el alias de esta función. Una variable del ambiente `production` con el mismo nombre que una clave (`AWS_REGION`, `AWS_ACCOUNT_ID`, `AWS_DEPLOY_ROLE_ARN`) tiene prioridad.

## Estructura

```
src/
├── auth/            CallerGuard (global), UserTokenGuard (Cognito), decoradores
├── backend-client/  Cliente HTTP de solo lectura y rutas del backend
├── chat/            POST /v1/chat: fachada, selección, ejecución y redacción
├── common/          Errores (envoltorio del backend), mensajes, utilidades de fechas
├── config/          Esquema de variables de entorno
├── finance/         DTOs del backend, recommendCard y projectBalance (funciones puras)
├── health/          GET /v1/health
├── llm/             Modelo (singleton), cliente MCP en memoria, prompts, tokens
├── mcp/             Servidor MCP, herramientas y /mcp de depuración
├── app.setup.ts     Prefijo /v1 y validación, compartidos por main.ts y lambda.ts
├── lambda.ts        Handler de Lambda (eventos HTTP API v2.0)
└── main.ts          Servidor HTTP local
```
