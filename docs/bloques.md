# Tablas y gráficas en el chat de Piggy

Guía para el front. Piggy contesta con texto y, si hay datos que mostrar, con `blocks`: los mismos objetos del back, listos para pintarse como tabla o gráfica. El modelo no los escribe, así que los números siempre son los reales.

![Vista previa](front/vista-previa.png)

## Aplicarlo

Antes hacen falta el login con Cognito y los cambios del back (abajo). Desde la raíz de `mincome-frontend`:

```bash
npm install
git apply ../Downloads/mincome-ai-wrapper/docs/front/piggy-chat.patch   # ajusta la ruta
```

Después, en `src/components/common/askPiggy.ts`, cambia `getToken` para que regrese el token de la sesión de Cognito.

El parche agrega tres archivos en `src/components/common/` y edita el chat:

| Archivo | Qué hace |
| --- | --- |
| `PiggyBlocks.tsx` | Pinta cada bloque con el estilo de Mincome |
| `piggyFollowUps.ts` | Preguntas sugeridas según lo último que mostró Piggy |
| `askPiggy.ts` | Llama a `POST /chat` |
| `AIChatDrawer.tsx` | Usa lo anterior y quita los mensajes de ejemplo |

## Lo que falta en el back

En `POST /chat` de `mincome-backend`:

1. Recibir `content` (hoy `message`) y aceptar `conversationId: null`.
2. Responder `{ conversationId, message: { id, role, content, createdAt }, blocks, aiUsage }`.
3. Aceptar `blocks` en `aiChatResponseSchema` (`src/ai/ai-chat.schema.ts`) y regresarlos tal cual. Hoy los descarta.

## Bloques

Todos son `{ type, data }`. Puede venir más de uno, en el orden en que se consultaron, o ninguno (`[]`).

| `type` | `data` | Cómo se ve |
| --- | --- | --- |
| `spendingByCategory` | `{ from, to, total, categories: [{ category, amount, percentage, movements }] }` | Barras |
| `netWorthHistory` | `[{ month, netWorth }]` | Gráfica de área |
| `movements` | `{ items: Movement[], summary, total }` (hasta 10; `total` dice cuántos hay) | Tabla |
| `accounts` | `Account[]` | Tabla |
| `cards` | `Card[]` | Tabla |
| `calendarEvents` | `CalendarEvent[]` | Tabla |
| `budgets` | `Budget[]` | Barras de avance |
| `pockets` | `Pocket[]` | Barras de avance |
| `alerts` | `Alert[]` | Lista |
| `monthSummary` | `{ month, summary, credit }` | Tres cifras |
| `balanceProjection` | `BalanceProjection` | Cifra grande y desglose |

Los objetos (`Movement`, `Card`…) son los de `contrato-api.md`.

- Si llega un `type` desconocido, el componente no muestra nada: se pueden agregar bloques sin romper la app.
- Los bloques no se guardan. Al abrir una conversación anterior solo se ve el texto.
