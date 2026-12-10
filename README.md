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
                    2. GET /categories: las categorías del usuario van en el prompt con su id
                    3. 1.ª llamada a OpenAI: elige hasta 4 herramientas MCP, o dice por qué ninguna aplica
                    4. Cada herramienta llama a GET {BACKEND_API_URL}/api/v1/... con el JWT del usuario
                    5. 2.ª llamada a OpenAI: redacta solo con el JSON de las herramientas
                       (fuera de tema → mensaje fijo, sin 2.ª llamada)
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
| El usuario | `x-user-authorization: Bearer <ID o access token de Cognito>`, verificado con `aws-jwt-verify` (user pool + `COGNITO_CLIENT_IDS`). La identidad nunca sale del body. |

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
  "strategy": "search_movements",
  "toolsUsed": ["search_movements"],
  "blocks": [{ "type": "movements", "data": { "items": [], "summary": {}, "total": 0 } }],
  "usage": { "inputTokens": 912, "outputTokens": 96 }
}
```

`strategy` es la primera herramienta usada, o `none` (y `toolsUsed` vacío) cuando ninguna aplica. `blocks` son los datos que el front pinta como tabla o gráfica ([docs/bloques.md](docs/bloques.md)). `usage` suma las llamadas al modelo.

### Límites de tema

En la primera llamada el modelo no puede escribir texto (`tool_choice: required`): elige herramientas o llama `respond_without_data` con un motivo (`src/chat/no-data.tool.ts`).

| Motivo | Quién contesta |
| --- | --- |
| `out_of_scope` (otros temas, datos ajenos, cambiar sus instrucciones), `unsupported_action` (registrar, editar, mover dinero), `regulated_advice` (inversiones, impuestos) | Un mensaje fijo del código |
| `conversation` (saludos, dudas de la app), `clarification` (falta un dato) | El modelo, sin datos |

Errores con el mismo envoltorio que el backend, `{ "error": { "code", "message", "fields" } }`:

| Estado | `code` | Cuándo |
| --- | --- | --- |
| 422 | `validation_error` | Body inválido (`fields` por campo) |
| 401 | `unauthenticated` | Llave del llamador o token del usuario inválidos, o el backend respondió 401 a la herramienta |
| 502 | `upstream_error` | Falló OpenAI o el backend (5xx o inaccesible) |
| 504 | `timeout` | El turno pasó de `CHAT_TIMEOUT_MS` (22 s; el backend espera 25 s) |

Un 4xx del backend distinto de 401 (p. ej. 422) no rompe el turno: el modelo explica que no pudo obtener ese dato, con el motivo que dio el backend.

### `GET /v1/health` → 200 `{ "status": "ok" }`

Sin autenticación.

### `POST /mcp` (solo depuración local)

Servidor MCP por Streamable HTTP sin estado (`enableJsonResponse`), con las mismas guardas que `/v1/chat`. El flujo del chat no lo usa.

## Herramientas MCP

De solo lectura (`readOnlyHint`), `snake_case` verbo + objeto, una por archivo en `src/mcp/tools`. Llaman a `BACKEND_API_URL` + `/api/v1` con el JWT del usuario (`src/backend-client/backend-routes.ts`):

| Herramienta | Llamada(s) al backend | Qué hace |
| --- | --- | --- |
| `get_month_summary` | `GET /dashboard?month=YYYY-MM` | Ingresos y gastos del mes, patrimonio, saldo libre y crédito usado |
| `get_balance` | `GET /balances/summary?date=` + `GET /accounts` | Saldo libre, crédito usado, apartados, patrimonio neto y saldo de cada cuenta (con `date`, solo los totales) |
| `get_net_worth_history` | `GET /dashboard` | Patrimonio de los últimos meses |
| `search_movements` | `GET /movements?kind&from&to&q&categoryId&accountType&minAmount&maxAmount&page&pageSize=10` | Busca movimientos; los totales son los que calcula el backend |
| `get_spending_by_category` | `GET /movements?kind=expense&from&to&page&pageSize=100` | Gastos de un periodo agrupados por categoría (`src/finance/spending-by-category.ts`); máx. 500 gastos, si hay más pide un periodo más corto |
| `list_budget_status` | `GET /budgets?month=YYYY-MM` | Presupuestos, gastado, porcentaje y nivel de alerta |
| `list_budget_alerts` | `GET /alerts` | Pagos de tarjeta por vencer, presupuestos en riesgo y metas cercanas |
| `list_cards` | `GET /cards` | Tarjetas, corte, pago y crédito disponible |
| `recommend_card` | `GET /cards` + cálculo (`src/finance/card-recommendation.ts`) | Tarjeta de crédito activa con crédito suficiente y más días hasta su fecha de pago |
| `list_pockets` | `GET /pockets` | Apartados y su avance |
| `get_calendar` | `GET /calendar?month=YYYY-MM` | Pagos e ingresos programados, cortes y fechas límite |
| `project_balance` | `GET /balance-projections?date&extraIncome&extraExpense&dailySaving` | Saldo libre proyectado, el mismo número que el simulador (máx. 1 año) |

Los números salen del backend. Solo `get_spending_by_category` y `recommend_card` calculan aquí, porque el backend no tiene un endpoint para eso.

Para agregar una: crear `src/mcp/tools/<verbo>-<objeto>.tool.ts` con `defineTool(...)` y añadirla a `FINANCIAL_TOOLS`.

## Variables de entorno

Validadas con zod al arrancar (`src/config/env.schema.ts`); ver `.env.example`.

| Variable | Default | Descripción |
| --- | --- | --- |
| `BACKEND_API_URL` | — | URL base del backend, **sin** `/api/v1` |
| `COGNITO_USER_POOL_ID` | — | User pool que emite los tokens |
| `COGNITO_CLIENT_IDS` | — | App clients aceptados, separados por coma (`COGNITO_CLIENT_ID` sigue aceptándose) |
| `OPENAI_API_KEY` | — | Local. En Lambda no se define: la app la lee al arrancar del secreto `OPENAI_SECRET_ARN` (Secrets Manager) |
| `OPENAI_MODEL` | `gpt-6-luna` | Se llama con el razonamiento apagado: es el único modo en que acepta herramientas por Chat Completions |
| `OPENAI_TEMPERATURE` | — | Opcional; solo se manda si se define |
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
| `npm run eval` | Batería de prompts (TSK-16) con el modelo real y un back simulado (`evals/`). Necesita `OPENAI_API_KEY` en `.env`; para un solo grupo, `npm run eval -- -t 'fuera de tema'` |
| `npm run build:lambda` | `nest build` + esbuild → `dist-lambda/lambda.js` |
| `npm run test:lambda-bundle` | Construye el paquete y lo prueba sin `node_modules` con eventos v2.0 |

## Despliegue (AWS SAM)

`template.yaml` crea la función `mincome-ai-wrapper` (Timeout 28 s, 1024 MB, alias `live`, sin VPC ni eventos), su log group y las alarmas de `Errors` y `Throttles` (SNS con correo opcional). `sam build` usa el `Makefile` (`BuildMethod: makefile`).

| Parámetro SAM | Origen |
| --- | --- |
| `LambdaRoleArn` | Rol `mincome-ai-wrapper-lambda` de Terraform (logs + leer el secreto de OpenAI) |
| `BackendApiUrl` | URL base de la HTTP API del backend, sin `/api/v1` |
| `CognitoUserPoolId`, `CognitoClientIds` | User pool y app clients |
| `OpenAiSecretArn` | Secreto JSON con la llave `OPENAI_API_KEY`. La Lambda lo lee en cada cold start: al cambiar la llave no hay que redesplegar (las instancias nuevas la toman; para forzarlo, vuelve a correr Deploy) |
| `OpenAiModel` | Default `gpt-6-luna`. Al cambiarlo en un stack que ya existe hay que pasarlo: SAM conserva el valor anterior. El secreto, si trae `OPENAI_MODEL`, tiene prioridad |
| `ReservedConcurrency` | Default `0` (sin reserva) |
| `LogRetentionDays` | Default `30` |
| `AlarmEmail` | Default vacío (alarmas sin notificación) |

Salidas: `FunctionName` y `FunctionAliasArn` (`…:live`), que va al parámetro `AiFunctionArn` del backend (`AI_FUNCTION_ARN`).

Manual:

```bash
sam validate --lint
sam build
sam deploy --parameter-overrides LambdaRoleArn=… BackendApiUrl=… CognitoUserPoolId=… CognitoClientIds=a,b OpenAiSecretArn=… OpenAiModel=gpt-6-luna
```

### GitHub Actions

- `ci.yml` (PR y push): lint, typecheck, test, build y `test:lambda-bundle`.
- `deploy.yml` (push a `main` o manual, ambiente `production`, OIDC): `sam validate --lint`, `sam build`, `sam deploy` y una prueba de humo que invoca el alias `live` con un evento v2.0 `GET /v1/health` y exige `statusCode` 200.

Configuración de `production`. Los valores ya están en [`deploy/production.env`](deploy/production.env) (ninguno es secreto); `scripts/load-deploy-config.sh` los carga en el job. Una variable del ambiente `production` en GitHub con el mismo nombre tiene prioridad, así que no hace falta configurar nada en GitHub (en repos de cuenta personal solo el dueño puede editar ambientes).

| Variable | Uso |
| --- | --- |
| `AWS_DEPLOY_ROLE_ARN` | Rol que asume el workflow por OIDC |
| `AWS_REGION` | Región |
| `LAMBDA_ROLE_ARN` | → `LambdaRoleArn` |
| `BACKEND_API_URL` | → `BackendApiUrl` |
| `COGNITO_USER_POOL_ID` | → `CognitoUserPoolId` |
| `COGNITO_CLIENT_IDS` | → `CognitoClientIds` (separados por coma) |
| `OPENAI_SECRET_ARN` | → `OpenAiSecretArn` |
| `OPENAI_MODEL` | → `OpenAiModel` |
| `ALARM_EMAIL` | → `AlarmEmail` (puede ir vacía) |

El rol de despliegue necesita, además de CloudFormation/Lambda/S3/SNS/CloudWatch/Logs, `iam:PassRole` sobre `LAMBDA_ROLE_ARN`, `secretsmanager:GetSecretValue` sobre el secreto de OpenAI (la referencia dinámica se resuelve al desplegar) y `lambda:InvokeFunction` sobre la función para la prueba de humo.

## Estructura

```
src/
├── auth/            CallerGuard (global), UserTokenGuard (Cognito), decoradores
├── backend-client/  Cliente HTTP de solo lectura y rutas del backend
├── chat/            POST /v1/chat: fachada, categorías, selección, ejecución y redacción
├── common/          Errores (envoltorio del backend), mensajes, utilidades de fechas
├── config/          Esquema de variables de entorno
├── finance/         API y DTOs del backend, recommendCard y groupSpendingByCategory (funciones puras)
├── health/          GET /v1/health
├── llm/             Modelo (singleton), cliente MCP en memoria, prompts, fechas, tokens
├── mcp/             Servidor MCP, herramientas y /mcp de depuración
├── app.setup.ts     Prefijo /v1 y validación, compartidos por main.ts y lambda.ts
├── lambda.ts        Handler de Lambda (eventos HTTP API v2.0)
└── main.ts          Servidor HTTP local
```
