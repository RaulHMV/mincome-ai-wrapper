// Smoke test of the Lambda package (dist-lambda/lambda.js), the file uploaded
// to AWS: it must load without node_modules and answer API Gateway HTTP API
// v2.0 events, the format mincome-backend invokes it with.
//
//   npm run test:lambda-bundle   # builds the bundle and runs this script
//
// Plain Node (no Jest) so the bundle runs exactly as in Lambda.

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import Module from 'node:module';
import { resolve } from 'node:path';

const BUNDLE = resolve(process.argv[2] ?? 'dist-lambda/lambda.js');

// Any require that resolves into node_modules means the bundle is incomplete.
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  const resolved = originalResolve.call(this, request, ...rest);
  if (/[\\/]node_modules[\\/]/.test(resolved)) {
    throw new Error(`The bundle requires "${request}" from node_modules`);
  }
  return resolved;
};

Object.assign(process.env, {
  NODE_ENV: 'production',
  AWS_LAMBDA_FUNCTION_NAME: 'mincome-ai-wrapper-smoke-test',
  BACKEND_API_URL: 'https://backend.invalid',
  COGNITO_USER_POOL_ID: 'us-east-1_TestPool1',
  COGNITO_CLIENT_IDS: 'testclientid',
  OPENAI_API_KEY: 'sk-test',
});
delete process.env.INTERNAL_API_KEY;

const { handler, closeApp } = createRequire(import.meta.url)(BUNDLE);

function httpEvent(method, path, { headers = {}, body } = {}) {
  return {
    version: '2.0',
    routeKey: '$default',
    rawPath: path,
    rawQueryString: '',
    headers: { 'content-type': 'application/json', ...headers },
    requestContext: {
      accountId: '123456789012',
      apiId: 'direct-invoke',
      domainName: 'mincome-ai-wrapper.internal',
      domainPrefix: 'mincome-ai-wrapper',
      http: {
        method,
        path,
        protocol: 'HTTP/1.1',
        sourceIp: '127.0.0.1',
        userAgent: 'smoke-test',
      },
      requestId: 'smoke-test',
      routeKey: '$default',
      stage: '$default',
      time: new Date().toUTCString(),
      timeEpoch: Date.now(),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    isBase64Encoded: false,
  };
}

const context = {
  functionName: 'mincome-ai-wrapper-smoke-test',
  awsRequestId: 'smoke-test',
  getRemainingTimeInMillis: () => 28_000,
};

async function invoke(event) {
  const response = await handler(event, context);
  return { ...response, json: JSON.parse(response.body) };
}

try {
  const health = await invoke(httpEvent('GET', '/v1/health'));
  assert.equal(health.statusCode, 200);
  assert.deepEqual(health.json, { status: 'ok' });
  console.log('ok  GET /v1/health -> 200');

  const chat = await invoke(
    httpEvent('POST', '/v1/chat', { body: { message: 'Hola' } }),
  );
  assert.equal(chat.statusCode, 401);
  assert.equal(chat.json.error.code, 'unauthenticated');
  console.log('ok  POST /v1/chat without a user token -> 401 unauthenticated');

  await assert.rejects(handler({ job: 'daily' }, context), {
    message: 'Unsupported Lambda event',
  });
  console.log('ok  non-HTTP events are rejected');
} finally {
  await closeApp();
}
