// The deployment function sends each request through the API router and its origin check.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as deployment from '../api/index.js';

test('the deployed function routes PATCH through the API origin check', async () => {
  const request = new Request('https://petalpost.test/api/events/AAAAAAAAAAAAAAAAAAAAAA/wishes/manage', {
    method: 'PATCH',
  });
  const handler = deployment['default']?.fetch ?? deployment['PATCH'];
  assert.equal(typeof handler, 'function');
  const response = await handler(request);
  assert.equal(response.status, 403);
  assert.match((await response.json()).error, /did not come from a Petalpost page/);
});
