# Colección de Insomnia

`mincome-ai-wrapper.json` es un export v4 de Insomnia con todas las rutas y dos ambientes:
**Producción** (URLs reales en AWS) y **Local**.

## Importar

1. Insomnia → **Import** (o *Create → Import*) → **From File** → elige `mincome-ai-wrapper.json`.
2. Arriba a la izquierda elige el ambiente **Producción**.
3. *Manage Environments → Base Environment*: pon tu `email` y `password` de Mincome.
4. Corre **0. Auth (Cognito) → Login**. Las demás peticiones toman el
   `access_token` de esa respuesta solas (y la repiten cuando vence, 1 h).

¿No tienes usuario? Corre *Crear cuenta* y luego *Confirmar cuenta* con el código
que llega al correo (o regístrate en el frontend).

## Producción: invocar la Lambda

El wrapper no tiene URL pública: el backend lo llama con `lambda:InvokeFunction`.
La carpeta *Producción (Lambda invoke)* hace lo mismo con auth **AWS IAM v4**
(servicio `lambda`) contra
`https://lambda.us-east-2.amazonaws.com/2015-03-31/functions/mincome-ai-wrapper:live/invocations`.

Llena `aws_access_key_id`, `aws_secret_access_key` y `aws_session_token` del Base
Environment con credenciales de la cuenta 231086475576 que puedan invocar la
función. Con un perfil del AWS CLI:

```powershell
aws configure export-credentials --profile mincome --format env
```

El body es un evento HTTP API v2.0 (`rawPath`, `requestContext.http.method`, el
token de Cognito en el header `x-user-authorization` y el body de `/v1/chat` como
string JSON). La respuesta es `{ statusCode, headers, body }`.

## Local

Con `npm run start:dev` (puerto 3001) usa la carpeta *Local*: pon en
`internal_api_key` el mismo `INTERNAL_API_KEY` de tu `.env`.