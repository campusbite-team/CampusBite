import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { z } from 'zod';
import { classifyError, MissingApiUrlError } from '../src/shared/api/errors';
import { screenState } from '../src/shared/api/queryState';

function httpError(status: number, data: unknown = {}) {
  const config = { headers: new AxiosHeaders() };
  const response: AxiosResponse = { status, statusText: '', data, headers: {}, config };
  return new AxiosError('http', 'ERR_BAD_RESPONSE', config, null, response);
}

test('each failure maps to the message the screen must show', () => {
  assert.equal(classifyError(new AxiosError('down', 'ERR_NETWORK')).kind, 'offline');
  assert.equal(classifyError(new AxiosError('slow', 'ECONNABORTED')).kind, 'timeout');
  assert.equal(classifyError(httpError(503)).kind, 'server');
  assert.equal(classifyError(httpError(401)).kind, 'auth');
  assert.deepEqual(classifyError(httpError(409, { code: 'DISH_SOLD_OUT', message: 'Hết món' })), {
    kind: 'request',
    status: 409,
    code: 'DISH_SOLD_OUT',
  });
  assert.equal(classifyError(z.object({ id: z.uuid() }).safeParse({}).error).kind, 'contract');
  assert.equal(classifyError(new MissingApiUrlError()).kind, 'config');
});

test('an empty list is data, while a paused fetch without data is offline', () => {
  assert.deepEqual(screenState({ data: [], error: null, fetchStatus: 'idle' }), {
    kind: 'ready',
    data: [],
  });
  assert.deepEqual(screenState({ data: undefined, error: null, fetchStatus: 'paused' }), {
    kind: 'failure',
    failure: { kind: 'offline' },
  });
  const stale = screenState({ data: ['cached'], error: httpError(500), fetchStatus: 'idle' });
  assert.equal(stale.kind, 'ready');
});
